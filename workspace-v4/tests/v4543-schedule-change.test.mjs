import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import {classifyScheduleConversion,conversionRefs,scheduleConversionToday,weeklyDuplicateProposal,sameVisitOverlap,duplicateFreeOccurrences} from "../src/lib/schedule-conversion.mjs";
import {confirmMutation} from "../src/lib/core-client-contract.mjs";
import {planServiceAssignment,groupCommand} from "../server/service-assignment-contract.mjs";
import {serviceAssignmentBatch,confirmServiceAssignment,serviceOccurrenceRead,serviceCollisionGuard} from "../server/service-assignment-sql.mjs";
import {assignmentRefs,serviceDrafts,serviceScheduleLabels} from "../src/lib/service-assignment.mjs";
import {planScheduleChange,assertNoOverlap,isScheduleTypeRepair} from "../server/schedule-change-contract.mjs";
import {scheduleChangeBatch,confirmScheduleChange,occurrenceRead} from "../server/schedule-change-sql.mjs";
import {rowOf} from "../server/core-contract.mjs";
const now="2026-12-08T10:00:00.000Z",old="2026-12-01T10:00:00.000Z",today="2026-12-08";
const auth="SELECT ? AS token,'u' AS userId,'o' AS organizationId,'admin' AS role,'{}' AS permissions_json";
const address={id:"a",status:"aktyvus",type:"abu",updatedAt:old,street:"Test",instructions:""};
const source={id:"p",name:"Test A",role:"darbuotojas",status:"aktyvus",updatedAt:old};
const target={...source,id:"q",name:"Test B"};
const rule={id:"r",address_id:"a",person_id:"p",recurrence:"weekly",service_types:["laiptine"],stair_days:[3],yard_days:[],single_date:null,start_date:"2026-12-01",start_time:null,travel_mode:"self",company_pass:false,pass_valid_until:null,notes:"",active:true,created_at:old,updated_at:old};
const context={org:"o",actor:"u",sessionHash:"h",auditId:"audit",replacementAuditId:"newAudit",retainedAuditId:"keepAudit"};
function fixture(conversion=false,currentAddress=address){
 const db=new DatabaseSync(":memory:");db.exec("PRAGMA foreign_keys=ON");
 db.exec("CREATE TABLE sa_schema_versions(version TEXT PRIMARY KEY NOT NULL);CREATE TABLE sa_people(organization_id TEXT,id TEXT,status TEXT,updated_at TEXT,deleted_at TEXT,data_json TEXT,PRIMARY KEY(organization_id,id));CREATE TABLE sa_addresses(organization_id TEXT,id TEXT,status TEXT,updated_at TEXT,archived_at TEXT,deleted_at TEXT,data_json TEXT,PRIMARY KEY(organization_id,id));CREATE TABLE sa_memberships(organization_id TEXT,user_id TEXT,role TEXT,active INT,PRIMARY KEY(organization_id,user_id));CREATE TABLE sa_users(id TEXT PRIMARY KEY,suspended_at TEXT,deleted_at TEXT);CREATE TABLE sa_account_directory(organization_id TEXT,user_id TEXT,suspended_at TEXT,deleted_at TEXT,activation_required INT,activation_completed_at TEXT);CREATE TABLE sa_jobs(id TEXT PRIMARY KEY,organization_id TEXT,address_id TEXT,data_json TEXT,status TEXT,scheduled_date TEXT,updated_at TEXT,archived_at TEXT,deleted_at TEXT,UNIQUE(organization_id,id));CREATE TABLE sa_address_assignments(id TEXT PRIMARY KEY,organization_id TEXT,address_id TEXT,person_id TEXT,UNIQUE(organization_id,address_id,person_id));CREATE TABLE sa_photo_metadata(id TEXT PRIMARY KEY,organization_id TEXT,job_id TEXT);CREATE TABLE sa_photo_upload_intents(organization_id TEXT,job_id TEXT);CREATE TABLE sa_v4_media_uploads(organization_id TEXT,job_id TEXT);CREATE TABLE sa_activity_log(id TEXT PRIMARY KEY,organization_id TEXT,actor_id TEXT,subject_type TEXT,subject_id TEXT,action TEXT,details_json TEXT);");
 db.exec(readFileSync(new URL("../../db/migrations/0005_sa_v3_assignment_relations.sql",import.meta.url),"utf8"));
 for(const p of [source,target])db.prepare("INSERT INTO sa_people VALUES('o',?,'aktyvus',?,NULL,?)").run(p.id,old,JSON.stringify(p));
 db.prepare("INSERT INTO sa_addresses VALUES('o','a','aktyvus',?,NULL,NULL,?)").run(old,JSON.stringify(currentAddress));
 db.prepare("INSERT INTO sa_schedule_rules(id,organization_id,address_id,person_id,recurrence,service_types,stair_days,yard_days,start_date,travel_mode,company_pass,created_at,updated_at) VALUES('r','o','a','p','weekly','[\"laiptine\"]','[3]','[]','2026-12-01','self',0,?,?)").run(old,old);
 db.exec("INSERT INTO sa_address_assignments VALUES('aa','o','a','p')");
 const payload=JSON.stringify({type:"laiptine",worker:"Test A",history:[{at:old,text:"Darbas sukurtas pagal grafiką"}],comments:[],inspection:null,createdAt:old});
 for(const [id,d,status] of [["past","2026-12-02","atlikta"],["j","2026-12-09","laukia"]]){
 db.prepare("INSERT INTO sa_jobs VALUES(?,'o','a',?,?,?, ?,NULL,NULL)").run(id,payload,status,d,old);
 db.prepare("INSERT INTO sa_schedule_occurrences VALUES('o','r',?,'laiptine',?)").run(d,id);
 db.prepare("INSERT INTO sa_job_account_assignments(organization_id,job_id,person_id) VALUES('o',?,'p')").run(id);}
 if(conversion){
  db.exec("UPDATE sa_schedule_rules SET recurrence='once',single_date='2026-12-02',start_date='2026-12-02',stair_days='[]' WHERE id='r'");
  db.prepare("INSERT INTO sa_schedule_rules(id,organization_id,address_id,person_id,recurrence,service_types,stair_days,yard_days,single_date,start_date,travel_mode,company_pass,created_at,updated_at) VALUES('once-next','o','a','p','once','[\"laiptine\"]','[]','[]','2026-12-09','2026-12-09','self',0,?,?)").run(old,old);
  db.exec("UPDATE sa_schedule_occurrences SET schedule_id='once-next' WHERE job_id='j'");
 }
 const command=(operation,scope="date")=>({action:"change",operation,scope,id:"r",expectedUpdatedAt:old,confirmed:true,...(operation==="transfer"?{person_id:"q"}:{}),...(scope==="date"?{date:"2026-12-09",service:"laiptine",jobId:"j",expectedJobUpdatedAt:old}:{})});
 const activeRules=()=>db.prepare("SELECT * FROM sa_schedule_rules WHERE active=1 ORDER BY id").all().map(r=>rowOf("schedules",r));
 const plan=c=>{let n=0;const others=activeRules(),current=others.find(r=>r.id==="r")??rule;const q=occurrenceRead("o","r","2026-12-09",c,c.mergeRules?.map(r=>r.id)??[],isScheduleTypeRepair(c,current,currentAddress)),rows=db.prepare(q.sql).all(...q.args);return planScheduleChange({command:c,rule:current,address:currentAddress,source,target:c.operation==="transfer"?target:null,others,rows,today,now,newId:"new-rule",jobId:()=>`new-job-${++n}`,assignmentId:"new-aa",retainedId:"keep-rule",retainedAssignmentId:"keep-aa"});};
 const edit=(refs,patch={})=>({...command("edit","rule"),data:{address_id:"a",person_id:"p",recurrence:"weekly",service_types:["laiptine"],stair_days:[3],yard_days:[],single_date:null,start_date:"2026-12-02",start_time:null,travel_mode:"self",company_pass:false,pass_valid_until:null,notes:"",...patch},...(refs===undefined?{}:{mergeRules:refs})});
 const execute=(p,a=auth)=>{const b=scheduleChangeBatch(p,context,a);db.exec("BEGIN");try{const out=b.map(s=>{const st=db.prepare(s.sql);if(s.kind==="oldReadback"||s.kind.endsWith("readback")||s.kind.startsWith("atomicCheck"))return {success:true,results:st.all(...s.args)};return {success:true,meta:{changes:Number(st.run(...s.args).changes)}}});const result=confirmScheduleChange(p,b,out);db.exec("COMMIT");return result;}catch(e){db.exec("ROLLBACK");throw e;}};
 const get=id=>db.prepare("SELECT * FROM sa_jobs WHERE id=?").get(id);
 return {db,command,plan,execute,get,edit,activeRules};
}
test("single date transfer preserves job ID, date, old history and rule",()=>{const f=fixture();try{const past=f.get("past");const p=f.plan(f.command("transfer"));assert.equal(f.execute(p).affected,1);assert.equal(f.get("j").scheduled_date,"2026-12-09");assert.equal(JSON.parse(f.get("j").data_json).worker,"Test B");assert.deepEqual(f.get("past"),past);assert.equal(f.db.prepare("SELECT person_id FROM sa_job_account_assignments WHERE job_id='j'").get().person_id,"q");assert.equal(f.db.prepare("SELECT count(*) n FROM sa_schedule_rules").get().n,1);}finally{f.db.close();}});
test("single date removal archives only that occurrence and keeps its tombstone",()=>{const f=fixture();try{assert.equal(f.execute(f.plan(f.command("remove"))).affected,1);assert.equal(f.get("j").archived_at,now);assert.equal(f.db.prepare("SELECT count(*) n FROM sa_schedule_occurrences").get().n,2);assert.equal(f.get("past").archived_at,null);}finally{f.db.close();}});
test("whole rule transfer keeps history, deactivates original and schedules only new confirmed rule",()=>{const f=fixture();try{const past=f.get("past"),p=f.plan(f.command("transfer","rule")),v=f.execute(p);assert.equal(v.generated,4);assert.equal(v.replacement.person_id,"q");assert.equal(v.row.active,0);assert.equal(f.get("j").archived_at,now);assert.deepEqual(f.get("past"),past);assert.equal(f.db.prepare("SELECT count(*) n FROM sa_jobs WHERE archived_at IS NULL AND scheduled_date='2026-12-09'").get().n,1);assert.equal(f.db.prepare("SELECT count(*) n FROM sa_addresses").get().n,1);assert.deepEqual(f.db.prepare("PRAGMA foreign_key_check").all(),[]);}finally{f.db.close();}});
test("stale plan or evidence added after planning prevents any changes",()=>{for(const sql of ["UPDATE sa_jobs SET updated_at='changed' WHERE id='j'","INSERT INTO sa_photo_metadata VALUES('photo','o','j')"]){const f=fixture();try{const p=f.plan(f.command("remove"));f.db.exec(sql);assert.equal(f.execute(p).conflict,true);assert.equal(f.get("j").archived_at,null);assert.equal(f.db.prepare("SELECT count(*) n FROM sa_activity_log").get().n,0);}finally{f.db.close();}}});
test("role revocation denies transaction and overlap denies duplicate rule",()=>{const f=fixture();try{const p=f.plan(f.command("remove"));assert.equal(f.execute(p,auth.replace("'admin' AS role","'worker' AS role")).conflict,true);assert.equal(f.get("j").archived_at,null);assert.throws(()=>assertNoOverlap({...rule,id:"other"},[rule],today),/SCHEDULE_OVERLAP/);}finally{f.db.close();}});
test("second-stage collision rolls back archival and deactivation",()=>{const f=fixture();try{const p=f.plan(f.command("transfer","rule"));f.db.prepare("INSERT INTO sa_jobs VALUES('manual','o','a','{\"type\":\"laiptine\"}','laukia','2026-12-09',?,NULL,NULL)").run(old);assert.throws(()=>f.execute(p));assert.equal(f.get("j").archived_at,null);assert.equal(f.db.prepare("SELECT active FROM sa_schedule_rules WHERE id='r'").get().active,1);assert.equal(f.db.prepare("SELECT count(*) n FROM sa_activity_log").get().n,0);}finally{f.db.close();}});

