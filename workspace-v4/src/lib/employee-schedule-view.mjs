import {cadenceDates} from "./recurrence-cadence.mjs";
const services=["laiptine","teritorija","kita"];
const date=(d,n=0)=>{const a=new Date(d+"T00:00:00Z");a.setUTCDate(a.getUTCDate()+n);return a.toISOString().slice(0,10)};
const weekday=d=>(new Date(d+"T00:00:00Z").getUTCDay()+6)%7+1;
const live=a=>!!a&&!a.archivedAt&&!a.deletedAt&&!["sustabdytas","nebeaptarnaujamas"].includes(a.status);
export const weekStart=d=>date(d,1-weekday(d));
export const weekDate=date;
const current=(r,today)=>r.active===true&&(r.recurrence!=="once"||r.single_date>=today);
export function ruleDates(r,service,from,to){
 if(!r.service_types.includes(service))return [];
 if(r.recurrence==="once")return r.single_date>=from&&r.single_date<=to?[r.single_date]:[];
 if(r.recurrence==="monthly")return cadenceDates({kind:"monthly",anchorDate:r.start_date,monthDay:Number(r.start_date.slice(-2))},from,to);
 const days=service==="laiptine"?r.stair_days:r.yard_days;
 if(!days.length)return [];
 return cadenceDates({kind:r.recurrence,anchorDate:r.start_date,weekdays:days},from,to);
}
export function employeeScheduleView(rules,addresses,jobs,personId,from,today){
 const to=date(from,6),byAddr=new Map(addresses.filter(live).map(a=>[a.id,a])),byRule=new Map(rules.map(r=>[r.id,r]));
 const own=rules.filter(r=>r.person_id===personId&&current(r,today)&&byAddr.has(r.address_id));
 const linkedJobs=jobs.filter(j=>j.scheduleId&&byRule.has(j.scheduleId));
 const objectIds=new Set([...own.map(r=>r.address_id),...addresses.filter(a=>live(a)&&a.assignedPersonIds?.includes(personId)).map(a=>a.id),...linkedJobs.filter(j=>!j.archivedAt&&!j.deletedAt&&j.assignedPersonId===personId&&j.date>=today&&byAddr.has(j.addressId)).map(j=>j.addressId)]);
 const covered=new Set(jobs.filter(j=>j.scheduleId&&j.occurrenceDate&&j.scheduleService).map(j=>JSON.stringify([j.scheduleId,j.occurrenceDate,j.scheduleService])));
 const rows=[],seen=new Set();
 const push=x=>{const key=x.job?.id||JSON.stringify([x.rule?.id,x.date,x.service]);if(seen.has(key))return;seen.add(key);rows.push({...x,day:weekday(x.date)});};
 for(const j of linkedJobs){if(j.archivedAt||j.deletedAt||j.assignedPersonId!==personId||!byAddr.has(j.addressId)||j.date<from||j.date>to)continue;push({addressId:j.addressId,date:j.date,service:j.scheduleService||j.type,rule:byRule.get(j.scheduleId)||null,job:j});}
 for(const r of own)for(const service of services)for(const d of ruleDates(r,service,from,to)){
  const a=byAddr.get(r.address_id);
  if(d<today||a.serviceStartedAt&&d<a.serviceStartedAt||a.serviceEndedAt&&d>a.serviceEndedAt||covered.has(JSON.stringify([r.id,d,service])))continue;
  push({addressId:r.address_id,date:d,service,rule:r,job:null});
 }
 rows.sort((a,b)=>a.date.localeCompare(b.date)||byAddr.get(a.addressId).street.localeCompare(byAddr.get(b.addressId).street,"lt")||a.service.localeCompare(b.service));
 const scheduledObjects=new Set(own.map(r=>r.address_id));
 for(const j of linkedJobs)if(!j.archivedAt&&!j.deletedAt&&j.date>=today&&j.assignedPersonId===personId)scheduledObjects.add(j.addressId);
 const counts=Array.from({length:7},(_,i)=>rows.filter(r=>r.day===i+1).length);
 return {rows,counts,objectCount:objectIds.size,ruleCount:own.length,weeklyVisits:rows.length,workDays:counts.filter(Boolean).length,unplanned:[...objectIds].filter(id=>!scheduledObjects.has(id)),ownRules:own};
}
