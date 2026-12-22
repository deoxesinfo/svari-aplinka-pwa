import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {employeeScheduleView} from "../src/lib/employee-schedule-view.mjs";
import {applicationScheduleEdit} from "../src/lib/application-access.mjs";
const read=p=>readFileSync(new URL("../src/"+p,import.meta.url),"utf8");
test("calendar hosts the existing assignment planners without a second week selector",()=>{
 const c=read("routes/calendar-candidate.tsx"),e=read("components/app/EmployeeAssignments.tsx");
 assert.match(c,/<EmployeeAssignments[^>]*selectedDate=\{day\}/);
 assert.match(c,/<AssignedSchedules[^>]*initialDate=\{day\}/);
 assert.match(c,/<WorkAssignmentDialog[^>]*initialDate=\{day\}/);
 assert.match(e,/const week=calendarDate\?weekStart\(calendarDate\):from/);
 assert.match(e,/!calendarDate&&<div className="grid grid-cols-7/);
 assert.match(e,/scope==="rule"\?"assignment":"date"/);
});
test("new planning entry keeps server schedule permission checks and date selection",()=>{
 const c=read("routes/calendar-candidate.tsx"),d=read("components/app/WorkAssignmentDialog.tsx");
 assert.match(c,/canSchedule=applicationScheduleEdit\(session\)/);
 assert.match(c,/canSchedule&&<WorkAssignmentDialog/);assert.match(c,/Pridėti darbą \/ užduotį/);assert.match(c,/initialRecurrence=\{cadence===/);
 assert.match(c,/defaultPersonId=\{chosen\?\.id\}/);
 assert.match(d,/initialDate&&initialDate>=todayISO\(\)\?initialDate:todayISO\(\)/);
 const s={role:"manager",permissions:{calendar:"edit",addresses:"edit",people:"view",jobs:"none"}};
 assert.equal(applicationScheduleEdit(s),true);
 assert.equal(applicationScheduleEdit({...s,permissions:{...s.permissions,calendar:"view"}}),false);
 assert.equal(applicationScheduleEdit({...s,permissions:{...s.permissions,addresses:"view"}}),false);
});
test("future schedule forecasts keep their rule identity without inventing a job",()=>{
 const today="2026-12-21",a={id:"a",street:"Test",status:"aktyvus",assignedPersonIds:["p"]};
 const r={id:"r",address_id:"a",person_id:"p",active:true,recurrence:"weekly",service_types:["teritorija"],stair_days:[],yard_days:[3],start_date:"2026-12-21"};
 const v=employeeScheduleView([r],[a],[],"p","2027-01-25",today);
 assert.equal(v.rows.length,1);assert.equal(v.rows[0].date,"2027-01-27");assert.equal(v.rows[0].rule.id,"r");assert.equal(v.rows[0].job,null);
});
