import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {applicationView,applicationScheduleEdit,applicationJobAction} from "../src/lib/application-access.mjs";
import {routeAudience} from "../src/lib/staff-release-contract.mjs";
const read=p=>readFileSync(new URL("../src/"+p,import.meta.url),"utf8");
test("canonical planning links preserve independent module permissions and existing fallback",()=>{
 const manager={ok:true,organization:{id:"org"},user:{id:"user"},role:"manager",permissions:{calendar:"edit",addresses:"edit",people:"view",jobs:"none"}};
 assert.equal(applicationScheduleEdit(manager),true);
 assert.equal(applicationJobAction(manager,"create"),true);
 assert.equal(routeAudience(manager,"/darbai"),"denied");
 assert.equal(applicationView({...manager,permissions:{...manager.permissions,calendar:"none"}},"calendar"),false);
 const people=read("routes/people-candidate.tsx"),addresses=read("routes/addresses-candidate.tsx"),detail=read("routes/address-detail-candidate.tsx"),calendar=read("routes/calendar-candidate.tsx"),jobs=read("routes/jobs-candidate.tsx");
 assert.ok(people.includes('search={{personId:p.id}}'));assert.ok(people.includes(':<EmployeeAssignments'));
 assert.ok(addresses.includes('!useCalendarFor(a)?'));assert.ok(addresses.includes('search:{addressId:a.id}'));
 assert.ok(detail.includes('search={{addressId:a.id}}'));assert.ok(detail.includes(':<AssignedSchedules'));
 assert.ok(calendar.includes('setPersonId(linkedPerson)'));assert.ok(calendar.includes('setManageAddress(linkedAddress)'));
 assert.ok(jobs.includes('Planuoti kalendoriuje'));assert.ok(jobs.includes('!employee&&!calendarPlanningHome'));
});
