import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {changeJobLifecycle} from "../../server/sa-v3-job-lifecycle.ts";
const org="11111111-2222-4333-8444-555555555555",user="33333333-4444-4555-8666-777777777777",address="44444444-5555-4666-8777-888888888888",id="55555555-6666-4777-8888-999999999999",token="A".repeat(43);
function fixture(){
 const db=new DatabaseSync(":memory:");db.exec("PRAGMA foreign_keys=ON");
 for(const f of ["0001_sa_v3_core","0002_sa_v3_messaging_photos","0003_sa_v3_compatibility"])db.exec(readFileSync(new URL("../../db/migrations/"+f+".sql",import.meta.url),"utf8"));
 db.prepare("INSERT INTO sa_organizations(id,name) VALUES(?,?)").run(org,"Test");
 db.prepare("INSERT INTO sa_users(id,email) VALUES(?,?)").run(user,"admin@example.invalid");
 db.prepare("INSERT INTO sa_memberships(organization_id,user_id,role,active) VALUES(?,?,'admin',1)").run(org,user);
 db.prepare("INSERT INTO sa_account_directory(organization_id,user_id,email,activation_required) VALUES(?,?,?,0)").run(org,user,"admin@example.invalid");
 db.prepare("INSERT INTO sa_sessions(id,user_id,session_token_hash,expires_at) VALUES(?,?,?,?)").run("test",user,createHash("sha256").update(token).digest("hex"),"2099-12-31T23:59:59.999Z");
 db.prepare("INSERT INTO sa_addresses(id,organization_id,data_json) VALUES(?,?,?)").run(address,org,"{}");
 db.prepare("INSERT INTO sa_jobs(id,organization_id,address_id,data_json,scheduled_date) VALUES(?,?,?,?,?)").run(id,org,address,JSON.stringify({id,history:[],comments:[{text:"preserve"}]}),"2026-11-30");
 const ctx={request:new Request("https://test.pages.dev/api/v3/jobs",{method:"POST",headers:{origin:"https://test.pages.dev","x-organization-id":org,cookie:"__Host-sa_session="+token}}),env:{SA_CORE_WRITE_ENABLED:"true",SA_DB:{prepare(sql){return {bind(...args){return {first:async()=>db.prepare(sql).get(...args)??null}}}}}}};
 return {db,run:(action,confirmed)=>changeJobLifecycle(ctx,id,action,confirmed),row:()=>db.prepare("SELECT * FROM sa_jobs").get()};
}
test("archive restore soft delete and restore keep same identity, comments and history",async()=>{const f=fixture();try{
 assert.equal((await f.run("archive")).status,200);assert.ok(f.row().archived_at);
 assert.equal((await f.run("archive")).status,409);
 assert.equal((await f.run("restore")).status,200);assert.equal(f.row().archived_at,null);
 assert.equal((await f.run("delete")).status,400);
 assert.equal((await f.run("delete",true)).status,200);assert.ok(f.row().deleted_at);
 assert.equal((await f.run("restoreDeleted")).status,200);const row=f.row(),data=JSON.parse(row.data_json);assert.equal(row.id,id);assert.equal(row.deleted_at,null);assert.equal(data.comments[0].text,"preserve");assert.equal(data.history.length,4);
 }finally{f.db.close()}});
test("restoration blocked for unavailable address, non-admin and revoked session",async()=>{const f=fixture();try{
 assert.equal((await f.run("archive")).status,200);f.db.exec("UPDATE sa_addresses SET archived_at='2026-01-01'");
 assert.equal((await f.run("restore")).status,409);
 f.db.exec("UPDATE sa_addresses SET archived_at=NULL; UPDATE sa_memberships SET role='worker'");
 assert.equal((await f.run("restore")).status,409);
 f.db.exec("UPDATE sa_memberships SET role='admin'; UPDATE sa_sessions SET revoked_at='2026-01-01'");
 assert.equal((await f.run("restore")).status,409);
 }finally{f.db.close()}});
