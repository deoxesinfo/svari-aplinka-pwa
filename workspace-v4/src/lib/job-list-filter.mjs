import {dayOutcome,workDay,isCancelledJob} from "./job-day-outcomes.mjs";
import {ADMIN_TASK_ID,isAdminResponsible} from "./task-instructions.mjs";
export const OWN_PERSON_UNAVAILABLE="__own_person_unavailable__";
export const defaultJobPerson=session=>session?.role==="admin"?ADMIN_TASK_ID:session?.personId||OWN_PERSON_UNAVAILABLE;
// Use explicit IDs and the existing role marker; a legacy name is only a fallback.
export function matchesJobPerson(job,personId,personName){
 if(personId===OWN_PERSON_UNAVAILABLE)return false;
 return !personId|| (personId===ADMIN_TASK_ID?isAdminResponsible(job):job.assignedPersonId===personId||job.managerId===personId||(!job.assignedPersonId&&!job.managerId&&Boolean(job.worker&&personName===job.worker)));
}
// The caller's search, person and type scope applies to every status bucket.
// Keep archived cancellations and historic misses in the outcome list, never deleted records.
/** @template { {archivedAt?:string|null,deletedAt?:string|null,status:string} } T
 * @param {T[]} matching
 * @param {string} today
 * @param {(job:T)=>boolean} missedMatches
 * @param {(job:T)=>boolean} finishedInRange
 */
export function jobListBuckets(matching,today,missedMatches,finishedInRange){
 const all=matching.filter(j=>!j.archivedAt&&!j.deletedAt);
 return {
  today:all.filter(j=>["pending","overdue"].includes(dayOutcome(j,today,today))),
  done:all.filter(j=>j.status==="atlikta"&&finishedInRange(j)),
  missed:matching.filter(j=>!j.deletedAt&&missedMatches(j)),
  cancelled:matching.filter(j=>!j.deletedAt&&isCancelledJob(j)),
  all,
  archive:matching.filter(j=>j.archivedAt&&!j.deletedAt),
  removed:matching.filter(j=>Boolean(j.deletedAt))
 };
}

export function completedWorkDay(value){
 if(!value)return null;
 const date=new Date(value);
 return Number.isNaN(date.getTime())?null:workDay(date);
}