const mergeRefs=[{id:"once-next",revision:old}];
test("V4.5.85 once to weekly merges only explicitly confirmed matching future rules, preserves historical jobs, assignment and occurrence tombstones",()=>{const f=fixture(true);try{
 const past=f.get("past");assert.throws(()=>f.plan(f.edit()),/SCHEDULE_MERGE_CONFIRM_REQUIRED/);assert.throws(()=>f.plan(f.edit([{id:"once-next",revision:now}])),/SCHEDULE_MERGE_CHANGED/);
 const p=f.plan(f.edit(mergeRefs));assert.equal(p.mergedRules.length,1);assert.equal(p.rows.length,1);const v=f.execute(p);assert.equal(v.generated,4);assert.equal(v.replacement.person_id,"p");assert.equal(f.get("j").archived_at,now);assert.deepEqual(f.get("past"),past);
 assert.deepEqual(f.activeRules().map(r=>[r.id,r.recurrence]),[["new-rule","weekly"]]);
 assert.equal(f.db.prepare("SELECT count(*) n FROM sa_jobs WHERE archived_at IS NULL AND scheduled_date='2026-12-09'").get().n,1);
 assert.equal(f.db.prepare("SELECT count(*) n FROM sa_address_assignments WHERE id='aa' AND person_id='p'").get().n,1);
 assert.equal(f.db.prepare("SELECT count(*) n FROM sa_schedule_occurrences WHERE schedule_id='once-next' AND job_id='j'").get().n,1);
 assert.deepEqual(JSON.parse(f.db.prepare("SELECT details_json FROM sa_activity_log WHERE id='audit'").get().details_json).mergedRules, [{id:"once-next",revision:old,date:"2026-12-09"}]);
 assert.deepEqual(f.db.prepare("PRAGMA foreign_key_check").all(),[]);
 }finally{f.db.close();}});
