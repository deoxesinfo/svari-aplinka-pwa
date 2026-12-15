import test from "node:test";
import assert from "node:assert/strict";
import {scopePage,scopedQuery} from "../server/scoped-core-contract.mjs";
import {readFileSync} from "node:fs";
import {overviewJobListView,applicationView} from "../src/lib/application-access.mjs";
import {DatabaseSync} from "node:sqlite";
const input={kind:"overview",module:"overview",after:null,id:null},today="2026-12-10";
const actor={ok:true,role:"manager",user:{id:"u"},organization:{id:"org"},permissions:{overview:"view",jobs:"view",addresses:"view"}};
const rows={success:true,results:[{id:"job",date:today,type:"laiptine",status:"laukia",worker:"Worker",jobs_visible:1,visible_street:"Street",visible_city:"City",notes:"private",accessCode:"secret",history:[]}]};
test("overview list requires independent current jobs permission and address projection",()=>{
 for(const level of ["none","view","edit"])for(const actual of [0,1])for(const addresses of ["none","view","edit"]){
  const principal={...actor,permissions:{overview:"view",jobs:level,addresses}},result={...rows,results:rows.results.map(r=>({...r,jobs_visible:actual}))};
  const page=scopePage(input,result,(_kind,r)=>r,today,principal);
  assert.equal(page.summary.all,1);
  assert.equal(Object.hasOwn(page,"jobs"),level!=="none"&&actual===1);
  if(page.jobs){const j=page.jobs[0];assert.equal(j.street,addresses==="none"?undefined:"Street");assert.equal(j.city,addresses==="none"?undefined:"City");for(const k of ["notes","accessCode","history","jobs_visible"])assert.ok(!Object.hasOwn(j,k));}
 }
});
test("overview SQL checks current independent grants and remains bounded",()=>{
 const q=scopedQuery(actor,input,"hash","SELECT ? AS token,'u' AS userId,'org' AS organizationId,'manager' AS role,'{}' AS permissions_json",today);
 assert.ok(q.sql.includes("json_extract(x.permissions_json,'$.jobs') IN('view','edit')"));assert.ok(q.sql.includes("actor.jobs_visible AS jobs_visible"));assert.ok(q.sql.includes("actor.address_visible=1"));assert.equal(q.args.at(-1),1001);assert.equal((q.sql.match(/\?/g)||[]).length,q.args.length);
});
test("staff and admin share overview work list without an extra polling request",()=>{
 const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8"),staff=read("src/routes/staff-candidate.tsx"),admin=read("src/components/app/Dashboard.tsx");
 assert.ok(staff.includes("<DashboardJobList jobs={state.jobs}"));assert.ok(admin.includes("<DashboardJobList jobs={overview.jobs}"));assert.ok(admin.includes('overviewJobListView(session)&&Array.isArray(overview.jobs)'));assert.ok(staff.includes("overviewJobListView(session)&&Array.isArray(state.jobs)"));const core=read("src/lib/core-data.tsx"),main=read("src/main.tsx");assert.ok(core.includes("/api/workspace/scoped?collection=overview&module=overview"));assert.ok(core.includes("result.overview=value"));assert.doesNotMatch(admin,/setInterval\(|useEffect\(/);assert.doesNotMatch(main,/StaffRoute|staff-candidate/);
});

test("manager overview honors already granted calendar access without opening Jobs module; current grants checked",()=>{
 for(const role of ["manager","worker"])for(const overview of ["none","view","edit"])for(const calendar of ["none","view","edit"])for(const jobs of ["none","view","edit"])for(const actualJobs of [0,1])for(const actualCalendar of [0,1]){
  const principal={...actor,role,permissions:{overview,calendar,jobs,addresses:"view"}};
  const expected=overview!=="none"&&(jobs!=="none"||role==="manager"&&calendar!=="none");
  assert.equal(overviewJobListView(principal),expected);
  assert.equal(applicationView(principal,"jobs"),jobs!=="none");
  const result={...rows,results:rows.results.map(r=>({...r,jobs_visible:actualJobs,calendar_visible:actualCalendar}))};
  const page=scopePage(input,result,(_kind,r)=>r,today,principal);
  assert.equal(Object.hasOwn(page,"jobs"),expected&&(actualJobs===1||role==="manager"&&actualCalendar===1));
  if(page.jobs)assert.ok(!Object.hasOwn(page.jobs[0],"calendar_visible"));
 }
});
test("real SQLite query reads calendar permission from current membership, not old principal",()=>{
 const db=new DatabaseSync(":memory:");try{
 db.exec("CREATE TABLE current_access(token TEXT,userId TEXT,organizationId TEXT,role TEXT,permissions_json TEXT);CREATE TABLE sa_person_accounts(organization_id TEXT,user_id TEXT,person_id TEXT);CREATE TABLE sa_people(organization_id TEXT,id TEXT,deleted_at TEXT,status TEXT,data_json TEXT);CREATE TABLE sa_jobs(id TEXT,organization_id TEXT,address_id TEXT,data_json TEXT,status TEXT,scheduled_date TEXT,updated_at TEXT,archived_at TEXT,deleted_at TEXT);CREATE TABLE sa_addresses(id TEXT,organization_id TEXT,data_json TEXT,status TEXT,deleted_at TEXT,archived_at TEXT);CREATE TABLE sa_job_account_assignments(organization_id TEXT,job_id TEXT,person_id TEXT,user_id TEXT)");
 db.prepare("INSERT INTO current_access VALUES('h','u','org','manager',?)").run(JSON.stringify({overview:"edit",calendar:"edit",jobs:"none",addresses:"edit"}));
 db.exec("INSERT INTO sa_person_accounts VALUES('org','u','p');INSERT INTO sa_people VALUES('org','p',NULL,'aktyvus','{\"role\":\"vadybininkas\"}');INSERT INTO sa_addresses VALUES('a','org','{\"street\":\"Test\",\"city\":\"Kaunas\"}','aktyvus',NULL,NULL);INSERT INTO sa_jobs VALUES('j','org','a','{\"type\":\"laiptine\",\"worker\":\"Test\"}','laukia','2026-12-10','old',NULL,NULL)");
 const principal={...actor,permissions:{overview:"edit",calendar:"edit",jobs:"none",addresses:"edit"}};
 const q=scopedQuery(principal,input,"h","SELECT * FROM current_access WHERE token=?",today);
 const run=()=>scopePage(input,{success:true,results:db.prepare(q.sql).all(...q.args)},(_k,r)=>({id:r.id,date:r.scheduled_date,type:"laiptine",status:r.status,worker:"Test"}),today,principal);
 assert.equal(run().jobs[0].street,"Test");
 db.exec("UPDATE current_access SET permissions_json=json_set(permissions_json,'$.calendar','none')");
 assert.equal(Object.hasOwn(run(),"jobs"),false);
 }finally{db.close();}
});
