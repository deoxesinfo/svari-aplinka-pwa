import {captureCompletion} from "./tabelis-snapshot.mjs";
// Same occurrence ID; the scheduled date is never moved by an outcome.
export function workDay(value=new Date()){
 const parts=Object.fromEntries(new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Vilnius",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date(value)).map(p=>[p.type,p.value]));
 return parts.year+"-"+parts.month+"-"+parts.day;
}
export function nextWorkDay(day){const d=new Date(day+"T00:00:00Z");d.setUTCDate(d.getUTCDate()+1);return d.toISOString().slice(0,10);}
export function cancellationEvent(job){return job.archivedAt&&!job.deletedAt?(job.history??[]).findLast(h=>h.workAction==="cancelled"&&h.at===job.archivedAt)??null:null;}
export function isCancelledJob(job){return !!cancellationEvent(job);}
export function dayOutcome(job,day,today){
 if(job.deletedAt||job.archivedAt&&!isCancelledJob(job))return null;
 const missed=activeMisses(job);
 const cancelled=cancellationEvent(job);
 if(cancelled)return (cancelled.workDay??workDay(cancelled.at))===day?"cancelled":missed.some(h=>h.workDay===day)?"missed":null;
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
export function outcomeCounts(jobs,day,today){const counts={pending:0,done:0,missed:0,overdue:0,cancelled:0};for(const job of jobs){const outcome=dayOutcome(job,day,today);if(outcome)counts[outcome]++;}return counts;}

export function activeMisses(job){
 const history=job.history??[],undone=new Set(history.filter(h=>h.workAction==="undoMissed").map(h=>h.undoOf));
 return history.filter(h=>h.workAction==="missed"&&typeof h.workDay==="string"&&!undone.has(h.at));
}
export function canActOnDay(job,day,today){
 if(job.status!=="laukia"||job.archivedAt||job.deletedAt)return false;
 const outcome=dayOutcome(job,day,today);
 return day===today&&["pending","overdue"].includes(outcome)||day===nextWorkDay(today)&&outcome==="overdue";
}
// Completion may be recorded for any displayed pending occurrence by a management-authorized caller.
export function canCompleteOnDay(job,day,today){
 return job.status==="laukia"&&!job.archivedAt&&!job.deletedAt&&typeof day==="string"&&["pending","overdue"].includes(dayOutcome(job,day,today));
}
// Cancellation retains the same occurrence and is independent of completion/missed actions.
export function canCancelOnDay(job,day,today){return !job.archivedAt&&!job.deletedAt&&job.status==="laukia"&&(canActOnDay(job,day,today)||typeof day==="string"&&day>=today&&dayOutcome(job,day,today)==="pending");}
export function undoTarget(job,day,today){
 if(job.archivedAt||job.deletedAt)return null;
 const outcome=dayOutcome(job,day,today),last=(job.history??[]).filter(h=>h.workAction&&!["tabelisVerified","tabelisLinked"].includes(h.workAction)).at(-1);
 if(outcome==="done"&&job.status==="atlikta"&&job.inspection!=="patikrinta"&&job.inspection!=="taisyti")return {kind:"done"};
 if(outcome==="missed"&&job.status==="laukia"&&last?.workAction==="missed"&&last.workDay===day&&activeMisses(job).some(h=>h.at===last.at))return {kind:"missed",at:last.at};
 return null;
}
// UI-only prediction. The server independently validates and returns the canonical record.
export function predictJobOutcome(job,command,now){
 const today=workDay(now),history=job.history??[],at=new Date(Math.max(Date.parse(now),Date.parse(job.updatedAt)+1)).toISOString();
 const entry=(workAction,workDay,extra={})=>[...history,{at,text:"Saugoma…",workAction,workDay,...extra}];
 if(command.action==="archive"&&!job.archivedAt&&!job.deletedAt)return {...job,archivedAt:at,history:entry("archived",today)};
 if(command.action==="missed"&&canActOnDay(job,command.day,today))return {...job,history:entry("missed",command.day)};
 if(command.action==="status"&&command.status==="atlikta"&&job.status==="laukia"&&!job.archivedAt&&!job.deletedAt)return {...job,status:"atlikta",completedAt:command.completionDay&&command.completionDay!==today?command.completionDay+"T12:00:00.000Z":at,tabelisCompletion:job.tabelisPlan?captureCompletion(job,null,at,command.completedEntranceNumbers,command.territoryCompleted):undefined,history:entry("completed",command.completionDay??today)};
 if(command.action==="cancelOverdue"&&canCancelOnDay(job,command.day??today,today))return {...job,archivedAt:at,history:entry("cancelled",dayOutcome(job,command.day??today,today)==="pending"?command.day??today:today)};
 if(command.action==="undoOutcome"){
  const target=undoTarget(job,command.day,today);
  if(target?.kind==="done")return {...job,status:"laukia",completedAt:undefined,inspection:null,history:entry("reopened",today)};
  if(target?.kind==="missed")return {...job,history:entry("undoMissed",command.day,{undoOf:target.at})};
 }
 throw Error("JOB_OUTCOME_INVALID");
}

// Confirm the exact outcome returned by the existing audited server mutation before publishing it.
export function confirmJobOutcome(before,command,item){
 if(!before||!item||item.id!==before.id||item.addressId!==before.addressId||item.date!==before.date||before.updatedAt!==command.expectedUpdatedAt||!Number.isFinite(Date.parse(item.updatedAt))||Date.parse(item.updatedAt)<=Date.parse(before.updatedAt))return false;
 const h=item.history?.at(-1);
 if(command.action==="archive")return item.archivedAt===item.updatedAt&&item.status===before.status;
 if(!h||h.at!==item.updatedAt)return false;
 switch(command.action){
  case "status":return command.status==="atlikta"&&item.status==="atlikta"&&!item.archivedAt&&!item.deletedAt&&h.workAction==="completed"&&Number.isFinite(Date.parse(item.completedAt))&&workDay(item.completedAt)===(command.completionDay??workDay(item.updatedAt));
  case "missed":return item.status==="laukia"&&!item.archivedAt&&!item.deletedAt&&h.workAction==="missed"&&h.workDay===command.day;
  case "cancelOverdue":return item.status==="laukia"&&item.archivedAt===item.updatedAt&&!item.deletedAt&&h.workAction==="cancelled"&&cancellationEvent(item)===h;
  case "undoOutcome":{const target=undoTarget(before,command.day,workDay(item.updatedAt));return item.status==="laukia"&&!item.archivedAt&&!item.deletedAt&&(target?.kind==="done"?h.workAction==="reopened"&&!item.completedAt:target?.kind==="missed"&&h.workAction==="undoMissed"&&h.undoOf===target.at);}
  default:return false;
 }
}
