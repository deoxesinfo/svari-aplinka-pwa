// Same occurrence ID; the scheduled date is never moved by an outcome.
export function workDay(value=new Date()){
 const parts=Object.fromEntries(new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Vilnius",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date(value)).map(p=>[p.type,p.value]));
 return parts.year+"-"+parts.month+"-"+parts.day;
}
export function nextWorkDay(day){const d=new Date(day+"T00:00:00Z");d.setUTCDate(d.getUTCDate()+1);return d.toISOString().slice(0,10);}
export function isCancelledJob(job){return !!job.archivedAt&&!job.deletedAt&&(job.history??[]).some(h=>h.workAction==="cancelled"&&h.at===job.archivedAt);}
export function dayOutcome(job,day,today){
 if(job.deletedAt||job.archivedAt&&!isCancelledJob(job))return null;
 const history=job.history??[],missed=history.filter(h=>h.workAction==="missed"&&typeof h.workDay==="string");
 if(isCancelledJob(job))return missed.some(h=>h.workDay===day)?"missed":null;
 const lastMissed=missed.reduce((last,h)=>h.workDay>last?h.workDay:last,"");
 if(job.status==="atlikta"){
  const completed=job.completedAt?workDay(job.completedAt):job.date;
  if(day===completed)return "done";
  if(missed.some(h=>h.workDay===day))return "missed";
  return null;
 }
 if(missed.some(h=>h.workDay===day))return "missed";
 const effective=lastMissed?nextWorkDay(lastMissed):job.date;
 return day===effective||day===today&&effective<today?(job.date<day?"overdue":"pending"):null;
}
export function outcomeJobs(jobs,day,today){return jobs.filter(j=>dayOutcome(j,day,today)!==null);}
export function outcomeCounts(jobs,day,today){const counts={pending:0,done:0,missed:0,overdue:0};for(const job of jobs){const outcome=dayOutcome(job,day,today);if(outcome)counts[outcome]++;}return counts;}
