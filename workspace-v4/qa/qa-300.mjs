// Persistent, deterministic synthetic QA suite. Never connects to D1, R2, external recipients or LIVE.
// Contract-level cases are labelled as such; deployed browser/provider tests are explicitly blocked here.
import assert from "node:assert/strict";
import {writeFileSync} from "node:fs";
import {preparePerson} from "../server/person-contract.mjs";
import {prepareAddress,prepareJob} from "../server/address-job-contract.mjs";
import {planOccurrences,validateScheduleDraft,plusDay} from "../server/schedule-contract.mjs";
import {sameVisitOverlap} from "../src/lib/schedule-conversion.mjs";
import {normalizeJobEntrances} from "../src/lib/job-entrances.mjs";
import {makeTabelis,monthDays,summaryRows} from "../src/lib/tabelis-report.mjs";
import {employeeReport} from "../src/lib/employee-tabelis.mjs";
import {outcomeCounts,dayOutcome,activeMisses} from "../src/lib/job-day-outcomes.mjs";
import {employeeScheduleView} from "../src/lib/employee-schedule-view.mjs";
import {checkPosition,completionEvidence} from "../server/photo-gps-contract.mjs";
import {companyInventoryAccess,inventoryRouteAccess,inventoryRights} from "../src/lib/inventory-permissions.mjs";
import {applicationJobAction,applicationScheduleEdit,applicationView} from "../src/lib/application-access.mjs";
import {createBackgroundQueue} from "../src/lib/background-action-queue.mjs";
import {matrixFor,personGroups} from "../src/lib/tabelis-export.mjs";

const date="2026-12-15",now=date+"T10:00:00.000Z",month="2026-12",actor={id:"qa-admin",role:"admin",displayName:"QA TEST"};
const cases=[],results=[];
const add=(group,label,run)=>cases.push({id:"QA-"+String(cases.length+1).padStart(3,"0"),group,label,run,level:"contract"});
const blocked=(group,label,reason)=>cases.push({id:"QA-"+String(cases.length+1).padStart(3,"0"),group,label,reason,level:"deployed-runtime"});
const repeat=(n,fn)=>{for(let i=0;i<n;i++)fn(i)};
const eq=(a,b)=>{assert.deepEqual(a,b);return a};
const profile=i=>({name:"QA TEST "+String(i+1).padStart(2,"0"),role:"darbuotojas",showPersonnelGroup:true,position:["valytojas","kiemsargis","valytojas_kiemsargis","kita"][i%4],positionTitle:"QA position "+i,employeeCode:String(960001+i),status:"aktyvus",notes:"Synthetic test only",phone:"00000000"+i,startedAt:"2026-12-01",homeAddress:"TEST "+i,homeCity:"Kaunas"});
const people=Array.from({length:10},(_,i)=>{const p=preparePerson({action:"create",data:profile(i)},[],"p"+i,now);return {...p.data,id:p.id,updatedAt:p.updatedAt}});
const adraft=i=>({street:"QA OBJECT "+i,city:"Kaunas",type:["laiptine","teritorija","abu"][i%3],entrances:i%5+1,status:"aktyvus",instructions:"Synthetic",notes:"QA",territoryAreaM2:100+i,buildingFloorCount:5+i,stairMultiplier:i%3+1});
const address=(i,type="abu")=>({...prepareAddress({action:"create",data:{...adraft(i),type}},[],"a"+i,now,date).record,name:"QA OBJECT "+i});
const addresses=Array.from({length:10},(_,i)=>address(i));
const state=(jobs=[],a=addresses,p=people)=>({jobs,addresses:a,people:p});
const create=(i,p=0,type="laiptine",d=date,at=now,a=addresses)=>prepareJob({action:"create",data:{addressId:a[i%a.length].id,type,assignedPersonId:people[p].id,date:d,priority:"vidutine",status:"laukia",notes:"QA",...(type==="laiptine"||type==="abu"?{entranceNumbers:Array.from({length:a[i%a.length].entrances},(_,n)=>n+1)}:{})}},state([],a),"j"+i,at,actor).record;
const change=(j,cmd,at=now,a=addresses,p=people)=>prepareJob({...cmd,id:j.id,expectedUpdatedAt:j.updatedAt},state([j],a,p),"qa-event",at,actor).record;
const done=(j,at=now,a=addresses)=>change(j,{action:"status",status:"atlikta"},at,a);
const transfer=(j,p,at=now)=>change(j,{action:"transfer",personId:people[p].id},at);
const report=(jobs,service="laiptine",filters={},m=month,t=date,a=addresses)=>makeTabelis({...state(jobs,a),schedules:[]},m,t,service,filters);
const attendance=(jobs,events=[],p=people)=>employeeReport(p,jobs,events,month,date);
const rule=(i,recurrence="weekly",types=["laiptine","teritorija"])=>({id:"r"+i,active:true,address_id:addresses[i%10].id,person_id:people[i%10].id,recurrence,service_types:types,stair_days:types.includes("laiptine")?[i%7+1]:[],yard_days:types.includes("teritorija")?[(i+2)%7+1]:[],single_date:recurrence==="once"?plusDay(date,i):null,start_date:date,start_time:i%2?"08:00":null,travel_mode:"self",company_pass:false,pass_valid_until:null,notes:"QA"});
const expectedQty=(j,svc)=>svc==="teritorija"?1:j.entranceNumbers.length*addresses.find(a=>a.id===j.addressId).stairMultiplier;
const owner=(i,delta=0)=>(i+delta)%10;
function seven(i){
 const p=owner(i),q=owner(i,1),r=owner(i,2),s=owner(i,3);
 const jobs=Array.from({length:7},(_,n)=>create(n,p,n%2?"teritorija":"laiptine"));
 // Finish 1, 2 and 3, transfer 4 twice and 5 once, then finish 6 and 7.
 for(const n of [0,1,2])jobs[n]=done(jobs[n]);
 jobs[3]=transfer(transfer(jobs[3],q),s);
 jobs[4]=transfer(jobs[4],r);
 for(const n of [5,6])jobs[n]=done(jobs[n]);
 jobs[3]=done(jobs[3]);jobs[4]=done(jobs[4]);
 return {jobs,p,q,r,s};
}

