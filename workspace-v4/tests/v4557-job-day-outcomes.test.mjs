import test from "node:test";
import assert from "node:assert/strict";
import {dayOutcome,outcomeCounts,workDay,nextWorkDay,canCompleteOnDay,canActOnDay,confirmJobOutcome} from "../src/lib/job-day-outcomes.mjs";
import {prepareJob} from "../server/address-job-contract.mjs";
import {buildWriteBatch} from "../server/core-write-sql.mjs";
const now="2026-12-09T10:00:00.000Z",today="2026-12-09",tomorrow="2026-12-10";
const job={id:"j",date:today,addressId:"a",worker:"A",assignedPersonId:"p",managerId:"m",status:"laukia",history:[],updatedAt:"2026-12-09T08:00:00Z"};
const address={id:"a",status:"aktyvus",updatedAt:now},person={id:"q",name:"B",role:"darbuotojas",status:"aktyvus",updatedAt:now},actor={id:"admin",role:"admin",displayName:"Admin"};
const state={jobs:[job],addresses:[address],people:[person]},cmd=(action,extra)=>({action,id:"j",expectedUpdatedAt:job.updatedAt,...extra});
test("missed same record moves to tomorrow; historical outcome remains; no duplicate",()=>{const p=prepareJob(cmd("missed",{day:today}),state,"x",now,actor);assert.equal(p.record.date,today);assert.equal(p.record.id,"j");assert.equal(dayOutcome(p.record,today,today),"missed");assert.equal(dayOutcome(p.record,tomorrow,today),"overdue");assert.equal(dayOutcome(p.record,tomorrow,tomorrow),"overdue");assert.deepEqual(outcomeCounts([p.record],today,today),{pending:0,done:0,missed:1,overdue:0,cancelled:0});assert.throws(()=>prepareJob(cmd("missed",{day:tomorrow}),state,"x",now,actor));assert.equal(nextWorkDay("2026-12-31"),"2027-01-01");assert.equal(workDay("2026-12-09T23:00:00Z"),tomorrow);});
test("transfer same job, unchanged date and manager, tracked old/new identity",()=>{const p=prepareJob(cmd("transfer",{personId:"q"}),state,"x",now,actor);assert.equal(p.record.assignedPersonId,"q");assert.equal(p.record.managerId,"m");assert.equal(p.record.date,today);assert.equal(p.record.history.at(-1).fromPersonId,"p");assert.equal(p.record.history.at(-1).actorId,"admin");assert.throws(()=>prepareJob(cmd("transfer",{personId:"foreign"}),state,"x",now,actor));const batch=buildWriteBatch(p,{org:"o",actor:"admin",sessionHash:"h",auditId:"audit",state},"SELECT ? AS token,'admin' AS userId,'o' AS organizationId,'admin' AS role");assert.equal(batch[2].kind,"assignment");assert.ok(!batch[2].sql.includes("manager_user_id"));assert.ok(batch.every(x=>!x.sql.includes("sa_schedule_rules")));});
test("completion retains missed history and actual person; GPS guard remains",()=>{const missed=prepareJob(cmd("missed",{day:today}),state,"x",now,actor).record;const p=prepareJob({action:"status",id:"j",expectedUpdatedAt:missed.updatedAt,status:"atlikta"},{...state,jobs:[missed]},"x","2026-12-10T10:00:00Z",actor);assert.equal(dayOutcome(p.record,today,tomorrow),"missed");assert.equal(dayOutcome(p.record,tomorrow,tomorrow),"done");assert.equal(p.record.history.at(-1).personId,"p");assert.throws(()=>prepareJob(cmd("status",{status:"atlikta"}),{...state,addresses:[{...address,gpsProtectionEnabled:true}]},"x",now,actor),/GPS/);});

