import {normalizeTag,parseCustomScheduleNotes} from "../src/lib/smart-job-options.mjs";
import {cadenceDates} from "../src/lib/recurrence-cadence.mjs";
import {normalizeJobEntrances,entranceNumbersFor} from "../src/lib/job-entrances.mjs";
// Candidate recurrence planner. Pure calendar dates, no Supabase or automatic DB writes.
const fields=["address_id","person_id","recurrence","service_types","stair_days","yard_days","single_date","start_date","start_time","travel_mode","company_pass","pass_valid_until","notes","stair_entrance_numbers"];
function day(v){if(typeof v!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(v))return false;const d=new Date(v+"T00:00:00Z");return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===v;}
function plusDay(d,n){const v=new Date(d+"T00:00:00Z");v.setUTCDate(v.getUTCDate()+n);return v.toISOString().slice(0,10);}
function weekday(d){return (new Date(d+"T00:00:00Z").getUTCDay()+6)%7+1;}
function activeAddress(a){return !!a&&!a.archivedAt&&!a.deletedAt&&!["sustabdytas","nebeaptarnaujamas"].includes(a.status);}
function activeWorker(p){return p?.role==="darbuotojas"&&p.status==="aktyvus";}
function days(v){if(!Array.isArray(v)||v.length>7||new Set(v).size!==v.length||v.some(x=>!Number.isInteger(x)||x<1||x>7))throw Error("SCHEDULE_DAYS_INVALID");return [...v].sort((a,b)=>a-b);}
export function validateScheduleDraft(d,state,today,{existing=false}={}){
 if(!d||typeof d!=="object"||Array.isArray(d)||Object.keys(d).some(k=>!fields.includes(k))||!day(today))throw Error("SCHEDULE_DRAFT_INVALID");
 const address=state.addresses.find(a=>a.id===d.address_id),person=state.people.find(p=>p.id===d.person_id);
 if(!activeAddress(address))throw Error("SCHEDULE_ADDRESS_UNAVAILABLE");
 if(!activeWorker(person))throw Error("SCHEDULE_WORKER_UNAVAILABLE");
 if(!["once","weekly","biweekly","monthly"].includes(d.recurrence)||!Array.isArray(d.service_types)||d.service_types.length<1||d.service_types.length>2||new Set(d.service_types).size!==d.service_types.length||d.service_types.some(t=>!["laiptine","teritorija","kita"].includes(t)||t!=="kita"&&address.type!=="abu"&&address.type!==t)||d.service_types.includes("kita")&&d.service_types.length!==1)throw Error("SCHEDULE_SERVICE_INVALID");
 if(!existing&&!person.temporaryWorker&&((person.position==="valytojas"&&d.service_types.includes("teritorija"))||(person.position==="kiemsargis"&&d.service_types.includes("laiptine"))))throw Error("SCHEDULE_WORKER_SERVICE_CONFLICT");
 const custom=d.service_types.includes("kita");if(custom)normalizeTag(parseCustomScheduleNotes(d.notes).name);
 const stair=days(d.stair_days),yard=days(d.yard_days);
 let selected; if(d.stair_entrance_numbers!=null){try{if(!d.service_types.includes("laiptine"))throw Error("INVALID");selected=normalizeJobEntrances(d.stair_entrance_numbers,address,"laiptine");}catch{throw Error("SCHEDULE_ENTRANCES_INVALID");}}
 if(!day(d.start_date)||d.recurrence==="once"&&(!day(d.single_date)||d.single_date<today))throw Error("SCHEDULE_DATE_INVALID");
 if(["weekly","biweekly"].includes(d.recurrence)&&(d.service_types.includes("laiptine")&&!stair.length||(d.service_types.includes("teritorija")||custom)&&!yard.length))throw Error("SCHEDULE_DAYS_INVALID");
 if(d.start_time!=null&&d.start_time!==""&&(typeof d.start_time!=="string"||!/^([01]\d|2[0-3]):[0-5]\d$/.test(d.start_time)))throw Error("SCHEDULE_TIME_INVALID");
 if(!["self","public","company"].includes(d.travel_mode)||typeof d.company_pass!=="boolean"||d.company_pass&&d.travel_mode!=="public")throw Error("SCHEDULE_TRAVEL_INVALID");
 if(d.company_pass&&d.pass_valid_until!=null&&!day(d.pass_valid_until))throw Error("SCHEDULE_DATE_INVALID");
 if(typeof (d.notes??"")!=="string"||(d.notes??"").trim().length>2000)throw Error("SCHEDULE_NOTES_INVALID");
 return {address_id:address.id,person_id:person.id,recurrence:d.recurrence,service_types:[...d.service_types],stair_days:["weekly","biweekly"].includes(d.recurrence)&&d.service_types.includes("laiptine")?stair:[],yard_days:["weekly","biweekly"].includes(d.recurrence)&&(d.service_types.includes("teritorija")||custom)?yard:[],single_date:d.recurrence==="once"?d.single_date:null,start_date:d.start_date,start_time:d.start_time||null,travel_mode:d.travel_mode,company_pass:d.company_pass,pass_valid_until:d.company_pass?d.pass_valid_until??null:null,notes:(d.notes??"").trim(),...(selected?{stair_entrance_numbers:selected}:{})};
}
export function occurrenceKey(scheduleId,date,service){return JSON.stringify([scheduleId,date,service]);}
export function planOccurrences(rule,state,existing,today,horizon=28){
 if(!day(today)||!Number.isInteger(horizon)||horizon<1||horizon>28||!Array.isArray(existing)||typeof rule?.id!=="string"||!rule.id)throw Error("SCHEDULE_PLAN_INVALID");
 if(rule.active!==true)return [];
 const address=state.addresses.find(a=>a.id===rule.address_id),person=state.people.find(p=>p.id===rule.person_id);
 if(!activeAddress(address)||!activeWorker(person))return [];
 if(rule.recurrence==="once"&&day(rule.single_date)&&rule.single_date<today)return [];
 const d=validateScheduleDraft(Object.fromEntries(fields.map(k=>[k,rule[k]])),state,today,{existing:true});
 const seen=new Set(existing.map(o=>occurrenceKey(o.schedule_id,o.work_date,o.service)));
 const out=[],matches=new Map(),allEntranceNumbers=entranceNumbersFor(address),stairNumbers=d.stair_entrance_numbers??(allEntranceNumbers.length?allEntranceNumbers:undefined);
 if(d.recurrence!=="once")for(const service of d.service_types){const spec=d.recurrence==="monthly"?{kind:"monthly",anchorDate:d.start_date,monthDay:Number(d.start_date.slice(-2))}:{kind:d.recurrence,anchorDate:d.start_date,weekdays:service==="laiptine"?d.stair_days:d.yard_days};matches.set(service,new Set(cadenceDates(spec,today,plusDay(today,horizon-1))));}
 for(let i=0;i<horizon;i++){
  const date=plusDay(today,i);
  if(d.recurrence==="once"?date!==d.single_date:date<d.start_date)continue;
  if(address.serviceStartedAt&&date<address.serviceStartedAt||address.serviceEndedAt&&date>address.serviceEndedAt)continue;
  for(const service of d.service_types){
   if(d.recurrence!=="once"&&!matches.get(service).has(date))continue;
   const key=occurrenceKey(rule.id,date,service);
   if(seen.has(key))continue;
   seen.add(key);
   out.push({schedule_id:rule.id,work_date:date,service,addressId:address.id,assignedPersonId:person.id,worker:person.name,priority:"vidutine",status:"laukia",instructions:address.instructions||"",notes:service==="kita"?parseCustomScheduleNotes(d.notes).notes:d.notes,...(service==="kita"?{jobName:parseCustomScheduleNotes(d.notes).name}:{}),startTime:d.start_time||undefined,...(service==="laiptine"&&stairNumbers?{entranceNumbers:[...stairNumbers]}:{})});
  }
 }
 return out;
}
export {plusDay,weekday};
