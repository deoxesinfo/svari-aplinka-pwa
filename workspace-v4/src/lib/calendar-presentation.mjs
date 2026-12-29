/** Read-only calendar presentation. Dates and records are never changed. */
export const CALENDAR_TYPES=Object.freeze(["laiptine","teritorija","abu","patikrinimas","kita"]);
export function calendarCounts(jobs,today){
 const active=jobs.filter(j=>!j.archivedAt&&!j.deletedAt);
 const counts={laiptine:0,teritorija:0,abu:0,patikrinimas:0,kita:0};
 let done=0,overdue=0;
 for(const j of active){if(Object.hasOwn(counts,j.type))counts[j.type]++;if(j.status==="atlikta")done++;if(j.status==="laukia"&&j.date<today)overdue++;}
 return {total:active.length,done,pending:active.length-done,overdue,counts,days:new Set(active.map(j=>j.date)).size};
}
export function assignedStartTime(job){
 const time=typeof job.startTime==="string"?job.startTime.trim():"";
 return /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)?time:"";
}

export function linkedWorkDay(value){if(typeof value!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(value))return "";const ms=Date.parse(value+"T12:00:00Z");return Number.isFinite(ms)&&new Date(ms).toISOString().slice(0,10)===value?value:"";}
