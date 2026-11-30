import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {generateScheduleJobs} from "../../server/sa-v3-schedule-generation.ts";
const org="11111111-2222-4333-8444-555555555555",user="33333333-4444-4555-8666-777777777777",person="44444444-5555-4666-8777-888888888888",address="55555555-6666-4777-8888-999999999999",rule="66666666-7777-4888-8999-000000000000",token="A".repeat(43);
function fixture(){
 const db=new DatabaseSync(":memory:");db.exec("PRAGMA foreign_keys=ON");
 for(const f of ["0001_sa_v3_core","0002_sa_v3_messaging_photos","0003_sa_v3_compatibility"])db.exec(readFileSync(new URL("../../db/migrations/"+f+".sql",import.meta.url),"utf8"));
 db.exec(readFileSync(new URL("../../docs/architecture/SA_V3_ASSIGNMENTS_SCHEMA_PROPOSAL.sql",import.meta.url),"utf8"));
 db.prepare("INSERT INTO sa_organizations(id,name) VALUES(?,?)").run(org,"Test");
 db.prepare("INSERT INTO sa_users(id,email) VALUES(?,?)").run(user,"admin@example.invalid");
 db.prepare("INSERT INTO sa_memberships(organization_id,user_id,role,active) VALUES(?,?,'admin',1)").run(org,user);
 db.prepare("INSERT INTO sa_account_directory(organization_id,user_id,email,activation_required) VALUES(?,?,?,0)").run(org,user,"admin@example.invalid");
 db.prepare("INSERT INTO sa_sessions(id,user_id,session_token_hash,expires_at) VALUES(?,?,?,?)").run("test",user,createHash("sha256").update(token).digest("hex"),"2099-12-31T23:59:59.999Z");
 db.prepare("INSERT INTO sa_people(id,organization_id,data_json,status) VALUES(?,?,?,'aktyvus')").run(person,org,'{"name":"Test","role":"darbuotojas"}');
 db.prepare("INSERT INTO sa_addresses(id,organization_id,data_json,status) VALUES(?,?,?,'aktyvus')").run(address,org,'{"instructions":"Test"}');
 db.prepare("INSERT INTO sa_schedule_rules(id,organization_id,address_id,person_id,recurrence,service_types,stair_days,yard_days,start_date,travel_mode,company_pass) VALUES(?,?,?,?,'weekly',?,?,?,'2000-01-01','self',0)").run(rule,org,address,person,'["laiptine"]','[1,2,3,4,5,6,7]','[]');
 let beforeBatch;
 const binding={prepare(sql){return {bind(...args){return {sql,args,first:async()=>db.prepare(sql).get(...args)??null,all:async()=>({results:db.prepare(sql).all(...args)})}}}},async batch(stmts){beforeBatch?.();db.exec("BEGIN");try{const result=stmts.map(({sql,args})=>({success:true,meta:{changes:Number(db.prepare(sql).run(...args).changes)}}));db.exec("COMMIT");return result}catch(e){db.exec("ROLLBACK");throw e}}};
 const ctx={request:new Request("https://test.pages.dev/api/v3/schedules",{method:"POST",headers:{origin:"https://test.pages.dev","x-organization-id":org,cookie:"__Host-sa_session="+token}}),env:{SA_SCHEDULE_GENERATION_ENABLED:"true",SA_DB:binding}};
 return {db,run:(h=28)=>generateScheduleJobs(ctx,rule,h),beforeBatch(fn){beforeBatch=fn}};
}
test("bounded generation, matching identities and stable tombstones",async()=>{const f=fixture();try{
 let r=await (await f.run()).json();assert.deepEqual(r,{ok:true,created:10,more:true});
 f.db.exec("UPDATE sa_jobs SET deleted_at='2026-01-01' WHERE id=(SELECT id FROM sa_jobs LIMIT 1)");
 for(let i=0;i<2;i++)await f.run();
 assert.equal(f.db.prepare("SELECT count(*) n FROM sa_jobs").get().n,29);
 assert.equal(f.db.prepare("SELECT count(*) n FROM sa_schedule_occurrences").get().n,29);
 assert.equal(f.db.prepare("SELECT count(*) n FROM sa_job_account_assignments").get().n,29);
 assert.deepEqual(await (await f.run()).json(),{ok:true,created:0,more:false});
 assert.equal(f.db.prepare("SELECT count(*) n FROM sa_jobs WHERE deleted_at IS NOT NULL").get().n,1);
}finally{f.db.close()}});
test("stale rule or revoked admin aborts entire batch",async()=>{for(const sql of ["UPDATE sa_schedule_rules SET notes='changed'","UPDATE sa_sessions SET revoked_at='2026-01-01'"]){const f=fixture();try{f.beforeBatch(()=>f.db.exec(sql));assert.notEqual((await f.run()).status,200);assert.equal(f.db.prepare("SELECT count(*) n FROM sa_jobs").get().n,0);assert.equal(f.db.prepare("SELECT count(*) n FROM sa_activity_log").get().n,0)}finally{f.db.close()}}});
