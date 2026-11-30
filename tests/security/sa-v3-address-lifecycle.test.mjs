import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {changeAddressLifecycle,vilniusDay} from "../../server/sa-v3-address-lifecycle.ts";
const org="11111111-2222-4333-8444-555555555555",user="33333333-4444-4555-8666-777777777777",id="44444444-5555-4666-8777-888888888888",token="A".repeat(43);
function fixture(){
 const db=new DatabaseSync(":memory:");db.exec("PRAGMA foreign_keys=ON");
 for(const f of ["0001_sa_v3_core","0002_sa_v3_messaging_photos","0003_sa_v3_compatibility"])db.exec(readFileSync(new URL("../../db/migrations/"+f+".sql",import.meta.url),"utf8"));
 db.prepare("INSERT INTO sa_organizations(id,name) VALUES(?,?)").run(org,"Test");
 db.prepare("INSERT INTO sa_users(id,email) VALUES(?,?)").run(user,"admin@example.invalid");
 db.prepare("INSERT INTO sa_memberships(organization_id,user_id,role,active) VALUES(?,?,'admin',1)").run(org,user);
 db.prepare("INSERT INTO sa_account_directory(organization_id,user_id,email,activation_required) VALUES(?,?,?,0)").run(org,user,"admin@example.invalid");
 db.prepare("INSERT INTO sa_sessions(id,user_id,session_token_hash,expires_at) VALUES(?,?,?,?)").run("test",user,createHash("sha256").update(token).digest("hex"),"2099-12-31T23:59:59.999Z");
 db.prepare("INSERT INTO sa_addresses(id,organization_id,data_json,status) VALUES(?,?,?,'aktyvus')").run(id,org,'{"status":"aktyvus"}');
 const job=(jobId,status,date,archive=null)=>db.prepare("INSERT INTO sa_jobs(id,organization_id,address_id,data_json,status,scheduled_date,archived_at) VALUES(?,?,?,?,?,?,?)").run(jobId,org,id,JSON.stringify({history:[],...(archive?{archivedAt:archive}:{})}),status,date,archive);
 job("future","laukia","2099-01-01");job("completed","atlikta","2099-01-01");job("past","laukia","2000-01-01");job("manual","laukia","2099-01-01","2026-01-01");
 const binding={prepare(sql){return {bind(...args){return {sql,args}}}},async batch(stmts){db.exec("BEGIN");try{const result=stmts.map(({sql,args})=>({success:true,meta:{changes:Number(db.prepare(sql).run(...args).changes)}}));db.exec("COMMIT");return result}catch(e){db.exec("ROLLBACK");throw e}}};
 const ctx={request:new Request("https://test.pages.dev/api/v3/addresses",{method:"POST",headers:{origin:"https://test.pages.dev","x-organization-id":org,cookie:"__Host-sa_session="+token}}),env:{SA_CORE_WRITE_ENABLED:"true",SA_DB:binding}};
 return {db,run:(action,confirmed)=>changeAddressLifecycle(ctx,id,action,confirmed),row:jobId=>db.prepare("SELECT * FROM sa_jobs WHERE id=?").get(jobId)};
}
test("archive only future pending jobs, restore only automatic archive",async()=>{const f=fixture();try{
 assert.equal((await f.run("archive")).status,200);assert.ok(f.row("future").archived_at);assert.equal(f.row("completed").archived_at,null);assert.equal(f.row("past").archived_at,null);assert.equal(f.row("manual").archived_at,"2026-01-01");
 assert.equal((await f.run("restore")).status,200);assert.equal(f.row("future").archived_at,null);assert.equal(f.row("manual").archived_at,"2026-01-01");assert.equal(JSON.parse(f.row("future").data_json).history.length,2);
}finally{f.db.close()}});
test("confirmation required, deleted address cannot restore, no hard delete",async()=>{const f=fixture();try{
 assert.equal((await f.run("delete")).status,400);assert.equal((await f.run("delete",true)).status,200);assert.notEqual((await f.run("restore")).status,200);assert.equal(f.db.prepare("SELECT count(*) n FROM sa_addresses").get().n,1);
}finally{f.db.close()}});
test("transaction rollback on dependent job failure",async()=>{const f=fixture();try{
 f.db.exec("CREATE TRIGGER reject_update BEFORE UPDATE ON sa_jobs BEGIN SELECT RAISE(ABORT,'test'); END");
 assert.notEqual((await f.run("archive")).status,200);assert.equal(f.db.prepare("SELECT archived_at FROM sa_addresses").get().archived_at,null);assert.equal(f.db.prepare("SELECT count(*) n FROM sa_activity_log").get().n,0);
}finally{f.db.close()}});
test("Vilnius day follows winter and summer offset",()=>{assert.equal(vilniusDay(new Date("2026-11-30T22:30:00Z")),"2026-12-01");assert.equal(vilniusDay(new Date("2026-06-30T21:30:00Z")),"2026-07-01")});