test("conversion on a different weekday leaves unrelated one-off rule intact",()=>{const f=fixture(true);try{const p=f.plan(f.edit(undefined,{stair_days:[4]}));assert.equal(p.mergedRules.length,0);f.execute(p);assert.equal(f.activeRules().some(r=>r.id==="once-next"),true);assert.equal(f.get("j").archived_at,null);}finally{f.db.close();}});
test("same-day incompatible worker, notes, time or partially covered services cannot be merged",()=>{for(const sql of ["UPDATE sa_schedule_rules SET person_id='q' WHERE id='once-next'","UPDATE sa_schedule_rules SET notes='Different' WHERE id='once-next'","UPDATE sa_schedule_rules SET start_time='08:30' WHERE id='once-next'","UPDATE sa_schedule_rules SET service_types='[\"laiptine\",\"teritorija\"]' WHERE id='once-next'"]){const f=fixture(true);try{f.db.exec(sql);assert.throws(()=>f.plan(f.edit()),/SCHEDULE_OVERLAP_INCOMPATIBLE/);assert.equal(f.activeRules().length,2);assert.equal(f.get("j").archived_at,null);}finally{f.db.close();}}});
test("conversion blocks protected future jobs including evidence, manager assignment, planned notes and captured quantities",()=>{for(const sql of ["INSERT INTO sa_photo_metadata VALUES('photo','o','j')","UPDATE sa_jobs SET status='atlikta' WHERE id='j'","UPDATE sa_jobs SET data_json=json_set(data_json,'$.notes','Different') WHERE id='j'","UPDATE sa_jobs SET data_json=json_set(data_json,'$.tabelisPlan',json('{\"stairs\":99}')) WHERE id='j'","UPDATE sa_jobs SET data_json=json_insert(data_json,'$.history[#]',json_object('text','Moved')) WHERE id='j'"]){const f=fixture(true);try{f.db.exec(sql);assert.throws(()=>f.plan(f.edit(mergeRefs)),/SCHEDULE_HISTORY_PROTECTED/);assert.equal(f.get("j").archived_at,null);}finally{f.db.close();}}});
test("stale rule, added evidence or extra conflicting rule prevents atomic merge; manual collision rolls it back",()=>{for(const sql of ["UPDATE sa_schedule_rules SET updated_at='2026-12-07T10:00:00.000Z' WHERE id='once-next'","INSERT INTO sa_photo_metadata VALUES('photo','o','j')","UPDATE sa_jobs SET updated_at='changed' WHERE id='j'"]){const f=fixture(true);try{const p=f.plan(f.edit(mergeRefs));f.db.exec(sql);assert.equal(f.execute(p).conflict,true);assert.equal(f.get("j").archived_at,null);assert.equal(f.activeRules().length,2);}finally{f.db.close();}}const f=fixture(true);try{const p=f.plan(f.edit(mergeRefs));f.db.prepare("INSERT INTO sa_jobs VALUES('manual','o','a','{\"type\":\"laiptine\"}','laukia','2026-12-09',?,NULL,NULL)").run(old);assert.throws(()=>f.execute(p));assert.equal(f.get("j").archived_at,null);assert.equal(f.activeRules().length,2);assert.equal(f.db.prepare("SELECT count(*) n FROM sa_activity_log").get().n,0);}finally{f.db.close();}});
test("biweekly and monthly conversion classify exact covered dates and keep past/today; client requires confirmed merge count",()=>{const one={...rule,id:"one",recurrence:"once",single_date:"2026-12-02",start_date:"2026-12-02",stair_days:[]},next={...one,id:"next",single_date:"2026-12-16",start_date:"2026-12-16"};
 const bi={...rule,recurrence:"biweekly",start_date:"2026-12-02"},mon={...rule,recurrence:"monthly",start_date:"2026-12-16",stair_days:[]};
 for(const replacement of [bi,mon])assert.deepEqual(conversionRefs(classifyScheduleConversion(one,replacement,[one,next],"2026-12-09",address).merge),[{id:"next",revision:old}]);
 assert.equal(classifyScheduleConversion(one,bi,[{...next,single_date:"2026-12-09"}],"2026-12-10",address).merge.length,0);
 assert.equal(scheduleConversionToday(new Date("2026-12-14T22:30:00Z")),"2026-12-15");
 const cmd={action:"change",operation:"edit",scope:"rule",id:"r",mergeRules:mergeRefs},reply={ok:true,schedule:{id:"r",active:false,address_id:"a",person_id:"p"},replacement:{id:"new",active:true,address_id:"a",person_id:"p"},generated:4,affected:1};
 assert.throws(()=>confirmMutation("schedules",cmd,reply),/CORE_MUTATION_UNCONFIRMED/);assert.equal(confirmMutation("schedules",cmd,{...reply,merged:1}).merged,1);
});

