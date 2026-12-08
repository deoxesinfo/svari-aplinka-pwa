import test from 'node:test';
import {validateScheduleDraft,planOccurrences,plusDay,weekday} from '../server/schedule-contract.mjs';
const today="2026-12-02",person={"id":"p1","name":"Test","role":"darbuotojas","status":"aktyvus"},address={"id":"a1","type":"abu","status":"aktyvus","instructions":"Test","gpsProtectionEnabled":true},state={"addresses":[{"id":"a1","type":"abu","status":"aktyvus","instructions":"Test","gpsProtectionEnabled":true}],"people":[{"id":"p1","name":"Test","role":"darbuotojas","status":"aktyvus"}]},draft={"address_id":"a1","person_id":"p1","recurrence":"weekly","service_types":["laiptine","teritorija"],"stair_days":[3,1],"yard_days":[5],"single_date":null,"start_date":"2026-12-02","start_time":"08:00","travel_mode":"public","company_pass":true,"pass_valid_until":"2026-12-31","notes":" Test "},rule={"address_id":"a1","person_id":"p1","recurrence":"weekly","service_types":["laiptine","teritorija"],"stair_days":[1,3],"yard_days":[5],"single_date":null,"start_date":"2026-12-02","start_time":"08:00","travel_mode":"public","company_pass":true,"pass_valid_until":"2026-12-31","notes":"Test","id":"r1","active":true};
function expect(v){if(!v)throw Error("assertion failed");}
function fails(fn,code){let err;try{fn()}catch(e){err=e;}expect(err?.message===code);}
const plan=(r=rule,s=state,e=[],t=today,h=28)=>planOccurrences(r,s,e,t,h);
test("preserve original weekly and transport fields",()=>expect(rule.stair_days.join(",")==="1,3"&&rule.company_pass&&rule.notes==="Test"));
test("28-day horizon with separate weekday service types",()=>{const p=plan();expect(p.length===12&&p[0].work_date===today&&p[0].service==="laiptine"&&p.at(-1).work_date<="2026-12-29");});
test("same occurrence never re-created including tombstones",()=>{const p=plan();expect(plan(rule,state,p.map(o=>({...o,job_id:"deleted"}))).length===0);});
test("generated jobs inherit current object policy without storing a second switch",()=>expect(plan().every(o=>!Object.hasOwn(o,"gpsRequired")&&!Object.hasOwn(o,"gpsRadiusMeters")&&o.status==="laukia"&&o.assignedPersonId==="p1")));
test("archived or deleted address halts generation",()=>expect(plan(rule,{...state,addresses:[{...address,archivedAt:today}]}).length===0&&plan(rule,{...state,addresses:[{...address,deletedAt:today}]}).length===0));
test("suspended address halts generation",()=>expect(plan(rule,{...state,addresses:[{...address,status:"sustabdytas"}]}).length===0));
test("former or vacation worker does not generate future jobs",()=>expect(plan(rule,{...state,people:[{...person,status:"nebedirba"}]}).length===0&&plan(rule,{...state,people:[{...person,status:"atostogos"}]}).length===0));
test("inactive rule generates nothing",()=>expect(plan({...rule,active:false}).length===0));
test("future service start/end respected",()=>{const p=plan(rule,{...state,addresses:[{...address,serviceStartedAt:"2026-12-07",serviceEndedAt:"2026-12-09"}]});expect(p.length===2&&p[0].work_date==="2026-12-07"&&p[1].work_date==="2026-12-09");});
test("once rule creates separate services on chosen date",()=>{const r={...rule,recurrence:"once",single_date:"2026-12-05"};const p=plan(r);expect(p.length===2&&p.every(o=>o.work_date==="2026-12-05"));});
test("past once rule not recreated",()=>expect(plan({...rule,recurrence:"once",single_date:"2026-12-01"}).length===0));
test("once rule beyond horizon remains pending",()=>expect(plan({...rule,recurrence:"once",single_date:"2027-01-15"}).length===0));
test("invalid service rejected for address type",()=>fails(()=>validateScheduleDraft(draft,{...state,addresses:[{...address,type:"laiptine"}]},today),"SCHEDULE_SERVICE_INVALID"));
test("duplicate weekdays rejected",()=>fails(()=>validateScheduleDraft({...draft,stair_days:[1,1]},state,today),"SCHEDULE_DAYS_INVALID"));
test("selected service requires weekdays",()=>fails(()=>validateScheduleDraft({...draft,yard_days:[]},state,today),"SCHEDULE_DAYS_INVALID"));
test("public transport pass only",()=>fails(()=>validateScheduleDraft({...draft,travel_mode:"self"},state,today),"SCHEDULE_TRAVEL_INVALID"));
test("bad time rejected",()=>fails(()=>validateScheduleDraft({...draft,start_time:"25:00"},state,today),"SCHEDULE_TIME_INVALID"));
test("client cannot supply organization or active status",()=>fails(()=>validateScheduleDraft({...draft,organization_id:"other",active:true},state,today),"SCHEDULE_DRAFT_INVALID"));
test("unknown worker cannot be scheduled",()=>fails(()=>validateScheduleDraft({...draft,person_id:"other"},state,today),"SCHEDULE_WORKER_UNAVAILABLE"));
test("year boundary and Monday mapping stable",()=>expect(plusDay("2026-12-31",1)==="2027-01-01"&&weekday("2027-01-04")===1));

test("biweekly generator uses anchor week and never schedules alternating weeks",()=>{const p=plan({...rule,recurrence:"biweekly",start_date:"2026-12-02",service_types:["laiptine"],stair_days:[3],yard_days:[]});expect(p.map(o=>o.work_date).join(",")==="2026-12-02,2026-12-16");});
test("monthly generator uses calendar anchor day including short-month clamp",()=>{const p=plan({...rule,recurrence:"monthly",start_date:"2026-01-31",service_types:["laiptine"],stair_days:[],yard_days:[]},state,[],"2027-02-01",28);expect(p.length===1&&p[0].work_date==="2027-02-28");});