repeat(10,i=>add("personnel","Full profile "+i,()=>{const p=people[i];return eq([p.employeeCode,p.phone,p.homeCity,p.employmentPeriods[0].startedAt],[profile(i).employeeCode,profile(i).phone,"Kaunas","2026-12-01"])}));
repeat(10,i=>add("personnel","Reject duplicate identity "+i,()=>{const p=profile(i);assert.throws(()=>preparePerson({action:"create",data:i%2?{...p,name:"QA DUP "+i}:{...p,employeeCode:""}},people,"new",now),i%2?/PERSON_DUPLICATE_CODE/:/PERSON_DUPLICATE_NAME/);return "duplicate rejected"}));
repeat(10,i=>add("personnel","Archive then rehire "+i,()=>{const p=people[i],a=preparePerson({action:"archive",id:p.id,expectedUpdatedAt:p.updatedAt,endedAt:date},people,p.id,now),prev={...a.data,id:a.id,updatedAt:a.updatedAt};const b=preparePerson({action:"update",id:p.id,expectedUpdatedAt:prev.updatedAt,data:{...profile(i),startedAt:"2026-12-16"}},[prev],p.id,now);return eq(b.data.employmentPeriods.map(x=>[x.startedAt,x.endedAt??null]),[["2026-12-01",date],["2026-12-16",null]])}));
repeat(10,i=>add("addresses","Create mixed object "+i,()=>{const a=prepareAddress({action:"create",data:adraft(i)},[],"x"+i,now,date).record;return eq([a.type,a.entrances,a.territoryAreaM2,a.stairMultiplier],[adraft(i).type,i%5+1,100+i,i%3+1])}));
repeat(10,i=>add("addresses","Metadata patch preserves object "+i,()=>{const a=addresses[i],b=prepareAddress({action:"update",id:a.id,expectedUpdatedAt:a.updatedAt,data:{territoryAreaM2:999+i}},[a],a.id,now,date).record;return eq([b.street,b.entrances,b.stairMultiplier,b.territoryAreaM2],[a.street,a.entrances,a.stairMultiplier,999+i])}));
repeat(10,i=>add("addresses","Entrance bounds "+i,()=>{const a=addresses[i];assert.throws(()=>normalizeJobEntrances([a.entrances+1],a,"laiptine"),/JOB_ENTRANCES_INVALID/);return eq(normalizeJobEntrances([1],a,"laiptine"),[1])}));
repeat(10,i=>add("schedules","Weekly both services "+i,()=>{const r=rule(i),v=planOccurrences(r,state(),[],date);return eq([v.filter(x=>x.service==="laiptine").length,v.filter(x=>x.service==="teritorija").length,new Set(v.map(x=>x.work_date+":"+x.service)).size],[4,4,8])}));
repeat(10,i=>add("schedules","Biweekly both services "+i,()=>{const r=rule(i,"biweekly"),v=planOccurrences(r,state(),[],date);return eq([v.filter(x=>x.service==="laiptine").length,v.filter(x=>x.service==="teritorija").length],[2,2])}));
repeat(10,i=>add("schedules","Monthly clamp across February "+i,()=>{const r={...rule(i,"monthly",["laiptine"]),start_date:"2027-01-31"};const v=planOccurrences(r,state(),[],"2027-02-01",28);return eq(v.map(x=>x.work_date),["2027-02-28"])}));
repeat(10,i=>add("schedules","Once, idempotent fill "+i,()=>{const r=rule(i,"once"),v=planOccurrences(r,state(),[],date);return eq([v.length,planOccurrences(r,state(),v,date).length],[2,0])}));
for(const [label,run] of [
 ["Identical overlap",()=>eq(sameVisitOverlap(rule(0),{...rule(0),id:"other"},date),true)],
 ["Different worker no overlap",()=>eq(sameVisitOverlap(rule(0),{...rule(0),person_id:"p9"},date),false)],
 ["Different time no overlap",()=>eq(sameVisitOverlap(rule(0),{...rule(0),start_time:"09:00"},date),false)],
 ["Inactive worker produces no occurrences",()=>eq(planOccurrences(rule(0),state([],addresses,people.map((p,i)=>i===0?{...p,status:"atostogos"}:p)),[],date),[])],
 ["Invalid horizon rejected",()=>{assert.throws(()=>planOccurrences(rule(0),state(),[],date,29),/SCHEDULE_PLAN_INVALID/);return "rejected"}]
])add("schedules",label,run);
repeat(10,i=>add("job-outcomes","Complete and undo "+i,()=>{const j=create(i,i),x=done(j),y=change(x,{action:"undoOutcome",day:date});return eq([x.status,x.tabelisCompletion.stairs,y.status,y.id,y.date],["atlikta",expectedQty(j,"laiptine"),"laukia",j.id,j.date])}));
repeat(10,i=>add("job-outcomes","Missed then undo "+i,()=>{const j=create(i,i),x=change(j,{action:"missed",day:date}),y=change(x,{action:"undoOutcome",day:date});return eq([activeMisses(x).length,activeMisses(y).length,y.date],[1,0,date])}));
repeat(10,i=>add("job-outcomes","Cancel same occurrence "+i,()=>{const j=create(i,i),x=change(j,{action:"cancelOverdue",day:date});return eq([dayOutcome(x,date,date),x.id,x.date],["cancelled",j.id,j.date])}));
repeat(10,i=>add("transfers","Three successive handoffs "+i,()=>{const j=create(i,i),x=done(transfer(transfer(transfer(j,owner(i,1)),owner(i,2)),owner(i,3)));return eq([x.tabelisPlan.personId,x.tabelisCompletion.personId,x.history.filter(h=>h.workAction==="transfer").length,x.date],[people[i].id,people[owner(i,3)].id,3,j.date])}));
repeat(10,i=>add("transfers","Seven-job mixed chain "+i,()=>{const {jobs,p,q,r,s}=seven(i);return eq([jobs.filter(j=>j.assignedPersonId===people[p].id).length,jobs.filter(j=>j.assignedPersonId===people[r].id).length,jobs.filter(j=>j.assignedPersonId===people[s].id).length,jobs.filter(j=>j.assignedPersonId===people[q].id).length,new Set(jobs.map(j=>j.id)).size],[5,1,1,0,7])}));
repeat(10,i=>add("transfers","Completed work cannot be reassigned or stale-written "+i,()=>{const j=create(i,i),x=done(j);assert.throws(()=>transfer(x,owner(i,1)),/JOB_ASSIGNEE_INVALID/);assert.throws(()=>prepareJob({action:"transfer",id:x.id,expectedUpdatedAt:j.updatedAt,personId:people[owner(i,1)].id},state([x]),"e",now,actor),/CORE_CONFLICT/);return "rejected both"}));
repeat(10,i=>add("address-tabelis","Seven-job plan/fact and weekly sums "+i,()=>{const {jobs,p}=seven(i),a=report(jobs),b=report(jobs,"teritorija"),stair=jobs.filter(j=>j.type==="laiptine").reduce((n,j)=>n+expectedQty(j,"laiptine"),0);const orig=report(jobs,"laiptine",{person:people[p].id}),sum=summaryRows(a.rows,a.days,a.weeks);return eq([a.stats.planned,a.stats.done,b.stats.planned,b.stats.done,orig.stats.planned,orig.stats.done,sum.find(x=>x.key==="done").total,sum.find(x=>x.key==="doneWeek").total],[stair,stair,3,3,stair,stair-expectedQty(jobs[4],"laiptine"),stair,stair])}));
repeat(10,i=>add("address-tabelis","Weighted partial completion "+i,()=>{const a=[{...addresses[i],entrances:i%4+2,stairMultiplier:i%3+1}],j=create(0,i,"laiptine",date,now,a),x=change(j,{action:"status",status:"atlikta",completedEntranceNumbers:[1]},now,a),v=report([x],"laiptine",{},month,date,a);return eq([v.stats.planned,v.stats.done,v.stats.missed],[a[0].entrances*a[0].stairMultiplier,a[0].stairMultiplier,(a[0].entrances-1)*a[0].stairMultiplier])}));
repeat(10,i=>add("address-tabelis","Cross-month completion "+i,()=>{const j=create(i,i,"laiptine","2026-11-30","2026-11-30T09:00:00Z"),x=done(j,"2026-12-01T10:00:00Z"),a=report([x],"laiptine",{},"2026-11"),b=report([x]);return eq([a.stats.planned,a.stats.done,b.stats.planned,b.stats.done],[expectedQty(j,"laiptine"),0,0,expectedQty(j,"laiptine")])}));
for(const [m,n] of [["2026-02",28],["2028-02",29],["2026-04",30],["2026-12",31],["2027-01",31]])add("address-tabelis","Full calendar/export "+m,()=>{const j=done(create(0,0));const v=report([j],"laiptine",{},m,m+"-15");const group=personGroups(v)[0];return eq([v.days[0],v.days.length,v.weeks.flat().length,...(group?[matrixFor(v,group)[2].length]:[])],[m+"-01",n,n,...(group?[n+2]:[])])});
repeat(10,i=>add("employee-tabelis","Seven jobs attendance and handoff counts "+i,()=>{const {jobs,p,q,r,s}=seven(i),v=attendance(jobs),row=k=>v.rows.find(x=>x.person.id===people[k].id);return eq([v.done,v.incoming,v.outgoing,row(p).done,row(p).outgoing,row(p).cells[date].code,row(q).done,row(q).incoming,row(q).outgoing,row(r).done,row(s).done],[7,3,3,5,2,"D",0,1,1,1,1])}));
repeat(10,i=>add("employee-tabelis","Manual half day, leave and illness "+i,()=>{const p=people[i],events=[{id:"e1",personId:p.id,day:"2026-12-01",code:"D"},{id:"e2",personId:p.id,day:"2026-12-02",code:"PD"},{id:"e3",personId:p.id,day:"2026-12-03",code:"A"},{id:"e4",personId:p.id,day:"2026-12-04",code:"L"}],v=attendance([],events).rows.find(x=>x.person.id===p.id);return eq([v.workedDays,v.totals.PD,v.totals.A,v.totals.L],[1.5,.5,1,1])}));
repeat(10,i=>add("employee-tabelis","Employment boundary "+i,()=>{const p={...people[i],status:"nebedirba",employmentPeriods:[{startedAt:"2026-12-01",endedAt:"2026-12-10"}]},v=attendance([],[],[p]).rows[0];return eq([v.cells["2026-12-10"].employment,v.cells["2026-12-11"].code,v.workedDays],["employed","AT",0])}));
repeat(5,i=>add("employee-tabelis","Partial job must not mark full attendance "+i,()=>{const a=[{...addresses[i],entrances:3}],j=create(0,i,"laiptine",date,now,a),x=change(j,{action:"status",status:"atlikta",completedEntranceNumbers:[1]},now,a),v=attendance([x]).rows.find(x=>x.person.id===people[i].id);return eq([v.cells[date].code,v.cells[date].partial,v.done],["",1,1])}));
repeat(10,i=>add("calendar","Outcome counts agree with completed/cancelled/missed "+i,()=>{const a=done(create(0,i)),b=change(create(1,i),{action:"cancelOverdue",day:date}),c=change(create(2,i),{action:"missed",day:date}),d=create(3,i);return eq(outcomeCounts([a,b,c,d],date,date),{pending:1,done:1,missed:1,overdue:0,cancelled:1})}));
repeat(10,i=>add("calendar","Materialized occurrence is not forecast twice "+i,()=>{const r={...rule(i,"once",["laiptine"]),single_date:date},j={...create(i,i),scheduleId:r.id,scheduleService:"laiptine",occurrenceDate:date},v=employeeScheduleView([r],addresses,[j],people[i].id,"2026-12-14",date);return eq([v.rows.length,v.rows[0].job.id],[1,j.id])}));
repeat(5,i=>add("gps-media-push","GPS policy valid claim "+i,()=>{const a={...addresses[i],street:"QA",city:"Kaunas",gpsProtectionEnabled:true,gpsLocationConfirmed:true,gpsReference:"qa|kaunas",latitude:54.9,longitude:23.9},j={id:"j",addressId:a.id,status:"laukia"};return eq(checkPosition(a,j,"worker",{latitude:54.9,longitude:23.9,accuracy:5+i},undefined,now).distanceMeters,0)}));
repeat(5,i=>add("gps-media-push","GPS reject distant claim "+i,()=>{const a={...addresses[i],street:"QA",city:"Kaunas",gpsProtectionEnabled:true,gpsLocationConfirmed:true,gpsReference:"qa|kaunas",latitude:54.9,longitude:23.9},j={id:"j",addressId:a.id,status:"laukia"};assert.throws(()=>checkPosition(a,j,"worker",{latitude:55+i/100,longitude:23.9,accuracy:5},undefined,now),/GPS_OUTSIDE_RADIUS/);return "rejected"}));
for(const label of ["Physical GPS and browser geolocation permission","Actual R2 photo upload and WebP roundtrip","Worker completion with own uploaded photo","Actual push delivery to isolated test device","Document/photo viewer mobile browser"])blocked("gps-media-push",label,"Requires authenticated TEST browser/device and isolated media/PUSH bindings; no external service was invoked.");
repeat(10,i=>add("inventory","Independent inventory permission "+i,()=>{const kind=["vehicle","fuel","supply","tool"][i%4],key={vehicle:"inventoryVehicles",fuel:"inventoryFuel",supply:"inventorySupplies",tool:"inventoryTools"}[kind],level=["none","view","edit"][i%3],s={role:i%2?"manager":"worker",routePermissions:{[key]:level}};return eq([companyInventoryAccess(s,kind),inventoryRights(s.routePermissions)[key],inventoryRouteAccess(s,kind)],[level,level,level])}));
repeat(10,i=>add("security-performance","Permission isolation "+i,()=>{const role=i%2?"manager":"worker",s={role,permissions:{addresses:"edit",people:"view",calendar:"edit",jobs:i%3?"edit":"none"}};return eq([applicationView(s,"photos"),applicationScheduleEdit(s),applicationJobAction(s,"transfer")],[false,role==="manager"||i%3!==0,role==="manager"||i%3!==0])}));
repeat(5,i=>add("security-performance","Concurrent duplicate action queue "+i,async()=>{const q=createBackgroundQueue({limit:3});let resolve;const first=q.enqueue("job"+i,()=>new Promise(r=>resolve=r));await assert.rejects(q.enqueue("job"+i,()=>{throw Error("duplicate executed")}),/CORE_ACTION_PENDING/);resolve("ok");return eq(await first,"ok")}));
for(const label of ["Real mobile rendering all roles","Concurrent independent authenticated TEST clients","Real session revocation across devices","Cloudflare/D1 runtime latency benchmark","Persistent TEST account activation and scoped login"])blocked("security-performance",label,"Requires authenticated deployed TEST access; contract tests cannot substitute for provider/browser evidence.");