test("conversion refuses existing or concurrently assigned manager without deleting any job",()=>{for(const beforePlan of [true,false]){const f=fixture(true);try{
 f.db.exec("INSERT INTO sa_memberships(organization_id,user_id,role,active) VALUES('o','mgr','manager',1)");
 const assign=()=>f.db.exec("UPDATE sa_job_account_assignments SET manager_user_id='mgr' WHERE job_id='j'");
 if(beforePlan){assign();assert.throws(()=>f.plan(f.edit(mergeRefs)),/SCHEDULE_HISTORY_PROTECTED/);}else{const p=f.plan(f.edit(mergeRefs));assign();assert.equal(f.execute(p).conflict,true);}
 assert.equal(f.get("j").archived_at,null);assert.equal(f.activeRules().length,2);
 }finally{f.db.close();}}});

test("address-card service transfer atomically splits a combined rule and retains the other worker and cadence",()=>{
 const f=fixture();try{
  f.db.exec("UPDATE sa_schedule_rules SET service_types='[\"laiptine\",\"teritorija\"]',yard_days='[4]' WHERE id='r'");
  const past=f.get("past"),p=f.plan({...f.command("transfer","rule"),service:"laiptine"});
  assert.deepEqual(p.replacement.service_types,["laiptine"]);assert.deepEqual(p.retained.service_types,["teritorija"]);assert.equal(p.retained.person_id,"p");assert.deepEqual(p.retained.yard_days,[4]);
  const v=f.execute(p);assert.equal(v.generated,8);assert.equal(v.retained.person_id,"p");assert.deepEqual(f.get("past"),past);
  assert.deepEqual(f.activeRules().map(r=>[r.person_id,r.service_types]),[["p",["teritorija"]],["q",["laiptine"]]]);
  assert.equal(f.db.prepare("SELECT count(*) n FROM sa_jobs WHERE archived_at IS NULL AND scheduled_date='2026-12-10'").get().n,1);
  assert.deepEqual(f.db.prepare("PRAGMA foreign_key_check").all(),[]);
 }finally{f.db.close();}
});
test("service split rollback preserves original on collision in the retained service",()=>{
 const f=fixture();try{
  f.db.exec("UPDATE sa_schedule_rules SET service_types='[\"laiptine\",\"teritorija\"]',yard_days='[4]' WHERE id='r'");
  const p=f.plan({...f.command("transfer","rule"),service:"laiptine"});
  f.db.prepare("INSERT INTO sa_jobs VALUES('manual-yard','o','a','{\"type\":\"teritorija\"}','laukia','2026-12-10',?,NULL,NULL)").run(old);
  assert.throws(()=>f.execute(p));assert.equal(f.get("j").archived_at,null);assert.equal(f.activeRules().length,1);assert.equal(f.db.prepare("SELECT count(*) n FROM sa_activity_log").get().n,0);
 }finally{f.db.close();}
});
test("direct service edit cannot silently remove or transfer the other service",()=>{
 const f=fixture();try{
  f.db.exec("UPDATE sa_schedule_rules SET service_types='[\"laiptine\",\"teritorija\"]',yard_days='[4]' WHERE id='r'");
  const command={...f.edit(undefined,{stair_days:[5]}),service:"laiptine"};
  assert.throws(()=>f.plan({...command,data:{...command.data,service_types:["teritorija"],yard_days:[4]}}),/SCHEDULE_COMMAND_INVALID/);
  const p=f.plan(command),v=f.execute(p);assert.equal(v.replacement.person_id,"p");assert.deepEqual(p.replacement.stair_days,[5]);assert.deepEqual(p.retained.yard_days,[4]);
 }finally{f.db.close();}
});
test("client confirms both split rules and rejects partial or wrong-service readback",()=>{
 const command={action:"change",operation:"transfer",scope:"rule",id:"r",service:"laiptine",person_id:"q"};
 const reply={ok:true,schedule:{id:"r",active:false,address_id:"a",person_id:"p",service_types:["laiptine","teritorija"]},replacement:{id:"new",active:true,address_id:"a",person_id:"q",service_types:["laiptine"]},generated:8,affected:1};
 assert.throws(()=>confirmMutation("schedules",command,reply),/CORE_MUTATION_UNCONFIRMED/);
 const retained={id:"keep",active:true,address_id:"a",person_id:"p",service_types:["teritorija"]};
 assert.equal(confirmMutation("schedules",command,{...reply,retained}).retained.id,"keep");assert.throws(()=>confirmMutation("schedules",command,{...reply,retained:{...retained,person_id:"q"}}),/CORE_MUTATION_UNCONFIRMED/);
});

