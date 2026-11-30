export function isDate(s){return typeof s==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s}

export function planOccurrences(rule,today,horizon=28){
 if(!isDate(today)||!Number.isInteger(horizon)||horizon<1||horizon>42)throw Error("INVALID_HORIZON");
 if(!rule||typeof rule!=="object"||typeof rule.active!=="boolean"||!["once","weekly"].includes(rule.recurrence)||!isDate(rule.start_date)||!Array.isArray(rule.service_types)||!rule.service_types.length||rule.service_types.some(t=>!["laiptine","teritorija"].includes(t))||new Set(rule.service_types).size!==rule.service_types.length)throw Error("INVALID_RULE");
 const days=[rule.stair_days,rule.yard_days];
 if(days.some(d=>!Array.isArray(d)||d.some(n=>!Number.isInteger(n)||n<1||n>7)||new Set(d).size!==d.length))throw Error("INVALID_DAYS");
 if(rule.recurrence==="once"&&!isDate(rule.single_date))throw Error("INVALID_SINGLE_DATE");
 if(rule.recurrence==="weekly"&&rule.service_types.some(t=>!(t==="laiptine"?rule.stair_days:rule.yard_days).length))throw Error("INVALID_DAYS");
 if(!rule.active)return [];
 const begin=Math.max(Date.parse(today),Date.parse(rule.start_date)),end=Date.parse(today)+horizon*86400000;
 const output=[];
 for(let ms=begin;ms<=end;ms+=86400000){
 const date=new Date(ms),day=date.toISOString().slice(0,10),weekday=date.getUTCDay()||7;
 for(const service of rule.service_types){
 if(rule.recurrence==="once"?day===rule.single_date:(service==="laiptine"?rule.stair_days:rule.yard_days).includes(weekday))output.push({date:day,service});
 }
 }
 return output;
}
