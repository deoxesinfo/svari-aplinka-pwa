import test from "node:test";
import assert from "node:assert/strict";
import {employeeScheduleView,ruleDates} from "../src/lib/employee-schedule-view.mjs";
import {employeeRowAssignment,assignmentRefs} from "../src/lib/service-assignment.mjs";
import {readFileSync} from "node:fs";
const today="2026-12-08",from="2026-12-07";
const a={id:"a",street:"Test",status:"aktyvus",assignedPersonIds:["p"]};
const b={id:"b",street:"Test 2",status:"aktyvus",assignedPersonIds:["p"]};
const r={id:"r",address_id:"a",person_id:"p",active:true,recurrence:"weekly",service_types:["teritorija"],stair_days:[],yard_days:[1,3],start_date:"2026-12-01"};
const once={...r,id:"once",address_id:"b",recurrence:"once",single_date:"2026-12-10",yard_days:[]};
const j={id:"j",addressId:"a",assignedPersonId:"p",scheduleId:"r",scheduleService:"teritorija",occurrenceDate:"2026-12-09",date:"2026-12-09",status:"laukia"};
test("V4.5.43 actual scheduled date, once, and distinct objects; no invented manual jobs or duplicates",()=>{
 const unrelated={...j,id:"manual",scheduleId:undefined,date:"2026-12-08"};
 const v=employeeScheduleView([r,once],[a,b],[j,unrelated],"p",from,today);
 assert.equal(v.objectCount,2);assert.equal(v.ruleCount,2);assert.equal(v.weeklyVisits,2);
 assert.deepEqual(v.counts,[0,0,1,1,0,0,0]);assert.equal(v.rows[0].job.id,"j");assert.equal(v.rows[1].rule.id,"once");assert.equal(v.rows[1].job,null);
 assert.deepEqual(v.unplanned,[]);
});
test("transferred and archived occurrence never appears a second time for original person",()=>{
 const moved={...j,assignedPersonId:"other"};let v=employeeScheduleView([r],[a],[moved],"p",from,today);assert.equal(v.rows.length,0);
 v=employeeScheduleView([r],[a],[moved],"other",from,today);assert.equal(v.rows.length,1);assert.equal(v.rows[0].job.id,"j");
 v=employeeScheduleView([r],[a],[{...j,archivedAt:"x"}],"p",from,today);assert.equal(v.rows.length,0);
});
test("historical work is not fabricated; explicit recurring rule supplies only future dates",()=>{
 const v=employeeScheduleView([r],[a],[],"p",from,today);assert.deepEqual(v.rows.map(x=>x.date),["2026-12-09"]);assert.equal(v.rows[0].job,null);
 assert.deepEqual(ruleDates({...r,recurrence:"biweekly",start_date:"2026-12-07"},"teritorija","2026-12-14","2026-12-20"),[]);
});
test("address-only assignment is counted, but not assigned a fictional day",()=>{const v=employeeScheduleView([],[a],[],"p",from,today);assert.equal(v.objectCount,1);assert.equal(v.weeklyVisits,0);assert.deepEqual(v.unplanned,["a"]);});

test("V4.5.95 Tuesday on retained rule and Thursday on new rule resolve the same current assignment",()=>{
 const now="2026-12-15",week="2026-12-14";
 const old={...r,id:"old",active:false,service_types:["laiptine"],stair_days:[2,4],yard_days:[],updated_at:"2026-12-15T12:00:00Z"};
 const current={...old,id:"new",active:true,start_date:"2026-12-16",updated_at:"2026-12-15T12:00:01Z"};
 const tue={...j,id:"tue",scheduleId:"old",scheduleService:"laiptine",date:now,occurrenceDate:now};
 const thu={...tue,id:"thu",scheduleId:"new",date:"2026-12-17",occurrenceDate:"2026-12-17"};
 const otherWorker={...current,id:"other",person_id:"q"};
 const otherService={...current,id:"yard",service_types:["teritorija"]};
 const expired={...current,id:"expired",recurrence:"once",single_date:"2026-12-14"};
 const rules=[old,current,otherWorker,otherService,expired];
 const rows=employeeScheduleView([old,current],[a],[tue,thu],"p",week,now).rows;
 assert.deepEqual(rows.map(x=>x.rule.id),["old","new"]);
 for(const row of rows)assert.deepEqual(assignmentRefs(employeeRowAssignment(rules,row,"p",now)),[{id:"new",revision:current.updated_at}]);
 assert.deepEqual(employeeRowAssignment([old,otherWorker,otherService,expired],rows[0],"p",now),[]);
 assert.deepEqual(employeeRowAssignment(rules,{...rows[0],addressId:"b"},"p",now),[]);
 assert.deepEqual(employeeRowAssignment(rules,{...rows[0],service:"patikrinimas"},"p",now),[]);
 assert.equal(tue.scheduleId,"old");assert.equal(thu.scheduleId,"new");
 const ui=readFileSync(new URL("../src/components/app/EmployeeAssignments.tsx",import.meta.url),"utf8");
 assert.match(ui,/const canRule=\(row:Row\)=>row.service!=="kita"&&groupFor\(row\).length>0/);
 assert.match(ui,/if\(canRule\(row\)\)openGroup\(row,a\)/);
 assert.match(ui,/scope==="rule"\?group\[0\]:r/);
});