test("compatible weekly duplicates consolidate both services only after exact confirmation; rollback on evidence",()=>{
 for(const evidence of [false,true]){
  const f=fixture();try{
   f.db.exec("UPDATE sa_schedule_rules SET service_types='[\"laiptine\",\"teritorija\"]',yard_days='[1]' WHERE id='r'");
   for(const [id,types,yard] of [["dup","[\"laiptine\"]","[]"],["both","[\"laiptine\",\"teritorija\"]","[5]"]]){
    f.db.prepare("INSERT INTO sa_schedule_rules(id,organization_id,address_id,person_id,recurrence,service_types,stair_days,yard_days,start_date,travel_mode,company_pass,created_at,updated_at) VALUES(?,'o','a','p','weekly',?,'[3]',?,'2026-12-01','self',0,?,?)").run(id,types,yard,old,old);
    f.db.prepare("INSERT INTO sa_jobs SELECT ?,organization_id,address_id,data_json,status,scheduled_date,updated_at,archived_at,deleted_at FROM sa_jobs WHERE id='j'").run("job-"+id);
    f.db.prepare("INSERT INTO sa_schedule_occurrences VALUES('o',?,'2026-12-09','laiptine',?)").run(id,"job-"+id);f.db.prepare("INSERT INTO sa_job_account_assignments(organization_id,job_id,person_id) VALUES('o',?,'p')").run("job-"+id);
   }
   const proposal=weeklyDuplicateProposal(f.activeRules(),"r",today);
   assert.deepEqual(proposal.draft.stair_days,[3]);assert.deepEqual(proposal.draft.yard_days,[1,5]);
   const refs=conversionRefs(f.activeRules().filter(r=>r.id!=="r")),command=f.edit(refs,{service_types:["laiptine","teritorija"],stair_days:[3],yard_days:[1,5]});
   assert.throws(()=>f.plan(f.edit(undefined,command.data)),/SCHEDULE_MERGE_CONFIRM_REQUIRED/);
   const p=f.plan(command),past=f.get("past");assert.equal(p.mergedRules.length,2);
   if(evidence){f.db.exec("INSERT INTO sa_photo_metadata VALUES('photo','o','job-dup')");assert.equal(f.execute(p).conflict,true);assert.equal(f.activeRules().length,3);assert.equal(f.get("j").archived_at,null);}
   else{const v=f.execute(p);assert.equal(v.generated,12);assert.equal(f.activeRules().length,1);assert.deepEqual(f.activeRules()[0].yard_days,[1,5]);assert.deepEqual(f.get("past"),past);assert.ok(f.get("job-dup").archived_at);assert.ok(f.get("job-both").archived_at);assert.equal(f.db.prepare("SELECT count(*) n FROM sa_jobs WHERE scheduled_date='2026-12-09' AND archived_at IS NULL").get().n,1);}
  }finally{f.db.close();}
 }
});
test("duplicate check distinguishes service, worker, confirmed time and disjoint stairs; monthly range is valid",()=>{
 assert.equal(sameVisitOverlap(rule,{...rule,id:"other"},today),true);
 assert.equal(sameVisitOverlap(rule,{...rule,id:"other",person_id:"q"},today),false);
 assert.equal(sameVisitOverlap({...rule,start_time:"08:00"},{...rule,start_time:"10:00"},today),false);
 assert.equal(sameVisitOverlap({...rule,start_time:"08:00",recurrence:"once",single_date:"2026-12-09"},{...rule,start_time:null},today),false);
 assert.equal(sameVisitOverlap({...rule,start_time:null},{...rule,id:"other",start_time:null},today),true);
 assert.equal(sameVisitOverlap({...rule,stair_entrance_numbers:[1]},{...rule,stair_entrance_numbers:[2]},today),false);
 assert.equal(sameVisitOverlap({...rule,recurrence:"monthly",start_date:"2026-12-09"},rule,today),true);
 const occurrence={work_date:"2026-12-09",service:"laiptine"};
 const later={...rule,id:"later",created_at:now};
 assert.deepEqual(duplicateFreeOccurrences(later,[occurrence],[rule,later],[]),[]);
 assert.deepEqual(duplicateFreeOccurrences(rule,[occurrence],[rule,later],[]),[occurrence]);
 assert.deepEqual(duplicateFreeOccurrences(rule,[occurrence],[rule,later],[{schedule_id:"later",work_date:occurrence.work_date,service:occurrence.service}]),[]);
});

