import {validateScheduleDraft,planOccurrences,plusDay} from "./schedule-contract.mjs";
import {ruleDates,weekStart} from "../src/lib/employee-schedule-view.mjs";
const fields=["address_id","person_id","recurrence","service_types","stair_days","yard_days","single_date","start_date","start_time","travel_mode","company_pass","pass_valid_until","notes","stair_entrance_numbers"];
const validId=x=>typeof x==="string"&&x.length>0&&x.length<=128&&/^[A-Za-z0-9_-]+$/.test(x);
const stamp=x=>typeof x==="string"&&x.length<=32&&Number.isFinite(Date.parse(x));
const day=x=>typeof x==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x+"T00:00:00Z").toISOString().slice(0,10)===x;
const fail=code=>{throw Error(code)};
export function validateChangeCommand(c){
 if(!c||!["edit","transfer","remove"].includes(c.operation)||!["rule","date"].includes(c.scope)||c.action!=="change"||c.confirmed!==true||!validId(c.id)||!stamp(c.expectedUpdatedAt))fail("SCHEDULE_COMMAND_INVALID");
 const keys=["action","operation","scope","id","expectedUpdatedAt","confirmed"];
 if(c.operation==="edit"){if(c.scope!=="rule"||!c.data)fail("SCHEDULE_COMMAND_INVALID");keys.push("data");}
 if(c.operation==="transfer"){if(!validId(c.person_id))fail("SCHEDULE_COMMAND_INVALID");keys.push("person_id");}
 if(c.scope==="date"){if(!day(c.date)||!["laiptine","teritorija"].includes(c.service)||!validId(c.jobId)||!stamp(c.expectedJobUpdatedAt))fail("SCHEDULE_COMMAND_INVALID");keys.push("date","service","jobId","expectedJobUpdatedAt");}
 if(Object.keys(c).sort().join(",")!==keys.sort().join(","))fail("SCHEDULE_COMMAND_INVALID");
 return c;
}
const isWorker=p=>p?.role==="darbuotojas"&&p.status==="aktyvus";
const isAddress=a=>!!a&&!a.archivedAt&&!a.deletedAt&&!["sustabdytas","nebeaptarnaujamas"].includes(a.status);
export function schedulesOverlap(a,b,today){
 if(!a.active||!b.active||a.address_id!==b.address_id)return false;
 const common=a.service_types.filter(s=>b.service_types.includes(s));
 for(const service of common){
  if(a.recurrence==="once"||b.recurrence==="once"){
   const one=a.recurrence==="once"?a:b,other=one===a?b:a;
   if(one.single_date>=today&&ruleDates(other,service,one.single_date,one.single_date).length)return true;
   continue;
  }
  if(a.recurrence==="monthly"||b.recurrence==="monthly")return true; // conservative for future month-end clamping
  const ad=service==="laiptine"?a.stair_days:a.yard_days,bd=service==="laiptine"?b.stair_days:b.yard_days;
  if(!ad.some(d=>bd.includes(d)))continue;
  if(a.recurrence==="weekly"||b.recurrence==="weekly")return true;
  if(Math.abs(Date.parse(weekStart(a.start_date))-Date.parse(weekStart(b.start_date)))/604800000%2===0)return true;
 }
 return false;
}
export function assertNoOverlap(rule,others,today){if(others.some(other=>other.id!==rule.id&&schedulesOverlap(rule,other,today)))fail("SCHEDULE_OVERLAP");}
function freshStart(d,cutoff){
 if(d.recurrence==="once"){if(d.single_date<cutoff)fail("SCHEDULE_DATE_INVALID");return {...d,start_date:d.single_date};}
 if(d.start_date>=cutoff)return d;
 if(d.recurrence==="weekly")return {...d,start_date:cutoff};
 const all=d.service_types.flatMap(s=>ruleDates(d,s,cutoff,plusDay(cutoff,62))).sort();
 if(!all.length)fail("SCHEDULE_DATE_INVALID");
 // A clamped 29–31 date cannot safely become a new monthly anchor. Ask admin for an explicit new start.
 if(d.recurrence==="monthly"&&all[0].slice(-2)!==d.start_date.slice(-2))fail("SCHEDULE_MONTHLY_ANCHOR_REVIEW");
 return {...d,start_date:all[0]};
}
export function pendingSafe(j,pristine){
 if(!j||j.status!=="laukia"||j.archived_at||j.deleted_at||j.scheduled_date!==j.work_date||j.has_evidence!==0||!j.person_id)return false;
 let data;try{data=JSON.parse(j.data_json);}catch{return false;}
 if(!data||data.completedAt||data.inspection||data._jobPurgePending||data.gpsVerification||data.gpsOverride||!Array.isArray(data.comments||[])||(data.comments||[]).length||!Array.isArray(data.history||[]))return false;
 if(pristine&&((data.history||[]).length!==1||data.history[0].text!=="Darbas sukurtas pagal grafiką"))return false;
 return true;
}
export function planScheduleChange({command,rule,address,source,target,others,rows,today,now,newId,jobId,assignmentId}){
 const c=validateChangeCommand(command);
 if(!rule||rule.id!==c.id||rule.updated_at!==c.expectedUpdatedAt||!isAddress(address)||!isWorker(source))fail("SCHEDULE_CONFLICT");
 const cutoff=c.scope==="rule"?plusDay(today,1):c.date;
 if(cutoff<today||c.scope==="rule"&&!rule.active)fail("SCHEDULE_CONFLICT");
 if(c.operation==="transfer"&&(!isWorker(target)||target.id!==c.person_id))fail("SCHEDULE_WORKER_UNAVAILABLE");
 if(!Array.isArray(rows)||rows.length>56)fail("SCHEDULE_HISTORY_PROTECTED");
 if(c.scope==="date"){
  const j=rows.find(x=>x.id===c.jobId&&x.work_date===c.date&&x.service===c.service);
  if(rows.length!==1||!j||j.updated_at!==c.expectedJobUpdatedAt||!pendingSafe(j,false))fail("SCHEDULE_HISTORY_PROTECTED");
  if(c.operation==="transfer"&&j.person_id===target.id)fail("SCHEDULE_WORKER_UNAVAILABLE");
  return {c,rule,address,source,target,others,rows,cutoff,now,replacement:null,occurrences:[],assignmentId};
 }
 if(rows.some(j=>!pendingSafe(j,true)||j.person_id!==rule.person_id))fail("SCHEDULE_HISTORY_PROTECTED");
 let replacement=null,occurrences=[];
 if(c.operation!=="remove"){
  const raw=c.operation==="edit"?c.data:{...Object.fromEntries(fields.map(k=>[k,rule[k]])),person_id:target.id};
  if(raw.address_id!==rule.address_id||raw.person_id!==(c.operation==="edit"?rule.person_id:target.id)||c.operation==="transfer"&&target.id===rule.person_id)fail("SCHEDULE_COMMAND_INVALID");
  const state={addresses:[address],people:[c.operation==="edit"?source:target]};
  const draft=freshStart(validateScheduleDraft(raw,state,today),cutoff);
  replacement={...draft,id:newId,active:true,created_at:now,updated_at:now};
  assertNoOverlap(replacement,others.filter(r=>r.id!==rule.id),cutoff);
  occurrences=planOccurrences(replacement,state,[],cutoff,27).map(o=>({...o,id:jobId()})); // tomorrow through today+27
 }
 return {c,rule,address,source,target,others,rows,cutoff,now,replacement,occurrences,assignmentId};
}
