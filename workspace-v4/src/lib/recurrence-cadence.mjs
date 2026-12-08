// Pure calendar contract for future cadence integration. No database or scheduler writes.
// Date strings are calendar dates in the organization's local calendar, not UTC instants.
function parseDay(v){
 if(typeof v!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(v))throw Error("CADENCE_DATE_INVALID");
 const d=new Date(v+"T00:00:00Z");
 if(!Number.isFinite(d.getTime())||d.toISOString().slice(0,10)!==v)throw Error("CADENCE_DATE_INVALID");
 return d;
}
const ms=86400000;
function monday(d){return Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate())-((d.getUTCDay()+6)%7)*ms;}
export function normalizeCadence(value){
 if(!value||typeof value!=="object"||Array.isArray(value)||Object.keys(value).some(k=>!["kind","anchorDate","weekdays","monthDay"].includes(k)))throw Error("CADENCE_INVALID");
 const anchor=parseDay(value.anchorDate);
 if(value.kind==="monthly"){
  if(Object.hasOwn(value,"weekdays")||!Number.isInteger(value.monthDay)||value.monthDay<1||value.monthDay>31)throw Error("CADENCE_INVALID");
  return {kind:"monthly",anchorDate:anchor.toISOString().slice(0,10),monthDay:value.monthDay};
 }
 if(!["weekly","biweekly"].includes(value.kind)||Object.hasOwn(value,"monthDay")||!Array.isArray(value.weekdays)||!value.weekdays.length||value.weekdays.length>7||new Set(value.weekdays).size!==value.weekdays.length||value.weekdays.some(d=>!Number.isInteger(d)||d<1||d>7))throw Error("CADENCE_INVALID");
 return {kind:value.kind,anchorDate:value.anchorDate,weekdays:[...value.weekdays].sort((a,b)=>a-b)};
}
export function cadenceDates(value,from,to){
 const r=normalizeCadence(value),anchor=parseDay(r.anchorDate),start=parseDay(from),end=parseDay(to);
 if(end<start||end-start>365*ms)throw Error("CADENCE_RANGE_INVALID");
 const result=[];
 for(let t=Math.max(start.getTime(),anchor.getTime());t<=end.getTime();t+=ms){
  const d=new Date(t);
  if(r.kind==="monthly"){
   const last=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate();
   // Explicit policy: days 29–31 clamp to month end; never silently skip February.
   if(d.getUTCDate()!==Math.min(r.monthDay,last))continue;
  }else{
   if(!r.weekdays.includes((d.getUTCDay()+6)%7+1))continue;
   if(r.kind==="biweekly"&&((monday(d)-monday(anchor))/(7*ms))%2!==0)continue;
  }
  result.push(d.toISOString().slice(0,10));
 }
 return result;
}