function groupedFixture(){
 const f=fixture(),db=f.db;
 db.exec("UPDATE sa_schedule_rules SET service_types='[\"laiptine\",\"teritorija\"]',yard_days='[1]' WHERE id='r'");
 for(const [id,types,stair,yard] of [["dup","[\"laiptine\"]","[3]","[]"],["both","[\"laiptine\",\"teritorija\"]","[3,5]","[5]"]]){
  db.prepare("INSERT INTO sa_schedule_rules(id,organization_id,address_id,person_id,recurrence,service_types,stair_days,yard_days,start_date,travel_mode,company_pass,created_at,updated_at) VALUES(?,'o','a','p','weekly',?,?,?,'2026-12-01','self',0,?,?)").run(id,types,stair,yard,old,old);
 }
 const add=(id,schedule,d,service,status="laukia",person="p")=>{
  const original=JSON.parse(f.get("j").data_json);original.type=service;
  db.prepare("INSERT INTO sa_jobs VALUES(?,'o','a',?,?,?, ?,NULL,NULL)").run(id,JSON.stringify(original),status,d,old);
  db.prepare("INSERT INTO sa_schedule_occurrences VALUES('o',?,?,?,?)").run(schedule,d,service,id);
  db.prepare("INSERT INTO sa_job_account_assignments(organization_id,job_id,person_id) VALUES('o',?,?)").run(id,person);
 };
 add("dup-job","dup","2026-12-09","laiptine");
 add("photo-job","both","2026-12-09","laiptine");
 db.exec("INSERT INTO sa_photo_metadata VALUES('photo','o','photo-job')");
 add("protected-complete","both","2026-12-11","laiptine","atlikta");
 add("yard-job","r","2026-12-14","teritorija");
 add("yard-job-2","both","2026-12-11","teritorija");
 add("today","r",today,"laiptine");
 add("cancelled","both","2026-12-16","laiptine");
 db.prepare("UPDATE sa_jobs SET archived_at=?,data_json=json_insert(data_json,'$.history[#]',json_object('at',?,'workAction','cancelled','workDay','2026-12-16')) WHERE id='cancelled'").run(old,old);
 const command=(operation,service="laiptine",patch={})=>{const rules=f.activeRules().filter(r=>r.service_types.includes(service)),r=rules[0];return {action:"change",scope:"assignment",operation,confirmed:true,id:r.id,expectedUpdatedAt:r.updated_at,service,groupRules:assignmentRefs(rules),...(operation==="edit"?{data:{...serviceDrafts(rules,service,"2026-12-09")[0].draft,...patch}}:operation==="transfer"?{person_id:"q"}:{})};};
 const plan=c=>{const others=f.activeRules(),r=others.find(r=>r.id===c.id),q=serviceOccurrenceRead("o",c.groupRules.map(r=>r.id),c.service,"2026-12-09");let n=0;return planServiceAssignment({command:c,rule:r,address,source,target:c.operation==="transfer"?target:null,others,rows:db.prepare(q.sql).all(...q.args),today,now,id:()=>"group-id-"+(++n)});};
 const execute=(p,a=auth)=>{const b=serviceAssignmentBatch(p,{...context,entranceSchema:false},a);db.exec("BEGIN");try{const out=b.map(s=>{const st=db.prepare(s.sql);if(s.kind==="groupReadback"||s.kind.endsWith("readback")||s.kind.startsWith("atomicCheck"))return {success:true,results:st.all(...s.args)};return {success:true,meta:{changes:Number(st.run(...s.args).changes)}}});const v=confirmServiceAssignment(p,b,out);db.exec("COMMIT");return v;}catch(e){db.exec("ROLLBACK");throw e;}};
 return {...f,groupCommand:command,groupPlan:plan,groupExecute:execute};
}
test("V4.5.95 one weekly label merges days without duplicate service names",()=>{const f=groupedFixture();try{const stairs=f.activeRules().filter(r=>r.service_types.includes("laiptine"));assert.deepEqual(serviceScheduleLabels(stairs,"laiptine"),["Kiekvieną savaitę · Tr, Pn"]);assert.deepEqual(serviceScheduleLabels(f.activeRules().filter(r=>r.service_types.includes("teritorija")),"teritorija"),["Kiekvieną savaitę · Pr, Pn"]);assert.equal(serviceDrafts(stairs,"laiptine","2026-12-09").length,1);}finally{f.db.close();}});
for(const op of ["edit","transfer","remove"])test("V4.5.95 actual SQLite assignment "+op+" preserves protected jobs, today and other service",()=>{
 const f=groupedFixture();try{
  const c=f.groupCommand(op),p=f.groupPlan(c),preserved=["past","today","photo-job","protected-complete","cancelled","yard-job","yard-job-2"].map(id=>[id,f.get(id)]),yardBefore=f.activeRules().filter(r=>r.service_types.includes("teritorija")).map(r=>[r.id,r.yard_days]);
  assert.equal(p.safe.length,2);assert.equal(p.protectedRows.length,3);assert.equal(p.replacement.length,op==="remove"?0:1);
  const v=f.groupExecute(p);assert.equal(v.conflict,false);assert.equal(v.affected,2);assert.equal(v.preserved,3);
  assert.deepEqual(preserved.map(([id])=>[id,f.get(id)]),preserved);assert.ok(f.get("j").archived_at);assert.ok(f.get("dup-job").archived_at);
  assert.deepEqual(f.activeRules().filter(r=>r.service_types.includes("teritorija")).map(r=>[r.id,r.yard_days]),yardBefore);
  assert.equal(f.activeRules().filter(r=>r.service_types.includes("laiptine")).length,op==="remove"?0:1);
  if(op!=="remove"){
   const replacement=f.activeRules().find(r=>r.service_types.includes("laiptine"));assert.equal(replacement.person_id,op==="transfer"?"q":"p");assert.deepEqual(replacement.stair_days,[3,5]);
   assert.equal(f.db.prepare("SELECT schedule_id FROM sa_schedule_occurrences WHERE job_id='photo-job'").get().schedule_id,replacement.id);
   assert.equal(f.db.prepare("SELECT schedule_id FROM sa_schedule_occurrences WHERE job_id='cancelled'").get().schedule_id,replacement.id);
   assert.equal(f.db.prepare("SELECT count(*) n FROM sa_jobs WHERE scheduled_date='2026-12-09' AND archived_at IS NULL").get().n,1);
   assert.equal(f.db.prepare("SELECT count(*) n FROM sa_jobs WHERE scheduled_date='2026-12-16' AND archived_at IS NULL").get().n,0);
  }
  assert.equal(f.db.prepare("SELECT count(*) n FROM sa_people").get().n,2);assert.equal(f.db.prepare("SELECT count(*) n FROM sa_photo_metadata").get().n,1);assert.deepEqual(f.db.prepare("PRAGMA foreign_key_check").all(),[]);
  const reply={ok:true,schedule:rowOf("schedules",v.originals.find(r=>r.id===c.id)),originals:v.originals.map(r=>rowOf("schedules",r)),replacements:v.replacements.map(r=>rowOf("schedules",r)),generated:v.generated,affected:v.affected,preserved:v.preserved};
  assert.equal(confirmMutation("schedules",c,reply),reply);assert.throws(()=>confirmMutation("schedules",c,{...reply,originals:[]}),/CORE_MUTATION_UNCONFIRMED/);
 }finally{f.db.close();}
});
test("V4.5.95 yard edit leaves all staircase job records and schedules intact",()=>{const f=groupedFixture();try{const before=["j","dup-job","photo-job","protected-complete","cancelled"].map(id=>f.get(id)),p=f.groupPlan(f.groupCommand("edit","teritorija",{yard_days:[2,4]})),v=f.groupExecute(p);assert.equal(v.conflict,false);assert.deepEqual(["j","dup-job","photo-job","protected-complete","cancelled"].map(id=>f.get(id)),before);assert.equal(f.activeRules().filter(r=>r.service_types.includes("laiptine")).length,3);assert.deepEqual(f.activeRules().find(r=>r.service_types.includes("teritorija")).yard_days,[2,4]);}finally{f.db.close();}});
test("V4.5.95 rejects incomplete or stale group without touching jobs",()=>{const f=groupedFixture();try{const c=f.groupCommand("edit");assert.throws(()=>f.groupPlan({...c,groupRules:c.groupRules.slice(0,1)}),/SCHEDULE_GROUP_CHANGED/);const p=f.groupPlan(c);f.db.exec("INSERT INTO sa_photo_metadata VALUES('new-photo','o','j')");assert.equal(f.groupExecute(p).conflict,true);assert.equal(f.get("j").archived_at,null);assert.equal(f.activeRules().length,3);assert.equal(f.db.prepare("SELECT count(*) n FROM sa_activity_log").get().n,0);}finally{f.db.close();}});
test("V4.5.95 role revocation and secondary collision roll back entire assignment",()=>{for(const scenario of ["role","collision"]){const f=groupedFixture();try{const p=f.groupPlan(f.groupCommand("transfer"));if(scenario==="role"){assert.equal(f.groupExecute(p,auth.replace("'admin' AS role","'worker' AS role")).conflict,true);}else{
 f.db.prepare("INSERT INTO sa_jobs VALUES('manual','o','a','{\"type\":\"laiptine\"}','laukia','2026-12-18',?,NULL,NULL)").run(old);f.db.exec("INSERT INTO sa_job_account_assignments(organization_id,job_id,person_id) VALUES('o','manual','q')");const g=serviceCollisionGuard(p,"o",p.replacement[0],p.safe.map(j=>j.id));assert.equal(f.db.prepare("SELECT "+g.sql+" AS ok").get(...g.args).ok,0);assert.throws(()=>f.groupExecute(p));}
 assert.equal(f.get("j").archived_at,null);assert.equal(f.activeRules().length,3);assert.equal(f.db.prepare("SELECT count(*) n FROM sa_activity_log").get().n,0);
 }finally{f.db.close();}}});