test("cancel pending and future occurrence without changing schedule or deleting history",()=>{for(const date of [today,tomorrow]){
 const j={...job,date},state2={...state,jobs:[j]};const p=prepareJob(cmd("cancelOverdue",{day:date}),state2,"x",now,actor);
 assert.equal(p.record.id,"j");assert.equal(p.record.date,date);assert.equal(p.record.history.at(-1).workAction,"cancelled");assert.equal(p.record.history.at(-1).actorId,"admin");
 assert.equal(dayOutcome(p.record,date,today),"cancelled");assert.equal(outcomeCounts([p.record],date,today).cancelled,1);
 assert.equal(dayOutcome(p.record,nextWorkDay(date),nextWorkDay(date)),null);
 const batch=buildWriteBatch(p,{org:"o",actor:"admin",sessionHash:"h",auditId:"audit",state:state2},"SELECT ? AS token,'admin' AS userId,'o' AS organizationId,'admin' AS role");assert.ok(batch.every(x=>!x.sql.includes("sa_schedule_rules")));
 assert.throws(()=>prepareJob({action:"cancelOverdue",id:"j",expectedUpdatedAt:p.record.updatedAt,day:date},{...state2,jobs:[p.record]},"x",now,actor));
}});

test("management can complete earlier, today and future pending work with actual date and unchanged occurrence",()=>{
 const manager={id:"m",role:"manager",management:true,displayName:"Manager"};
 for(const date of ["2026-12-08",today,tomorrow]){
  const j={...job,date,type:"laiptine",entranceNumbers:[1,2]},st={...state,jobs:[j]};
  assert.equal(canCompleteOnDay(j,date,today),true);
  assert.equal(canActOnDay(j,date,today),date===today);
  const c=cmd("status",{status:"atlikta",completedEntranceNumbers:[1,2]});
  const p=prepareJob(c,st,"x",now,manager).record;
  assert.equal(p.id,j.id);assert.equal(p.date,date);assert.equal(workDay(p.completedAt),today);
  assert.equal(p.history.at(-1).originalDate,date);assert.equal(p.history.at(-1).workDay,today);
  assert.equal(canCompleteOnDay(p,date,today),false);
  assert.throws(()=>prepareJob(c,{...st,addresses:[{...address,gpsProtectionEnabled:true}]},"x",now,manager));
  assert.throws(()=>prepareJob(c,{...st,jobs:[{...j,gpsRequired:true}]},"x",now,manager));
  assert.throws(()=>prepareJob(c,{...st,jobs:[{...j,archivedAt:now}]},"x",now,manager));
  assert.throws(()=>prepareJob(c,{...st,jobs:[p]},"x",now,manager));
  // A past uncompleted occurrence was already actionable as overdue today for a scoped manager.
  if(date===tomorrow)assert.throws(()=>prepareJob(c,st,"x",now,{...manager,management:false}));
  else assert.equal(prepareJob(c,st,"x",now,{...manager,management:false}).record.status,"atlikta");
  if(date!==today)assert.throws(()=>prepareJob(cmd("missed",{day:date}),st,"x",now,manager));
 }
});

 test("only the exact committed outcome may update the list and accounting",()=>{
 const clean={...job,type:"laiptine",entranceNumbers:[1,2]},st={...state,jobs:[clean]};
 for(const c of [cmd("status",{status:"atlikta",completedEntranceNumbers:[1,2]}),cmd("missed",{day:today}),cmd("cancelOverdue",{day:today})]){
  const saved=prepareJob(c,st,"x",now,actor).record;
  assert.equal(confirmJobOutcome(clean,c,saved),true);
  assert.equal(confirmJobOutcome(clean,c,{...saved,updatedAt:clean.updatedAt}),false);
  assert.equal(confirmJobOutcome(clean,c,{...saved,addressId:"different"}),false);
  assert.equal(confirmJobOutcome(clean,c,{...saved,history:[]}),false);
  assert.equal(confirmJobOutcome(clean,c,{...saved,status:c.action==="status"?"laukia":"atlikta"}),false);
 }
 const done=prepareJob(cmd("status",{status:"atlikta",completedEntranceNumbers:[1,2]}),st,"x",now,actor).record;
 const undo={action:"undoOutcome",id:done.id,expectedUpdatedAt:done.updatedAt,day:today};
 const reopened=prepareJob(undo,{...st,jobs:[done]},"x","2026-12-09T11:00:00Z",actor).record;
 assert.equal(confirmJobOutcome(done,undo,reopened),true);
 assert.equal(dayOutcome(reopened,today,today),"pending");
 });
