import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import {scopedQuery} from "../server/scoped-core-contract.mjs";
const read=p=>readFileSync(new URL(p,import.meta.url),"utf8");
// Read the exact current access SQL from source, without importing unrelated auth side effects.
const accessSQL=JSON.parse(read("../../server/sa-v3-current-access.ts").match(/export const CURRENT_ACCESS_SQL=("(?:[^"\\]|\\.)*")/)[1]);
const perms=Object.fromEntries(["jobs","calendar","photos","inspections","analytics","addresses","people","overview"].map(k=>[k,"edit"]));
const principal=role=>({ok:true,role,user:{id:"u-"+role},organization:{id:"o"},permissions:perms});
const legacy=sql=>sql.replace("WITH actor AS MATERIALIZED (","WITH actor AS (")
 .replace("FROM sa_jobs j CROSS JOIN actor ON j.organization_id=actor.org","FROM actor JOIN sa_jobs j ON j.organization_id=actor.org")
 .replace("WHERE j.organization_id=(SELECT org FROM actor) AND j.deleted_at","WHERE j.deleted_at");
function fixture(){
 const db=new DatabaseSync(":memory:");
 for(const name of ["0001_sa_v3_core","0002_sa_v3_messaging_photos","0003_sa_v3_compatibility","0004_sa_v3_login_throttle","0005_sa_v3_assignment_relations","0006_sa_v3_photo_intents","0007_sa_v3_integrity"])db.exec(read("../../db/migrations/"+name+".sql"));
 db.exec("INSERT INTO sa_organizations(id,name) VALUES('o','Org'),('f','Foreign')");
 for(const role of ["worker","manager"]){
  const u="u-"+role,p="p-"+role;
  db.prepare("INSERT INTO sa_users(id,email) VALUES(?,?)").run(u,u+"@example.invalid");
  db.prepare("INSERT INTO sa_memberships(organization_id,user_id,role,active) VALUES('o',?,?,1)").run(u,role);
  db.prepare("INSERT INTO sa_account_directory(organization_id,user_id,email,display_name,activation_required) VALUES('o',?,?,?,0)").run(u,u+"@example.invalid",u);
  db.prepare("INSERT INTO sa_sessions(id,user_id,session_token_hash,expires_at) VALUES(?,?,?,'2099-01-01T00:00:00.000Z')").run("s-"+role,u,"token-"+role);
  for(const k of Object.keys(perms))db.prepare("INSERT INTO sa_user_permissions(organization_id,user_id,module,access) VALUES('o',?,?,'edit')").run(u,k);
  db.prepare("INSERT INTO sa_people(id,organization_id,data_json,status) VALUES(?,'o',?,'aktyvus')").run(p,JSON.stringify({role:role==="worker"?"darbuotojas":"vadybininkas"}));
  db.prepare("INSERT INTO sa_person_accounts VALUES('o',?,?)").run(p,u);
 }
 for(let i=0;i<30;i++)db.prepare("INSERT INTO sa_addresses(id,organization_id,data_json,status) VALUES(?,'o',?,?)").run("a"+i,JSON.stringify({street:"Test "+i,gpsProtectionEnabled:i%2===0}),i%13===0?"sustabdytas":"aktyvus");
 db.exec("INSERT INTO sa_addresses(id,organization_id,data_json,status) VALUES('foreign-address','f','{}','aktyvus')");
 for(let i=0;i<2000;i++){
  const id="j"+String(i).padStart(4,"0"),d=i%4===0?"2026-12-14":"2026-12-15",status=i%2?"atlikta":"laukia";
  const data={type:i%7===0?"patikrinimas":"laiptine",...(i%17===0?{_addressRemoved:true}:{}),...(i%19===0?{history:[{workAction:"cancelled",at:"2026-12-15"}]}:{})};
  db.prepare("INSERT INTO sa_jobs(id,organization_id,address_id,data_json,status,scheduled_date,archived_at,deleted_at) VALUES(?,'o',?,?,?,?,?,?)").run(id,"a"+(i%30),JSON.stringify(data),status,d,i%19===0?"2026-12-15":null,i%23===0?"2026-12-15":null);
  if(i%3===0)db.prepare("INSERT INTO sa_job_account_assignments(organization_id,job_id,person_id,user_id) VALUES('o',?,'p-worker','u-worker')").run(id);
 }
 db.exec("INSERT INTO sa_jobs(id,organization_id,address_id,data_json,status,scheduled_date) VALUES('foreign-job','f','foreign-address','{}','laukia','2026-12-15')");
 return db;
}
const query=(role,input,level="view")=>scopedQuery(principal(role),{after:null,id:null,...input},"token-"+role,accessSQL,"2026-12-15",level);
function rows(db,q,sql=q.sql){return db.prepare(sql).all(...q.args);}
test("same SQLite rows, cursor boundaries, projections and tenant isolation for all jobs/overview read variants",()=>{
 const db=fixture();try{
  const variants=[...["jobs","calendar","photos","inspections"].flatMap(module=>[{kind:"jobs",module,presentation:"shared"},{kind:"jobs",module}]),{kind:"jobs",module:"analytics"},{kind:"overview",module:"overview"}];
  for(const role of ["worker","manager"])for(const input of variants)for(const after of input.kind==="overview"?[null]:[null,"j0500","j1999"]){
   const q=query(role,{...input,after});assert.match(q.sql,/WITH actor AS MATERIALIZED/);assert.match(q.sql,/j.organization_id=\(SELECT org FROM actor\)/);
   assert.deepEqual(rows(db,q),rows(db,q,legacy(q.sql)));
   assert.ok(rows(db,q).every(r=>r.id!=="foreign-job"));
  }
  for(const role of ["worker","manager"])for(const id of ["j0001","j0030","foreign-job","not-found"]){
   const q=query(role,{kind:"jobs",module:"jobs",id},"edit");assert.deepEqual(rows(db,q),rows(db,q,legacy(q.sql)));
  }
 }finally{db.close();}
});
test("existing index streams job pages; same results and fewer candidate evaluations on identical fixtures",()=>{
 const db=fixture();try{
  for(const module of ["jobs","calendar","photos","inspections","analytics"])for(const after of [null,"j0500"]){
   const q=query("worker",{kind:"jobs",module,after,...(module==="analytics"?{}:{presentation:"shared"})});
   let visits=0;db.function("sa_measure_candidate",(_id)=>{visits++;return 1;});
   const measure=sql=>{visits=0;const data=rows(db,q,sql.replace("WHERE j.","WHERE sa_measure_candidate(j.id)=1 AND j."));return {data,visits};};
   const before=measure(legacy(q.sql)),afterRun=measure(q.sql);assert.deepEqual(afterRun.data,before.data);
   assert.ok(afterRun.visits<before.visits,`${module}: ${before.visits} -> ${afterRun.visits}`);
   const plan=db.prepare("EXPLAIN QUERY PLAN "+q.sql).all(...q.args).map(x=>x.detail).join("\n");
   assert.match(plan,/SEARCH j USING INDEX .*organization_id/);
   assert.doesNotMatch(plan,/USE TEMP B-TREE FOR ORDER BY/);
   console.log(`V4598 local candidate evaluations ${module} ${after??"start"}: ${before.visits} -> ${afterRun.visits}`);
  }
 }finally{db.close();}
});
test("revoked session, disabled membership, removed module, former person and tenant mismatch return no data",()=>{
 const db=fixture();try{
  const q=query("worker",{kind:"jobs",module:"jobs",presentation:"shared"});
  const cases=[
   ["UPDATE sa_sessions SET revoked_at='2026-12-15' WHERE user_id='u-worker'","UPDATE sa_sessions SET revoked_at=NULL WHERE user_id='u-worker'"],
   ["UPDATE sa_memberships SET active=0 WHERE user_id='u-worker'","UPDATE sa_memberships SET active=1 WHERE user_id='u-worker'"],
   ["UPDATE sa_user_permissions SET access='none' WHERE user_id='u-worker' AND module='jobs'","UPDATE sa_user_permissions SET access='edit' WHERE user_id='u-worker' AND module='jobs'"],
   ["UPDATE sa_people SET deleted_at='2026-12-15' WHERE id='p-worker'","UPDATE sa_people SET deleted_at=NULL WHERE id='p-worker'"],
   ["UPDATE sa_account_directory SET suspended_at='2026-12-15' WHERE user_id='u-worker'","UPDATE sa_account_directory SET suspended_at=NULL WHERE user_id='u-worker'"]
  ];
  for(const [deny,restore] of cases){db.exec(deny);assert.deepEqual(rows(db,q),[]);assert.deepEqual(rows(db,q,legacy(q.sql)),[]);db.exec(restore);assert.ok(rows(db,q).length>0);}
  const foreign=scopedQuery({...principal("worker"),organization:{id:"f"}},{kind:"jobs",module:"jobs",after:null,id:null},"token-worker",accessSQL,"2026-12-15");
  assert.deepEqual(rows(db,foreign),[]);
 }finally{db.close();}
});
test("staff poll uses one live access snapshot, retains separate eligibility query and rejects unexpected query",()=>{
 const s=read("../src/lib/workspace.tsx"),guard=read("../server/staff-preview-guard.ts");
 const poll=s.slice(s.indexOf("const check=async()=>"),s.indexOf("const timer=setInterval"));
 assert.equal((poll.match(/await request\(/g)||[]).length,1);assert.match(poll,/staff-access\?session=1/);
 assert.match(poll,/parseSession\(eligible\?\.session\)/);assert.match(poll,/value\.user\.id!==session\.user\.id/);assert.match(poll,/eligible\.readOnly!==true/);
 assert.match(guard,/search==="\?session=1"/);assert.match(guard,/search&&!includeSession/);
 assert.match(guard,/await dispatch\(ctx,"access"\)/);assert.match(guard,/await ctx\.env\.SA_DB\.prepare\(STAFF_ELIGIBILITY_SQL\)/);
 assert.match(guard,/result\?\.person_id\?json\(200/);assert.match(guard,/includeSession\?\{session:p\}:\{\}/);
});
