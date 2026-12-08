/** Read-only calendar presentation. Dates and records are never changed. */
export const CALENDAR_TYPES=Object.freeze(["laiptine","teritorija","abu","patikrinimas"]);
export function calendarCounts(jobs,today){
 const active=jobs.filter(j=>!j.archivedAt&&!j.deletedAt);
 const counts={laiptine:0,teritorija:0,abu:0,patikrinimas:0};
 let done=0,overdue=0;
 for(const j of active){if(Object.hasOwn(counts,j.type))counts[j.type]++;if(j.status==="atlikta")done++;if(j.status==="laukia"&&j.date<today)overdue++;}
 return {total:active.length,done,pending:active.length-done,overdue,counts,days:new Set(active.map(j=>j.date)).size};
}
export function assignedStartTime(job){
 const time=typeof job.startTime==="string"?job.startTime.trim():"";
 return /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)?time:"";
}
