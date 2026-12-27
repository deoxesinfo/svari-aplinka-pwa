import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {jobListBuckets,matchesJobPerson,completedWorkDay} from "../src/lib/job-list-filter.mjs";
import {dayOutcome} from "../src/lib/job-day-outcomes.mjs";
import {ADMIN_TASK_ID,taskInstructions} from "../src/lib/task-instructions.mjs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
const today="2026-12-22",prior="2026-12-21",doneAt="2026-12-21T22:15:00Z";
const adminTask={type:"patikrinimas",instructions:taskInstructions({admin:true,checks:["Laiptinės"],instructions:"",addressInstructions:""}),date:today,status:"laukia"};
const jobs=[
 {...adminTask,id:"admin-pending"},
 {...adminTask,id:"admin-done",status:"atlikta",completedAt:doneAt},
 {...adminTask,id:"admin-old",status:"atlikta",completedAt:"2026-12-20T12:00:00Z"},
 {...adminTask,id:"admin-deleted",deletedAt:doneAt},
 {...adminTask,id:"admin-cancelled",archivedAt:doneAt,history:[{at:doneAt,workDay:today,workAction:"cancelled"}]},
 {...adminTask,id:"admin-missed",history:[{at:doneAt,workDay:prior,workAction:"missed"}]},
 {id:"worker",type:"laiptine",assignedPersonId:"worker-id",worker:"Darbuotojas",date:today,status:"atlikta",completedAt:doneAt},
 {id:"manager",type:"patikrinimas",managerId:"manager-id",date:today,status:"atlikta",completedAt:doneAt},
 {id:"legacy",type:"laiptine",worker:"Darbuotojas",date:today,status:"laukia"}
];
const ids=rows=>rows.map(j=>j.id);
const buckets=(person,name,day=today,kind="missed",range="today")=>jobListBuckets(jobs.filter(j=>matchesJobPerson(j,person,name)),today,j=>dayOutcome(j,day,today)===kind,j=>range==="all"||completedWorkDay(j.completedAt)===today);
test("selected administrator has only assigned tasks; each badge uses the exact list, including completion and cancelled history",()=>{
 const b=buckets(ADMIN_TASK_ID);
 assert.deepEqual(ids(b.today),["admin-pending","admin-missed"]);
 assert.deepEqual(ids(b.done),["admin-done"]);
 assert.deepEqual(ids(b.all),["admin-pending","admin-done","admin-old","admin-missed"]);
 assert.deepEqual(ids(b.archive),["admin-cancelled"]);
 assert.deepEqual(ids(b.cancelled),["admin-cancelled"]);
 assert.deepEqual(ids(b.removed),["admin-deleted"]);
 assert.deepEqual(ids(buckets(ADMIN_TASK_ID,undefined,prior).missed),["admin-missed"]);
 assert.deepEqual(ids(buckets(ADMIN_TASK_ID,undefined,today,"cancelled").missed),["admin-cancelled"]);
 assert.deepEqual(ids(buckets(ADMIN_TASK_ID,undefined,today,"missed","all").done),["admin-done","admin-old"]);
 assert.deepEqual(ids(buckets("manager-id").done),["manager"]);
 assert.deepEqual(ids(buckets("worker-id","Darbuotojas").done),["worker"]);
 assert.deepEqual(ids(buckets("worker-id","Darbuotojas").today),["legacy"]);
 assert.equal(buckets("").done.length,3);
 assert.equal(completedWorkDay(doneAt),today);
 assert.equal(completedWorkDay("invalid"),null);
 assert.equal(completedWorkDay(undefined),null);
 assert.equal(matchesJobPerson({...adminTask,assignedPersonId:"other"},ADMIN_TASK_ID),false);
});
test("jobs route uses one filtered snapshot for rows, tabs and archive; direct links still work",()=>{
 const src=read("src/routes/jobs-candidate.tsx");
 assert.match(src,/jobListBuckets\(matching,today,j=>dayOutcome\(j,outcomeDate,today\)==="missed"/);
 assert.match(src,/const filtered = buckets\[view\]/);
 assert.match(src,/\(view==="missed"\|\|view==="cancelled"\)\?\[\.\.\.sortJobs\(filtered,today\),\.\.\.filtered\.filter\(j=>j\.archivedAt&&!j\.deletedAt\)/);
 for(const key of ["today","done","missed","all","archive"])assert.ok(src.includes("buckets."+key+".length")||key==="today"||key==="done");
 assert.match(src,/const pending=buckets.today,done=buckets.done/);
 assert.match(src,/matchesJobPerson\(j,personFilter,selectedPersonName\)/);
 assert.match(src,/const day = completedWorkDay\(completedAt\)/);
 assert.match(src,/linkedJob\?jobs.filter\(j=>j.id===linkedJob&&!j.deletedAt\)/);
});
test("plan visibility checks only confirmed active photos and leaves the address editor upload available",()=>{
 const g=read("src/components/app/ObjectPlanGallery.tsx"),f=read("src/components/app/forms.tsx");
 assert.match(g,/v.items.find\(\(p:PlanPhoto\)=>p.state==="active"\)/);
 assert.match(g,/failed\?<PlanReadRetry retry=\{retry\}\/>:photo&&/);
 assert.match(g,/\(photo\|\|open\)&&<Button/);
 assert.match(g,/IntersectionObserver/);
 assert.match(g,/PendingObjectPlanPicker/);
 assert.match(f,/ObjectPlanGallery key=\{address.id\} addressId=\{address.id\} embedded/);
 assert.match(g,/onError=\{\(\)=>setFailed\(true\)\}/);
});
test("completion button, mobile table scroll and transient success notice retain existing actions and safety",()=>{
 const w=read("src/components/app/WorkerCompletion.tsx"),d=read("src/components/app/JobDetailDialog.tsx"),css=read("src/routes/employee-tabelis-highlight.css"),core=read("src/lib/core-data.tsx");
 assert.match(w,/<Button type="button" className="min-h-11 w-full" disabled=\{disabled\}/);
 assert.match(w,/const disabled=busy\|\|pending>0\|\|uncertain\|\|noWork\|\|blocked/);
 assert.match(d,/variant="secondary" className="min-h-11 w-full"/);
 assert.match(css,/@media \(width <= 640px\)/);
 assert.match(css,/\.universal-tabelis.sa-tabelis-grid thead tr:first-child th:first-child \{ left: auto; \}/);
 assert.match(css,/\.universal-tabelis.employee-attendance-table tbody th.sticky \{ left: auto; z-index: auto; \}/);
 assert.match(core,/if\(queuedCount>0\|\|!\["Veiksmas patvirtintas.","Inventoriaus veiksmas patvirtintas."\].includes\(operationNotice\)\)return/);
 assert.match(core,/setTimeout\(\(\)=>setOperationNotice\(old=>old===operationNotice\?"":old\),5000\)/);
 assert.match(core,/return\(\)=>clearTimeout\(timer\)\},\[queuedCount,operationNotice\]/);
});
