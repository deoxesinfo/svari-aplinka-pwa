import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {readV3Sync,validCalendarRange} from "../../server/sa-v3-sync.ts";
const org="11111111-2222-4333-8444-555555555555",foreign="22222222-3333-4444-8555-666666666666",user="33333333-4444-4555-8666-777777777777",token="A".repeat(43),address="44444444-5555-4666-8777-888888888888";
const uuid=n=>"55555555-6666-4777-8888-"+String(n).padStart(12,"0");
function fixture(){
 const db=new DatabaseSync(":memory:");db.exec("PRAGMA foreign_keys=ON");
 for(const f of ["0001_sa_v3_core","0002_sa_v3_messaging_photos","0003_sa_v3_compatibility"])db.exec(readFileSync(new URL("../../db/migrations/"+f+".sql",import.meta.url),"utf8"));
 for(const o of [org,foreign])db.prepare("INSERT INTO sa_organizations(id,name) VALUES(?,?)").run(o,o);
 db.prepare("INSERT INTO sa_users(id,email) VALUES(?,?)").run(user,"worker@example.invalid");
 db.prepare("INSERT INTO sa_memberships(organization_id,user_id,role,active) VALUES(?,?,'manager',1)").run(org,user);
 db.prepare("INSERT INTO sa_account_directory(organization_id,user_id,email,activation_required) VALUES(?,?,?,0)").run(org,user,"worker@example.invalid");
 db.prepare("INSERT INTO sa_sessions(id,user_id,session_token_hash,expires_at) VALUES(?,?,?,?)").run("test",user,createHash("sha256").update(token).digest("hex"),"2099-12-31T23:59:59.999Z");
 for(const m of ["addresses","jobs","people","calendar"])db.prepare("INSERT INTO sa_user_permissions(organization_id,user_id,module,access) VALUES(?,?,?,'view')").run(org,user,m);
 db.prepare("INSERT INTO sa_addresses(id,organization_id,data_json) VALUES(?,?,?)").run(address,org,'{"street":"Test"}');
 db.prepare("INSERT INTO sa_addresses(id,organization_id,data_json) VALUES(?,?,?)").run(uuid(999),foreign,'{"street":"Foreign"}');
 const env={SA_SYNC_ENABLED:"true",SA_DB:{prepare(sql){return {bind(...args){return {all:async()=>({results:db.prepare(sql).all(...args)})}}}}}};
 const run=(query,organization=org,override={})=>readV3Sync({request:new Request("https://test.pages.dev/api/v3/sync?"+query,{headers:{cookie:"__Host-sa_session="+token,"x-organization-id":organization}}),env:{...env,...override}});
 const job=(n,deleted=null,archived=null)=>db.prepare("INSERT INTO sa_jobs(id,organization_id,address_id,data_json,scheduled_date,deleted_at,archived_at) VALUES(?,?,?,?,?,?,?)").run(uuid(n),org,address,JSON.stringify({id:"untrusted",date:"2026-11-30",history:[],comments:[]}),"2026-11-30",deleted,archived);
 return {db,run,job};
}
test("tenant, empty collection and admin-only recruitment",async()=>{const f=fixture();try{
 assert.equal((await f.run("collection=addresses",foreign)).status,403);
 assert.deepEqual((await (await f.run("collection=addresses")).json()).items.map(x=>x.id),[address]);
 assert.deepEqual((await (await f.run("collection=people")).json()).items,[]);
 assert.equal((await f.run("collection=recruitmentLinks")).status,403);
 f.db.exec("UPDATE sa_memberships SET role='admin'");
 assert.equal((await f.run("collection=recruitmentLinks")).status,200);
}finally{f.db.close()}});
test("stable pagination preserves tombstones and authoritative IDs",async()=>{const f=fixture();try{
 for(let i=1;i<=201;i++)f.job(i,i===201?"2026-11-30":null);
 const a=await (await f.run("collection=jobs")).json();
 assert.equal(a.items.length,200);assert.equal(a.nextCursor,uuid(200));
 const b=await (await f.run("collection=jobs&after="+a.nextCursor)).json();
 assert.equal(b.items.length,1);assert.equal(b.items[0].id,uuid(201));assert.equal(b.items[0].deletedAt,"2026-11-30");assert.equal(b.nextCursor,null);
}finally{f.db.close()}});
test("calendar requires both permissions and excludes archive and deletion",async()=>{const f=fixture();try{
 f.job(1);f.job(2,"2026-11-30");f.job(3,null,"2026-11-30");
 const q="collection=calendar&from=2026-11-01&to=2026-11-30";
 assert.deepEqual((await (await f.run(q)).json()).items.map(x=>x.id),[uuid(1)]);
 f.db.exec("UPDATE sa_user_permissions SET access='none' WHERE module='calendar'");
 assert.equal((await f.run(q)).status,403);
 assert.equal((await f.run("collection=jobs")).status,200);
}finally{f.db.close()}});
test("revoked session, disabled feature, invalid cursor and duplicate query",async()=>{const f=fixture();try{
 assert.equal((await f.run("collection=jobs",org,{SA_SYNC_ENABLED:"false"})).status,503);
 assert.equal((await f.run("collection=jobs&after=invalid")).status,400);
 assert.equal((await f.run("collection=jobs&collection=people")).status,400);
 f.db.exec("UPDATE sa_sessions SET revoked_at='2026-01-01'");
 assert.equal((await f.run("collection=jobs")).status,403);
}finally{f.db.close()}});
test("calendar range validation",()=>{assert.equal(validCalendarRange("2026-11-01","2026-11-30"),true);assert.equal(validCalendarRange("2026-02-30","2026-03-01"),false);assert.equal(validCalendarRange("2026-01-01","2026-12-31"),false);assert.equal(validCalendarRange("2026-11-30","2026-11-01"),false)});

test("worker scope remains closed until assignments migration",async()=>{const f=fixture();try{f.db.exec("UPDATE sa_memberships SET role=\'worker\'");assert.equal((await f.run("collection=jobs")).status,403)}finally{f.db.close()}});

test("scoped worker sees assigned jobs and addresses only",async()=>{const f=fixture();try{
 f.db.exec(readFileSync(new URL("../../docs/architecture/SA_V3_ASSIGNMENTS_SCHEMA_PROPOSAL.sql",import.meta.url),"utf8"));
 f.job(1);f.job(2);
 f.db.prepare("INSERT INTO sa_job_account_assignments(organization_id,job_id,user_id) VALUES(?,?,?)").run(org,uuid(1),user);
 f.db.exec("UPDATE sa_memberships SET role='worker'");
 const flags={SA_ASSIGNMENT_SCHEMA_READY:"true"};
 const jobs=await (await f.run("collection=jobs",org,flags)).json();
 assert.deepEqual(jobs.items.map(x=>x.id),[uuid(1)]);
 const addresses=await (await f.run("collection=addresses",org,flags)).json();
 assert.deepEqual(addresses.items.map(x=>x.id),[address]);
 const people=await (await f.run("collection=people",org,flags)).json();assert.deepEqual(people.items,[]);
 assert.equal((await f.run("collection=jobs",foreign,flags)).status,403);
 }finally{f.db.close()}});
