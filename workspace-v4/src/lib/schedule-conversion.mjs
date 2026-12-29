import {parseCustomScheduleNotes} from "./smart-job-options.mjs";
import {ruleDates,weekStart} from "./employee-schedule-view.mjs";
export function schedulesOverlap(a,b,today){
 if(!a.active||!b.active||a.address_id!==b.address_id)return false;
 const common=a.service_types.filter(s=>b.service_types.includes(s));
 for(const service of common){
  if(service==="kita"&&parseCustomScheduleNotes(a.notes).name.toLocaleLowerCase("lt")!==parseCustomScheduleNotes(b.notes).name.toLocaleLowerCase("lt"))continue;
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

export const MAX_CONVERSION_RULES=27;
const sorted=v=>[...(v??[])].sort();
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
// A duplicate visit is the same worker, address, overlapping service/date and identical time setting. An explicitly timed visit and an untimed visit are distinct plans; never suppress one as the other's duplicate.
export function sameVisitOverlap(a,b,today){
 if(!a.active||!b.active||a.address_id!==b.address_id||a.person_id!==b.person_id||(a.start_time??null)!==(b.start_time??null))return false;
 return a.service_types.some(service=>{
  if(!b.service_types.includes(service))return false;
  if(service==="kita"&&parseCustomScheduleNotes(a.notes).name.toLocaleLowerCase("lt")!==parseCustomScheduleNotes(b.notes).name.toLocaleLowerCase("lt"))return false;
  if(service==="laiptine"&&a.stair_entrance_numbers?.length&&b.stair_entrance_numbers?.length&&!a.stair_entrance_numbers.some(n=>b.stair_entrance_numbers.includes(n)))return false;
  const aa={...a,service_types:[service]},bb={...b,service_types:[service]};
  if(a.recurrence==="monthly"||b.recurrence==="monthly"){
   if(a.recurrence==="once"||b.recurrence==="once")return schedulesOverlap(aa,bb,today);
   const from=[today,a.start_date,b.start_date].sort().at(-1),d=new Date(from+"T00:00:00Z");d.setUTCDate(d.getUTCDate()+400);const to=d.toISOString().slice(0,10);
   const mid=new Date(from+"T00:00:00Z");mid.setUTCDate(mid.getUTCDate()+365);const split=mid.toISOString().slice(0,10);mid.setUTCDate(mid.getUTCDate()+1);const next=mid.toISOString().slice(0,10);
   return [[from,split],[next,to]].some(([lo,hi])=>{const dates=new Set(ruleDates(aa,service,lo,hi));return ruleDates(bb,service,lo,hi).some(x=>dates.has(x));});
  }
  return schedulesOverlap(aa,bb,today);
 });
}
const sameTerms=(a,b)=>a.address_id===b.address_id&&a.person_id===b.person_id&&same(a.start_time??null,b.start_time??null)&&a.travel_mode===b.travel_mode&&a.company_pass===b.company_pass&&same(a.pass_valid_until??null,b.pass_valid_until??null)&&String(a.notes??"").trim()===String(b.notes??"").trim()&&(a.stair_entrance_numbers==null)===(b.stair_entrance_numbers==null)&&same(sorted(a.stair_entrance_numbers),sorted(b.stair_entrance_numbers));
const containsWeekly=(replacement,r,cutoff)=>replacement.recurrence==="weekly"&&r.recurrence==="weekly"&&replacement.start_date<=([r.start_date,cutoff].sort().at(-1))&&r.service_types.every(service=>replacement.service_types.includes(service)&&(service==="laiptine"?r.stair_days:r.yard_days).every(d=>(service==="laiptine"?replacement.stair_days:replacement.yard_days).includes(d)));
// Read-only proposal. Never delete or combine incompatible jobs; server validates all evidence and revisions.
export function weeklyDuplicateProposal(rules,selectedId,today){
 const active=rules.filter(r=>r.active&&r.recurrence==="weekly"),base=active.find(r=>r.id===selectedId);if(!base)return null;
 const compatible=active.filter(r=>sameTerms(base,r)&&r.start_date===base.start_date),group=[base];
 for(let i=0;i<group.length;i++)for(const r of compatible)if(!group.some(x=>x.id===r.id)&&sameVisitOverlap(group[i],r,today))group.push(r);
 if(group.length<2||group.length>MAX_CONVERSION_RULES+1)return null;
 const rule=[...group].sort((a,b)=>a.created_at.localeCompare(b.created_at)||a.id.localeCompare(b.id))[0],{id,active:ignored,created_at,updated_at,...draft}=rule;
 const union=key=>[...new Set(group.flatMap(r=>r[key]))].sort((a,b)=>a-b);
 return {rule,draft:{...draft,service_types:["laiptine","teritorija","kita"].filter(t=>group.some(r=>r.service_types.includes(t))),stair_days:union("stair_days"),yard_days:union("yard_days")},ids:group.map(r=>r.id)};
}
// Absorb a complete once-only rule or fully covered compatible weekly duplicate, never a partial/incompatible rule.
export function classifyScheduleConversion(original,replacement,others,cutoff,address){
 const merge=[],blocked=[];
 if(!original||!replacement||!Array.isArray(others))return {merge,blocked};
 for(const r of others){
  if(r.id===original.id||!schedulesOverlap({...replacement,active:true},r,cutoff))continue;
  const date=r.single_date;
  const eligibleOnce=replacement.recurrence!=="once"&&r.recurrence==="once"&&r.person_id===replacement.person_id&&date>=cutoff&&
    r.service_types.every(s=>replacement.service_types.includes(s)&&ruleDates(replacement,s,date,date).length>0)&&
    (!address?.serviceStartedAt||date>=address.serviceStartedAt)&&(!address?.serviceEndedAt||date<=address.serviceEndedAt)&&
    same(r.start_time??null,replacement.start_time??null)&&r.travel_mode===replacement.travel_mode&&r.company_pass===replacement.company_pass&&
    same(r.pass_valid_until??null,replacement.pass_valid_until??null)&&String(r.notes??"").trim()===String(replacement.notes??"").trim()&&
    (r.stair_entrance_numbers==null)===(replacement.stair_entrance_numbers==null)&&same(sorted(r.stair_entrance_numbers),sorted(replacement.stair_entrance_numbers));
  const eligibleWeekly=containsWeekly(replacement,r,cutoff)&&sameTerms(replacement,r)&&sameVisitOverlap({...replacement,active:true},r,cutoff);
  (eligibleOnce||eligibleWeekly?merge:blocked).push(r);
 }
 const order=(a,b)=>a.id.localeCompare(b.id);merge.sort(order);blocked.sort(order);
 if(merge.length>MAX_CONVERSION_RULES)return {merge:[],blocked:[...blocked,...merge]};
 return {merge,blocked};
}
export function conversionRefs(rules){return rules.map(r=>({id:r.id,revision:r.updated_at})).sort((a,b)=>a.id.localeCompare(b.id));}
export const conversionConfirmed=(refs,rules)=>JSON.stringify([...(refs??[])].sort((a,b)=>a.id.localeCompare(b.id)).map(r=>({id:r.id,revision:r.revision})))===JSON.stringify(conversionRefs(rules));

// Match the existing server business-day convention even when a device is abroad.
export function scheduleConversionToday(now=new Date()){
 const parts=Object.fromEntries(new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Vilnius",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(now).map(p=>[p.type,p.value]));
 return parts.year+"-"+parts.month+"-"+parts.day;
}

export function duplicateFreeOccurrences(rule,occurrences,rules,existing){
 const compare=(a,b)=>String(a.created_at??"").localeCompare(String(b.created_at??""))||a.id.localeCompare(b.id);
 const seen=new Set(existing.map(o=>JSON.stringify([o.schedule_id,o.work_date,o.service])));
 return occurrences.filter(o=>{
  const visit={...rule,recurrence:"once",single_date:o.work_date,start_date:o.work_date,service_types:[o.service]};
  const rivals=rules.filter(r=>r.id!==rule.id&&sameVisitOverlap(visit,r,o.work_date));
  return !rivals.some(r=>compare(r,rule)<0||seen.has(JSON.stringify([r.id,o.work_date,o.service])));
 });
}
