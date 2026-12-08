import test from "node:test";
import assert from "node:assert/strict";
import {employeeScheduleView,ruleDates} from "../src/lib/employee-schedule-view.mjs";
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
