import {ruleDates,weekStart} from "./employee-schedule-view.mjs";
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

export const MAX_CONVERSION_RULES=27;
const sorted=v=>[...(v??[])].sort();
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
// Only absorb a complete once-only rule when every service is covered and its non-cadence terms match.
export function classifyScheduleConversion(original,replacement,others,cutoff,address){
 const merge=[],blocked=[];
 if(!original||!replacement||!Array.isArray(others))return {merge,blocked};
 for(const r of others){
  if(r.id===original.id||!schedulesOverlap({...replacement,active:true},r,cutoff))continue;
  const date=r.single_date;
  const eligible=replacement.recurrence!=="once"&&r.recurrence==="once"&&r.person_id===replacement.person_id&&date>=cutoff&&
    r.service_types.every(s=>replacement.service_types.includes(s)&&ruleDates(replacement,s,date,date).length>0)&&
    (!address?.serviceStartedAt||date>=address.serviceStartedAt)&&(!address?.serviceEndedAt||date<=address.serviceEndedAt)&&
    same(r.start_time??null,replacement.start_time??null)&&r.travel_mode===replacement.travel_mode&&r.company_pass===replacement.company_pass&&
    same(r.pass_valid_until??null,replacement.pass_valid_until??null)&&String(r.notes??"").trim()===String(replacement.notes??"").trim()&&
    (r.stair_entrance_numbers==null)===(replacement.stair_entrance_numbers==null)&&same(sorted(r.stair_entrance_numbers),sorted(replacement.stair_entrance_numbers));
  (eligible?merge:blocked).push(r);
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
