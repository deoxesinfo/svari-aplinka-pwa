import test from "node:test";
import assert from "node:assert/strict";
import {prepareCreate,createCoreRecord} from "../../server/sa-v3-core-create.ts";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
const org="11111111-2222-4333-8444-555555555555",other="22222222-3333-4444-8555-666666666666",user="33333333-4444-4555-8666-777777777777",id="44444444-5555-4666-8777-888888888888",token="A".repeat(43),now="2026-11-30T12:00:00.000Z";
const address={street:"Test",city:"Vilnius",type:"laiptine",entrances:1,instructions:"",accessCode:"",notes:""};
const person={name:"Test",role:"darbuotojas",status:"aktyvus",notes:"",employeeCode:"001"};
const job={addressId:id,type:"laiptine",worker:"Test",date:"2026-11-30",priority:"vidutine",instructions:"",notes:""};
test("allowlisted inputs, server-created history and no fake hire date",()=>{
 assert.equal(prepareCreate("addresses",address,id,now).status,"naujas");
 const p=prepareCreate("people",person,id,now);assert.equal(p.employeeCode,"001");assert.deepEqual(p.employmentPeriods,[]);
 const j=prepareCreate("jobs",job,id,now);assert.equal(j.status,"laukia");assert.equal(j.history[0].at,now);
 for(const [collection,input] of [["addresses",{...address,gpsProtectionEnabled:true}],["jobs",{...job,status:"atlikta"}],["jobs",{...job,date:"2026-02-30"}],["people",{...person,role:"admin"}],["people",{...person,employmentPeriods:[]}],["addresses",{...address,archivedAt:now}]]){
 assert.equal(prepareCreate(collection,input,id,now),null);
 }
});
function fixture(){
 const db=new DatabaseSync(":memory:");db.exec("PRAGMA foreign_keys=ON");
 for(const f of ["0001_sa_v3_core","0002_sa_v3_messaging_photos","0003_sa_v3_compatibility"])db.exec(readFileSync(new URL("../../db/migrations/"+f+".sql",import.meta.url),"utf8"));
 for(const o of [org,other])db.prepare("INSERT INTO sa_organizations(id,name) VALUES(?,?)").run(o,o);
 db.prepare("INSERT INTO sa_users(id,email) VALUES(?,?)").run(user,"worker@example.invalid");
 db.prepare("INSERT INTO sa_memberships(organization_id,user_id,role,active) VALUES(?,?,'admin',1)").run(org,user);
 db.prepare("INSERT INTO sa_account_directory(organization_id,user_id,email,activation_required) VALUES(?,?,?,0)").run(org,user,"worker@example.invalid");
 db.prepare("INSERT INTO sa_sessions(id,user_id,session_token_hash,expires_at) VALUES(?,?,?,?)").run("test",user,createHash("sha256").update(token).digest("hex"),"2099-12-31T23:59:59.999Z");
 for(const m of ["addresses","people","jobs"])db.prepare("INSERT INTO sa_user_permissions(organization_id,user_id,module,access) VALUES(?,?,?,'edit')").run(org,user,m);
 const env={SA_CORE_WRITE_ENABLED:"true",SA_DB:{prepare(sql){return {bind(...args){return {first:async()=>db.prepare(sql).get(...args)??null}}}}}};
 const run=(collection,input,organization=org,override={})=>createCoreRecord({request:new Request("https://test.pages.dev/api/v3/create",{method:"POST",headers:{origin:"https://test.pages.dev",cookie:"__Host-sa_session="+token,"x-organization-id":organization}}),env:{...env,...override}},collection,input);
 return {db,run};
}
test("create people, addresses and jobs with canonical D1 columns",async()=>{const f=fixture();try{
 assert.equal((await f.run("people",person)).status,201);
 const a=await f.run("addresses",address);assert.equal(a.status,201);const addr=(await a.json()).item.id;
 assert.equal((await f.run("jobs",{...job,addressId:addr})).status,201);
 assert.equal(f.db.prepare("SELECT scheduled_date FROM sa_jobs").get().scheduled_date,job.date);
 assert.equal(f.db.prepare("SELECT address_id FROM sa_jobs").get().address_id,addr);
}finally{f.db.close()}});
test("read-only role, cross-tenant address, GPS target and revoked session deny mutation",async()=>{const f=fixture();try{
 f.db.exec("UPDATE sa_memberships SET role='worker'");
 assert.equal((await f.run("people",person)).status,403);
 f.db.exec("UPDATE sa_memberships SET role='admin'");
 f.db.prepare("INSERT INTO sa_addresses(id,organization_id,data_json) VALUES(?,?,?)").run(id,other,"{}");
 assert.equal((await f.run("jobs",job)).status,403);
 const a=await f.run("addresses",address);const addr=(await a.json()).item.id;
 f.db.prepare("UPDATE sa_addresses SET data_json=? WHERE id=?").run('{"gpsProtectionEnabled":true}',addr);
 assert.equal((await f.run("jobs",{...job,addressId:addr})).status,403);
 f.db.exec("UPDATE sa_sessions SET revoked_at='2026-01-01'");
 assert.equal((await f.run("addresses",address)).status,403);
 assert.equal(f.db.prepare("SELECT count(*) n FROM sa_jobs").get().n,0);
}finally{f.db.close()}});
