import {validateScheduleDraft,planOccurrences,plusDay} from "./schedule-contract.mjs";
import {ruleDates} from "../src/lib/employee-schedule-view.mjs";
import {captureTabelis} from "../src/lib/tabelis-snapshot.mjs";
import {schedulesOverlap,classifyScheduleConversion,conversionConfirmed,MAX_CONVERSION_RULES} from "../src/lib/schedule-conversion.mjs";
export {schedulesOverlap};
const fields=["address_id","person_id","recurrence","service_types","stair_days","yard_days","single_date","start_date","start_time","travel_mode","company_pass","pass_valid_until","notes","stair_entrance_numbers"];
const validId=x=>typeof x==="string"&&x.length>0&&x.length<=128&&/^[A-Za-z0-9_-]+$/.test(x);
const stamp=x=>typeof x==="string"&&x.length<=32&&Number.isFinite(Date.parse(x));
const day=x=>typeof x==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x+"T00:00:00Z").toISOString().slice(0,10)===x;
const fail=code=>{throw Error(code)};
export function validateChangeCommand(c){
 if(!c||!["edit","transfer","remove"].includes(c.operation)||!["rule","date"].includes(c.scope)||c.action!=="change"||c.confirmed!==true||!validId(c.id)||!stamp(c.expectedUpdatedAt))fail("SCHEDULE_COMMAND_INVALID");
 const keys=["action","operation","scope","id","expectedUpdatedAt","confirmed"];
 if(c.operation==="edit"){if(c.scope!=="rule"||!c.data)fail("SCHEDULE_COMMAND_INVALID");keys.push("data");
  if(Object.hasOwn(c,"mergeRules")){keys.push("mergeRules");if(!Array.isArray(c.mergeRules)||!c.mergeRules.length||c.mergeRules.length>MAX_CONVERSION_RULES||c.mergeRules.some(r=>!r||Object.keys(r).sort().join(",")!=="id,revision"||!validId(r.id)||r.id===c.id||!stamp(r.revision))||new Set(c.mergeRules.map(r=>r.id)).size!==c.mergeRules.length)fail("SCHEDULE_COMMAND_INVALID");}
 }
 if(c.operation==="transfer"){if(!validId(c.person_id))fail("SCHEDULE_COMMAND_INVALID");keys.push("person_id");}
 if(c.scope==="rule"&&Object.hasOwn(c,"service")){if(!["edit","transfer"].includes(c.operation)||!["laiptine","teritorija"].includes(c.service))fail("SCHEDULE_COMMAND_INVALID");keys.push("service");}
 if(c.scope==="date"){if(!day(c.date)||!["laiptine","teritorija"].includes(c.service)||!validId(c.jobId)||!stamp(c.expectedJobUpdatedAt))fail("SCHEDULE_COMMAND_INVALID");keys.push("date","service","jobId","expectedJobUpdatedAt");}
 if(Object.keys(c).sort().join(",")!==keys.sort().join(","))fail("SCHEDULE_COMMAND_INVALID");
 return c;
}
const isWorker=p=>p?.role==="darbuotojas"&&p.status==="aktyvus";
const isAddress=a=>!!a&&!a.archivedAt&&!a.deletedAt&&!["sustabdytas","nebeaptarnaujamas"].includes(a.status);
export function assertNoOverlap(rule,others,today){if(others.some(other=>other.id!==rule.id&&schedulesOverlap(rule,other,today)))fail("SCHEDULE_OVERLAP");}
export function freshStart(d,cutoff){
 if(d.recurrence==="once"){if(d.single_date<cutoff)fail("SCHEDULE_DATE_INVALID");return {...d,start_date:d.single_date};}
 if(d.start_date>=cutoff)return d;
 if(d.recurrence==="weekly")return {...d,start_date:cutoff};
 const all=d.service_types.flatMap(s=>ruleDates(d,s,cutoff,plusDay(cutoff,62))).sort();
 if(!all.length)fail("SCHEDULE_DATE_INVALID");
 // A clamped 29–31 date cannot safely become a new monthly anchor. Ask admin for an explicit new start.
 if(d.recurrence==="monthly"&&all[0].slice(-2)!==d.start_date.slice(-2))fail("SCHEDULE_MONTHLY_ANCHOR_REVIEW");
 return {...d,start_date:all[0]};
}
// Only a single incompatible cleaning rule can be repaired this way. Archived/deleted
// occurrences belong to its old service and remain untouched; active evidence still blocks.
export function isScheduleTypeRepair(c,rule,address){
 return c?.scope==="rule"&&c.operation==="edit"&&!c.service&&rule?.service_types?.length===1&&["laiptine","teritorija"].includes(rule.service_types[0])&&["laiptine","teritorija"].includes(address?.type)&&rule.service_types[0]!==address.type&&c.data?.service_types?.length===1&&c.data.service_types[0]===address.type&&c.data.address_id===rule.address_id&&c.data.person_id===rule.person_id;
}
export function pendingSafe(j,pristine){
 if(!j||j.status!=="laukia"||j.archived_at||j.deleted_at||j.scheduled_date!==j.work_date||j.has_evidence!==0||!j.person_id)return false;
 let data;try{data=JSON.parse(j.data_json);}catch{return false;}
 if(!data||data.completedAt||data.inspection||data._jobPurgePending||data.gpsVerification||data.gpsOverride||!Array.isArray(data.comments||[])||(data.comments||[]).length||!Array.isArray(data.history||[]))return false;
 if(pristine&&((data.history||[]).length!==1||data.history[0].text!=="Darbas sukurtas pagal grafiką"))return false;
 return true;
}
export function planScheduleChange({command,rule,address,source,target,others,rows,today,now,newId,jobId,assignmentId,retainedId,retainedAssignmentId}){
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
 if(rows.some(j=>!pendingSafe(j,true)||j.person_id!==rule.person_id||j.manager_user_id!=null))fail("SCHEDULE_HISTORY_PROTECTED");
 let replacement=null,occurrences=[],mergedRules=[],retained=null,retainedOccurrences=[];
 const narrow=(d,service)=>({...d,service_types:[service],stair_days:service==="laiptine"?d.stair_days:[],yard_days:service==="teritorija"?d.yard_days:[],stair_entrance_numbers:service==="laiptine"?d.stair_entrance_numbers:undefined});
 const split=!!c.service&&rule.service_types.length===2;
 if(c.service&&!rule.service_types.includes(c.service))fail("SCHEDULE_COMMAND_INVALID");
 if(c.operation!=="remove"){
  const base=Object.fromEntries(fields.map(k=>[k,rule[k]]));
  const raw=c.operation==="edit"?c.data:{...(c.service?narrow(base,c.service):base),person_id:target.id};
  if(c.service&&(raw.service_types?.length!==1||raw.service_types[0]!==c.service))fail("SCHEDULE_COMMAND_INVALID");
  if(raw.address_id!==rule.address_id||raw.person_id!==(c.operation==="edit"?rule.person_id:target.id)||c.operation==="transfer"&&target.id===rule.person_id)fail("SCHEDULE_COMMAND_INVALID");
  const state={addresses:[address],people:[c.operation==="edit"?source:target]};
  const draft=freshStart(validateScheduleDraft(raw,state,today),cutoff);
  replacement={...draft,id:newId,active:true,created_at:now,updated_at:now};
  if(c.operation==="edit"){
   const {merge,blocked}=classifyScheduleConversion(rule,replacement,others,cutoff,address);
   if(blocked.length)fail("SCHEDULE_OVERLAP_INCOMPATIBLE");
   if(!conversionConfirmed(c.mergeRules,merge))fail(merge.length&&!c.mergeRules?"SCHEDULE_MERGE_CONFIRM_REQUIRED":"SCHEDULE_MERGE_CHANGED");
   mergedRules=merge;
  }else assertNoOverlap(replacement,others.filter(r=>r.id!==rule.id),cutoff);
  if(split){
   if(!validId(retainedId)||!validId(retainedAssignmentId)||retainedId===newId)fail("SCHEDULE_COMMAND_INVALID");
   const service=rule.service_types.find(s=>s!==c.service),keepState={addresses:[address],people:[source]};
   const keep=freshStart(validateScheduleDraft(narrow(base,service),keepState,today),cutoff);
   retained={...keep,id:retainedId,active:true,created_at:now,updated_at:now};
   assertNoOverlap(retained,others.filter(r=>r.id!==rule.id),cutoff);
   retainedOccurrences=planOccurrences(retained,keepState,[],cutoff,27).map(o=>({...o,id:jobId()}));
  }
  occurrences=planOccurrences(replacement,state,[],cutoff,27).map(o=>({...o,id:jobId()})); // tomorrow through today+27
  const mergedIds=new Set(mergedRules.map(r=>r.id));
  for(const j of rows)if(mergedIds.has(j.schedule_id)){
   const r=mergedRules.find(r=>r.id===j.schedule_id);
   const next=occurrences.find(o=>o.work_date===j.work_date&&o.service===j.service);
   if(!r.service_types.includes(j.service)||!ruleDates(r,j.service,j.work_date,j.work_date).length||!next)fail("SCHEDULE_HISTORY_PROTECTED");
   const before=JSON.parse(j.data_json),fact=before.tabelisPlan;
   const after=captureTabelis({type:next.service,addressId:address.id,assignedPersonId:source.id,worker:source.name,entranceNumbers:next.entranceNumbers},address,now);
   // Do not silently discard individual planned metadata or replace a captured quantity/entrance scope.
   if((before.notes??"")!==next.notes||(before.startTime??null)!==(next.startTime??null)||(before.instructions??"")!==next.instructions||
      before.entranceNumbers!==undefined&&JSON.stringify(before.entranceNumbers)!==JSON.stringify(next.entranceNumbers)||
      fact&&["addressId","type","personId","stairs","territory","entranceNumbers"].some(k=>JSON.stringify(fact[k]??null)!==JSON.stringify(after?.[k]??null)))fail("SCHEDULE_HISTORY_PROTECTED");
  }
  if(rows.some(j=>j.schedule_id!==undefined&&j.schedule_id!==rule.id&&!mergedIds.has(j.schedule_id)))fail("SCHEDULE_CONFLICT");
 }
 return {c,rule,address,source,target,others,rows,cutoff,now,replacement,occurrences,assignmentId,mergedRules,repairArchivedRule:isScheduleTypeRepair(c,rule,address),...(retained?{retained,retainedOccurrences,retainedAssignmentId}:{})};
}