test("V4.5.115 type repair leaves old archived occurrence and history intact, retains worker and day",()=>{const f=fixture(false,{...address,type:"teritorija"});try{f.db.exec("UPDATE sa_jobs SET archived_at='2026-12-05T00:00:00Z' WHERE id='j'");const before=f.get("j"),past=f.get("past");const c=f.edit(undefined,{service_types:["teritorija"],stair_days:[],yard_days:[3]});const p=f.plan(c);assert.equal(p.rows.length,0);assert.equal(p.repairArchivedRule,true);const v=f.execute(p);assert.equal(v.generated,4);assert.deepEqual(f.get("j"),before);assert.deepEqual(f.get("past"),past);assert.deepEqual(v.replacement.person_id,"p");assert.equal(f.activeRules()[0].yard_days[0],3);assert.equal(f.db.prepare("SELECT count(*) n FROM sa_jobs WHERE archived_at IS NULL AND scheduled_date='2026-12-09'").get().n,1);}finally{f.db.close();}});
test("V4.5.115 type repair still protects active evidence and concurrent restore",()=>{for(const restored of [false,true]){const f=fixture(false,{...address,type:"teritorija"});try{const c=f.edit(undefined,{service_types:["teritorija"],stair_days:[],yard_days:[3]});if(restored){f.db.exec("UPDATE sa_jobs SET archived_at='2026-12-05T00:00:00Z' WHERE id='j'");const p=f.plan(c);f.db.exec("UPDATE sa_jobs SET archived_at=NULL WHERE id='j'");assert.equal(f.execute(p).conflict,true);}else{f.db.exec("INSERT INTO sa_photo_metadata VALUES('photo','o','j')");assert.throws(()=>f.plan(c),/SCHEDULE_HISTORY_PROTECTED/);}assert.equal(f.activeRules()[0].id,"r");assert.equal(f.get("j").archived_at,null);}finally{f.db.close();}}});
