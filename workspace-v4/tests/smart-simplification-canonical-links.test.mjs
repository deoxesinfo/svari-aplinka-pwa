import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {applicationView,applicationScheduleEdit,applicationJobAction,canonicalWorkSurface} from "../src/lib/application-access.mjs";
import {routeAudience} from "../src/lib/staff-release-contract.mjs";
import {linkedWorkDay} from "../src/lib/calendar-presentation.mjs";
const read=p=>readFileSync(new URL("../src/"+p,import.meta.url),"utf8");
test("canonical planning links preserve independent module permissions and existing fallback",()=>{
 const manager={ok:true,organization:{id:"org"},user:{id:"user"},role:"manager",permissions:{calendar:"edit",addresses:"edit",people:"view",jobs:"none"}};
 assert.equal(applicationScheduleEdit(manager),true);
 assert.equal(applicationJobAction(manager,"create"),true);
 assert.equal(routeAudience(manager,"/darbai"),"denied");
 assert.equal(applicationView({...manager,permissions:{...manager.permissions,calendar:"none"}},"calendar"),false);
 const people=read("routes/people-candidate.tsx"),addresses=read("routes/addresses-candidate.tsx"),detail=read("routes/address-detail-candidate.tsx"),calendar=read("routes/calendar-candidate.tsx"),jobs=read("routes/jobs-candidate.tsx");
 assert.ok(people.includes('search={{personId:p.id}}'));assert.ok(people.includes(':<EmployeeAssignments'));
 assert.ok(addresses.includes('!useCalendarFor(a)?'));assert.ok(!addresses.includes('search:{addressId:a.id}'));
 assert.ok(detail.includes('search={{addressId:a.id}}'));assert.ok(detail.includes(':<AssignedSchedules'));
 assert.ok(calendar.includes('useSessionViewState("calendar.person",linkedPerson)'));assert.ok(calendar.includes('useSessionViewState("calendar.addressFilter",linkedAddress)'));
 assert.ok(jobs.includes('Planuoti darbus'));assert.ok(jobs.includes('!employee&&!calendarPlanningHome'));
});

test("planning and execution separation retains legacy rights and exact selected day",()=>{
 const all={role:"manager",permissions:{calendar:"edit",jobs:"edit"}},calendarOnly={role:"manager",permissions:{calendar:"edit",jobs:"none"}},jobsOnly={role:"worker",permissions:{calendar:"none",jobs:"edit"}};
 assert.deepEqual(canonicalWorkSurface(all,"planning"),{planningOnly:true,editInCalendar:false});
 assert.deepEqual(canonicalWorkSurface(all,"execution"),{planningOnly:false,editInCalendar:true});
 assert.equal(canonicalWorkSurface(calendarOnly,"planning").planningOnly,false);
 assert.equal(canonicalWorkSurface(jobsOnly,"execution").editInCalendar,false);
 assert.equal(canonicalWorkSurface({role:"admin"},"planning").planningOnly,true);
 assert.equal(linkedWorkDay("2026-12-27"),"2026-12-27");
 for(const bad of ["2026-02-31","2026-13-01","",null,20261227,["2026-12-27"]])assert.equal(linkedWorkDay(bad),"");
 const row=read("components/app/JobRow.tsx"),details=read("components/app/JobDetailDialog.tsx"),calendar=read("routes/calendar-candidate.tsx"),jobs=read("routes/jobs-candidate.tsx");
 assert.ok(row.includes('if(planningOnly)openExecution();else setDetailsOpen(true)'));
 assert.ok(row.includes('canOutcome=!planningOnly&&applicationJobAction'));
 assert.ok(row.includes('search:{jobId:job.id,day:inspectionDate??job.date}'));
 assert.ok(details.includes('size-4 shrink-0"/> Redaguoti'));assert.ok(details.includes('search:{editJobId:job.id,day:job.date}'));
 assert.ok(calendar.includes('surface="planning"'));assert.ok(read('components/app/forms.tsx').includes('planningOnly?<Field label="Būsena"'));assert.ok(calendar.includes('j.id===linkedEdit&&!j.deletedAt'));
 assert.ok(jobs.includes('j.id===linkedJob&&!j.deletedAt'));assert.ok(jobs.includes('linkedJob?(linkedDay||j.date)'));
});

test("own work without photo edit shows a permission explanation, never a proof bypass",()=>{
 const detail=read("components/app/JobDetailDialog.tsx");
 assert.ok(detail.includes('job.canCompleteOwn===true&&applicationEdit(session,"jobs")&&!applicationEdit(session,"photos")'));
 assert.ok(detail.includes('Darbo užbaigimui reikalinga nuotraukų įkėlimo teisė'));
 assert.ok(detail.includes('const ownProof=!canOutcome&&job?.canCompleteOwn===true&&applicationEdit(session,"jobs")&&applicationEdit(session,"photos")'));
});
