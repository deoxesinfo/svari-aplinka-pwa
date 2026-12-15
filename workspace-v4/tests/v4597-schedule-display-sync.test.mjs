import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {employeeRowAssignment,employeeRowPeriod,serviceDrafts} from "../src/lib/service-assignment.mjs";
import {employeeScheduleView} from "../src/lib/employee-schedule-view.mjs";
import {mutationReadScope} from "../src/lib/d1-read-budget.mjs";

const today="2026-12-15",address={id:"a",street:"Bandomasis adresas",status:"aktyvus"};
const rule=(patch={})=>({id:"old",address_id:"a",person_id:"p",active:true,recurrence:"once",single_date:"2026-12-14",start_date:"2026-12-14",service_types:["laiptine"],stair_days:[],yard_days:[],start_time:null,travel_mode:"self",company_pass:false,pass_valid_until:null,notes:"",updated_at:"old-rev",...patch});
const old=rule({active:false});
const job={id:"j",addressId:"a",assignedPersonId:"p",date:"2026-12-14",status:"atlikta",scheduleId:"old",scheduleService:"laiptine",occurrenceDate:"2026-12-14",photoIds:["photo"],completedAt:"2026-12-14T08:00:00Z"};
const row={addressId:"a",date:job.date,day:1,service:"laiptine",rule:old,job};
const replacement=(patch={})=>rule({id:"new",recurrence:"weekly",single_date:null,start_date:"2026-12-16",stair_days:[1],updated_at:"new-rev",...patch});
const preview=(rules,rowValue=row,person="p")=>employeeRowPeriod(employeeRowAssignment(rules,rowValue,person,today),rowValue);

test("completed one-time row displays the active weekly schedule; original job and rule survive",()=>{
 const rules=[old,replacement()],before=JSON.stringify({rules,job});
 const view=employeeScheduleView(rules,[address],[job],"p","2026-12-14",today);
 const actual=view.rows.find(r=>r.job?.id==="j");
 assert.equal(actual.rule.id,"old");assert.equal(actual.job.status,"atlikta");
 assert.deepEqual(preview(rules,actual),{periodic:"Kiekvieną savaitę",days:[1]});
 assert.equal(serviceDrafts(employeeRowAssignment(rules,actual,"p",today),"laiptine",today)[0].draft.recurrence,"weekly");
 assert.equal(JSON.stringify({rules,job}),before);
});
for(const [recurrence,patch,periodic,days] of [
 ["weekly",{stair_days:[3,5]},"Kiekvieną savaitę",[3,5]],
 ["biweekly",{stair_days:[2,4]},"Kas dvi savaites",[2,4]],
 ["monthly",{stair_days:[],start_date:"2026-12-16"},"Kartą per mėnesį · 16 d.",[]],
 ["once",{single_date:"2026-12-17",start_date:"2026-12-17",stair_days:[]},"Vienkartinis · 2026-12-17",[4]]
])test("current "+recurrence+" matches editor and weekdays",()=>{
 const rules=[old,replacement({recurrence,...patch})],group=employeeRowAssignment(rules,row,"p",today);
 assert.deepEqual(employeeRowPeriod(group,row),{periodic,days});
 assert.equal(serviceDrafts(group,"laiptine",today)[0].draft.recurrence,recurrence);
});
test("historical fallback retains original period when no current assignment exists",()=>{
 assert.deepEqual(preview([old]),{periodic:"Vienkartinis",days:[1]});
 assert.deepEqual(preview([old],{...row,rule:null}),{periodic:"Vienas darbas",days:[1]});
});
test("expired one-time rules are not current",()=>assert.deepEqual(preview([old,rule({id:"expired"})]),{periodic:"Vienkartinis",days:[1]}));
test("inactive replacement is not current",()=>assert.equal(preview([old,replacement({active:false})]).periodic,"Vienkartinis"));
test("other employee, address and cleaning service never override history",()=>{
 const other=[replacement({person_id:"q"}),replacement({id:"b",address_id:"b"}),replacement({id:"yard",service_types:["teritorija"],stair_days:[],yard_days:[4]})];
 assert.deepEqual(preview([old,...other]),{periodic:"Vienkartinis",days:[1]});
});
test("territory uses current territory weekdays only",()=>{
 const territory={...row,service:"teritorija",rule:rule({service_types:["teritorija"],active:false})};
 assert.deepEqual(preview([old,replacement({service_types:["laiptine","teritorija"],stair_days:[1],yard_days:[2,5]})],territory),{periodic:"Kiekvieną savaitę",days:[2,5]});
});
test("multiple active rules retain each distinct cadence and deduplicate days",()=>{
 const rules=[old,replacement({stair_days:[1,3]}),replacement({id:"bi",recurrence:"biweekly",stair_days:[3,4]}),replacement({id:"month",recurrence:"monthly",stair_days:[]})];
 const v=preview(rules);
 assert.match(v.periodic,/Kiekvieną savaitę/);assert.match(v.periodic,/Kas dvi savaites/);assert.match(v.periodic,/Kas mėnesį/);
 assert.deepEqual(v.days,[1,3,4]);
});
test("replacing or removing assignment immediately changes presentation from refreshed rules",()=>{
 const first=[old,replacement()],next=[old,replacement({active:false}),replacement({id:"next",recurrence:"biweekly",stair_days:[5]})];
 assert.equal(preview(first).periodic,"Kiekvieną savaitę");
 assert.deepEqual(preview(next),{periodic:"Kas dvi savaites",days:[5]});
 assert.deepEqual(preview([old]),{periodic:"Vienkartinis",days:[1]});
});
test("schedule saves reconcile schedules and dependent job/address collections",()=>{
 assert.deepEqual(mutationReadScope("schedules","change"),["schedules","jobs","addresses","overview"]);
});
test("shared employee view uses exact editor group and keeps occurrence outcome separate",()=>{
 const ui=readFileSync(new URL("../src/components/app/EmployeeAssignments.tsx",import.meta.url),"utf8");
 assert.match(ui,/groupFor=\(row:Row\):CoreSchedule\[\]=>employeeRowAssignment\(rules,row,person.id,today\)/);
 assert.match(ui,/openGroup=.*group=groupFor\(row\)/);
 assert.match(ui,/group=groupFor\(row\),\{periodic,days:ds\}=employeeRowPeriod\(group,row\)/);
 assert.match(ui,/row\.job\?\.status==="atlikta"\?" · Atlikta"/);
 assert.doesNotMatch(ui,/const periodic=r\?\.recurrence/);
});