assert.equal(cases.length,300);
for(const c of cases){const start=performance.now();let result;try{result=c.reason?{status:"BLOCKED",evidence:c.reason}:{status:"PASS",evidence:await c.run()}}catch(e){result={status:"FAIL",evidence:{message:String(e.message).slice(0,500),expected:e.expected??null,actual:e.actual??null},severity:["address-tabelis","employee-tabelis","transfers","security-performance"].includes(c.group)?"HIGH":"MEDIUM"}}results.push({id:c.id,group:c.group,label:c.label,level:c.level,...result,ms:Math.round((performance.now()-start)*100)/100})}
const totals=Object.fromEntries(["PASS","FAIL","BLOCKED","SKIP"].map(s=>[s,results.filter(r=>r.status===s).length]));
const groupSummary={};for(const r of results){const g=groupSummary[r.group]??={PASS:0,FAIL:0,BLOCKED:0,SKIP:0};g[r.status]++}
console.log("SA_QA_SUMMARY "+JSON.stringify({total:results.length,totals,groups:groupSummary,scope:"synthetic contracts only; no provider runtime claim"}));
for(const r of results.filter(x=>x.status!=="PASS"))console.log("SA_QA_FINDING "+JSON.stringify(r));
for(const [g] of Object.entries(groupSummary))console.log("SA_QA_CASES "+g+" "+JSON.stringify(results.filter(r=>r.group===g).map(({id,label,status,evidence,ms})=>({id,label,status,evidence,ms}))));
if(process.env.QA_REPORT_PATH)writeFileSync(process.env.QA_REPORT_PATH,JSON.stringify({totals,groupSummary,results},null,2));
if(totals.FAIL)process.exitCode=1;
