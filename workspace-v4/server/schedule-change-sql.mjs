import {applicationScheduleActorSQL} from "./application-write-contract.mjs";
import {captureTabelis} from "../src/lib/tabelis-snapshot.mjs";
import {workDay} from "../src/lib/job-day-outcomes.mjs";
import {scheduleBatch,confirmScheduleBatch} from "./schedule-write-sql.mjs";
// All identifiers are fixed SQL; all caller data is bound. Never delete jobs, photos, schedules or occurrence tombstones.
export const evidenceSQL=j=>"EXISTS(SELECT 1 FROM sa_photo_metadata m WHERE m.organization_id="+j+".organization_id AND m.job_id="+j+".id) OR EXISTS(SELECT 1 FROM sa_photo_upload_intents m WHERE m.organization_id="+j+".organization_id AND m.job_id="+j+".id) OR EXISTS(SELECT 1 FROM sa_v4_media_uploads m WHERE m.organization_id="+j+".organization_id AND m.job_id="+j+".id)";
// Keep the old rule's tombstones out of a type-repair mutation and use the exact
// same predicate for the transactional snapshot guard. Never ignore other rules.
const ignoreRepairTombstones=" AND NOT(o.schedule_id=? AND EXISTS(SELECT 1 FROM sa_jobs old_job WHERE old_job.organization_id=o.organization_id AND old_job.id=o.job_id AND (old_job.archived_at IS NOT NULL OR old_job.deleted_at IS NOT NULL)))";
export function occurrenceRead(org,ruleId,cutoff,c,mergeIds=[],repairArchivedRule=false){
 return {sql:"SELECT o.schedule_id,j.id,j.address_id,j.status,j.scheduled_date,j.updated_at,j.archived_at,j.deleted_at,j.data_json,o.work_date,o.service,a.person_id,a.manager_user_id,CASE WHEN "+evidenceSQL("j")+" THEN 1 ELSE 0 END AS has_evidence FROM sa_schedule_occurrences o JOIN sa_jobs j ON j.organization_id=o.organization_id AND j.id=o.job_id LEFT JOIN sa_job_account_assignments a ON a.organization_id=j.organization_id AND a.job_id=j.id WHERE o.organization_id=? AND o.schedule_id IN(SELECT value FROM json_each(?)) AND o.work_date>=?"+(c.scope==="date"?" AND o.work_date=? AND o.service=?":"")+(repairArchivedRule?ignoreRepairTombstones:"")+" ORDER BY o.work_date,o.service LIMIT 57",args:[org,JSON.stringify([ruleId,...mergeIds]),cutoff,...(c.scope==="date"?[c.date,c.service]:[]),...(repairArchivedRule?[ruleId]:[])]};
}
export function ruleSnapshotGuard(org,addressId,rules){
 const packed=JSON.stringify(rules.map(r=>({id:r.id,revision:r.updated_at})));
 return {sql:"(SELECT count(*) FROM sa_schedule_rules WHERE organization_id=? AND address_id=? AND active=1)=json_array_length(?) AND NOT EXISTS(SELECT 1 FROM json_each(?) x WHERE NOT EXISTS(SELECT 1 FROM sa_schedule_rules r WHERE r.organization_id=? AND r.address_id=? AND r.active=1 AND r.id=json_extract(x.value,'$.id') AND r.updated_at=json_extract(x.value,'$.revision')))",args:[org,addressId,packed,packed,org,addressId]};
}
export function guardNewSchedule(batch,org,addressId,rules,occurrences,excludeIds=[]){
 const g=ruleSnapshotGuard(org,addressId,rules),payload=JSON.stringify(occurrences.map(o=>({date:o.work_date,service:o.service})));
 const collision="NOT EXISTS(SELECT 1 FROM json_each(?) x JOIN sa_jobs j ON j.organization_id=? AND j.address_id=? AND j.scheduled_date=json_extract(x.value,'$.date') AND j.archived_at IS NULL AND j.deleted_at IS NULL AND (json_extract(j.data_json,'$.type')=json_extract(x.value,'$.service') OR json_extract(j.data_json,'$.type')='abu') WHERE j.id NOT IN(SELECT value FROM json_each(?)))";
 const first=batch[0];first.sql+=" AND "+g.sql+" AND "+collision;first.args.push(...g.args,payload,org,addressId,JSON.stringify(excludeIds));return batch;
}
const q=(kind,sql,args)=>({kind,sql,args});
const accountSQL="(SELECT pa.user_id FROM sa_person_accounts pa JOIN sa_memberships m ON m.organization_id=pa.organization_id AND m.user_id=pa.user_id JOIN sa_account_directory d ON d.organization_id=m.organization_id AND d.user_id=m.user_id JOIN sa_users u ON u.id=m.user_id WHERE pa.organization_id=? AND pa.person_id=? AND m.role='worker' AND m.active=1 AND d.suspended_at IS NULL AND d.deleted_at IS NULL AND (d.activation_required=0 OR d.activation_completed_at IS NOT NULL) AND u.suspended_at IS NULL AND u.deleted_at IS NULL LIMIT 1)";
const workerGuard="EXISTS(SELECT 1 FROM sa_people WHERE organization_id=? AND id=? AND updated_at=? AND deleted_at IS NULL AND status='aktyvus' AND json_extract(data_json,'$.role')='darbuotojas')";
export function scheduleChangeBatch(plan,ctx,accessSQL){
 const {org,actor,sessionHash,auditId,replacementAuditId,retainedAuditId}=ctx,{c,rule,address,source,target,others,rows,cutoff,now,replacement,occurrences,assignmentId,mergedRules=[],retained,retainedOccurrences,retainedAssignmentId}=plan;
 const replacedIds=[rule.id,...mergedRules.map(r=>r.id)],replacedJSON=JSON.stringify(replacedIds);
 const aa=[auditId,org,actor,rule.id],audit="EXISTS(SELECT 1 FROM sa_activity_log l WHERE l.id=? AND l.organization_id=? AND l.actor_id=? AND l.subject_type='schedule' AND l.subject_id=?)";
 const revisions=JSON.stringify(rows.map(j=>({id:j.id,revision:j.updated_at,date:j.work_date,service:j.service,person:j.person_id,schedule:j.schedule_id??rule.id}))),ids=JSON.stringify(rows.map(j=>j.id));
 const occurrenceWhere="o.organization_id=? AND o.schedule_id IN(SELECT value FROM json_each(?)) AND o.work_date>=?"+(c.scope==="date"?" AND o.work_date=? AND o.service=?":"")+(plan.repairArchivedRule?ignoreRepairTombstones:"");
 const oa=[org,replacedJSON,cutoff,...(c.scope==="date"?[c.date,c.service]:[]),...(plan.repairArchivedRule?[rule.id]:[])];
 const gs=ruleSnapshotGuard(org,address.id,others);
 const guard=[applicationScheduleActorSQL(accessSQL),"EXISTS(SELECT 1 FROM sa_schedule_rules WHERE organization_id=? AND id=? AND updated_at=? AND address_id=? AND person_id=? AND active=?)","EXISTS(SELECT 1 FROM sa_addresses WHERE organization_id=? AND id=? AND updated_at=? AND archived_at IS NULL AND deleted_at IS NULL AND status NOT IN('sustabdytas','nebeaptarnaujamas'))",workerGuard,gs.sql,
 "(SELECT count(*) FROM sa_schedule_occurrences o WHERE "+occurrenceWhere+")=json_array_length(?)",
 "NOT EXISTS(SELECT 1 FROM json_each(?) x WHERE NOT EXISTS(SELECT 1 FROM sa_schedule_occurrences o JOIN sa_jobs j ON j.organization_id=o.organization_id AND j.id=o.job_id JOIN sa_job_account_assignments a ON a.organization_id=j.organization_id AND a.job_id=j.id WHERE "+occurrenceWhere+" AND o.schedule_id=json_extract(x.value,'$.schedule') AND j.id=json_extract(x.value,'$.id') AND j.updated_at=json_extract(x.value,'$.revision') AND o.work_date=json_extract(x.value,'$.date') AND o.service=json_extract(x.value,'$.service') AND a.person_id=json_extract(x.value,'$.person')"+(c.scope==="rule"?" AND a.manager_user_id IS NULL":"")+" AND j.status='laukia' AND j.archived_at IS NULL AND j.deleted_at IS NULL AND j.address_id=? AND j.scheduled_date=o.work_date AND NOT("+evidenceSQL("j")+")))"];
 const args=[sessionHash,actor,org,org,rule.id,rule.updated_at,address.id,rule.person_id,rule.active?1:0,org,address.id,address.updatedAt,org,source.id,source.updatedAt,...gs.args,...oa,revisions,revisions,...oa,address.id];
 if(target){guard.push(workerGuard);args.push(org,target.id,target.updatedAt);}
 if(c.scope==="date"&&c.operation==="transfer"){
  guard.push("NOT EXISTS(SELECT 1 FROM sa_jobs j JOIN sa_job_account_assignments a ON a.organization_id=j.organization_id AND a.job_id=j.id WHERE j.organization_id=? AND j.address_id=? AND j.scheduled_date=? AND j.id<>? AND j.archived_at IS NULL AND j.deleted_at IS NULL AND a.person_id=? AND (json_extract(j.data_json,'$.type')=? OR json_extract(j.data_json,'$.type')='abu'))");args.push(org,address.id,c.date,c.jobId,target.id,c.service);
 }
 const history=c.scope==="date"&&c.operation==="transfer"?"Darbuotojas pakeistas grafiko kortelėje":"Būsimas darbas archyvuotas pakeitus priskyrimą";
 const detail=JSON.stringify({scope:c.scope,operation:c.operation,date:c.date||null,service:c.service||null,previousPerson:rule.person_id,newPerson:target?.id||null,previousRevision:rule.updated_at,replacementId:replacement?.id||null,affectedJobs:rows.map(j=>j.id),mergedRules:mergedRules.map(r=>({id:r.id,revision:r.updated_at,date:r.single_date}))});
 const batch=[q("changeAudit","INSERT INTO sa_activity_log(id,organization_id,actor_id,subject_type,subject_id,action,details_json) SELECT ?,?,?,'schedule',?,?,? WHERE "+guard.join(" AND "),[...aa,"schedule."+c.operation,detail,...args])];
 if(c.scope==="date"&&c.operation==="transfer"){
  const before=JSON.parse(rows[0].data_json),fact=before.tabelisPlan??captureTabelis({type:c.service,addressId:address.id,assignedPersonId:rows[0].person_id,worker:before.worker||source.name,entranceNumbers:before.entranceNumbers},address,now);
  const event={at:now,text:history,workAction:"transfer",workDay:workDay(now),fromPersonId:rows[0].person_id,fromPersonName:before.worker||source.name,personId:target.id,personName:target.name,actorId:actor,originalDate:c.date};
  batch.push(q("transferJob","UPDATE sa_jobs SET data_json=json_insert(json_set(data_json,'$.worker',?,'$.tabelisPlan',json(?)),'$.history[#]',json(?)),updated_at=? WHERE organization_id=? AND id=? AND "+audit,[target.name,JSON.stringify(fact),JSON.stringify(event),now,org,c.jobId,...aa]));
  batch.push(q("transferAccount","UPDATE sa_job_account_assignments SET person_id=?,user_id="+accountSQL+" WHERE organization_id=? AND job_id=? AND "+audit,[target.id,org,target.id,org,c.jobId,...aa]));
  batch.push(q("transferAssignment","INSERT INTO sa_address_assignments(id,organization_id,address_id,person_id) SELECT ?,?,?,? WHERE "+audit+" ON CONFLICT(organization_id,address_id,person_id) DO NOTHING",[assignmentId,org,address.id,target.id,...aa]));
 }else{
  batch.push(q("archiveJobs","UPDATE sa_jobs SET archived_at=?,updated_at=?,data_json=json_insert(data_json,'$.history[#]',json_object('at',?,'text',?,'auditAction','archived','actorId',?,'personId',(SELECT person_id FROM sa_job_account_assignments a WHERE a.organization_id=sa_jobs.organization_id AND a.job_id=sa_jobs.id),'personName',json_extract(data_json,'$.worker'),'quantity',json_extract(data_json,'$.tabelisPlan.stairs'))) WHERE organization_id=? AND id IN(SELECT value FROM json_each(?)) AND "+audit,[now,now,now,history,actor,org,ids,...aa]));
  if(c.scope==="rule"){
   batch.push(q("deactivate","UPDATE sa_schedule_rules SET active=0,updated_at=? WHERE organization_id=? AND id IN(SELECT value FROM json_each(?)) AND active=1 AND "+audit,[now,org,replacedJSON,...aa]));
   if(replacement){
    const p=replacement.person_id===source.id?source:target;
    const next=scheduleBatch({rule:replacement,creating:true,occurrences,now,addressAssignmentId:assignmentId},{org,actor,sessionHash,auditId:replacementAuditId,state:{addresses:[address],people:[p]}},accessSQL);
    guardNewSchedule(next,org,address.id,others.filter(r=>!replacedIds.includes(r.id)),occurrences);
    next[0].sql+=" AND "+audit;next[0].args.push(...aa);
    batch.push(...next.map(s=>({...s,kind:"new:"+s.kind})));
    // A denied secondary audit must roll back prior archival, not commit half a change.
    batch.push(q("atomicCheck","SELECT CASE WHEN "+audit+" AND NOT EXISTS(SELECT 1 FROM sa_activity_log WHERE id=? AND organization_id=? AND subject_id=?) THEN json('invalid schedule change') ELSE 1 END AS ok",[...aa,replacementAuditId,org,replacement.id]));
   }
   if(retained){
    const keep=scheduleBatch({rule:retained,creating:true,occurrences:retainedOccurrences,now,addressAssignmentId:retainedAssignmentId},{org,actor,sessionHash,auditId:retainedAuditId,state:{addresses:[address],people:[source]}},accessSQL);
    guardNewSchedule(keep,org,address.id,[...others.filter(r=>!replacedIds.includes(r.id)),replacement],retainedOccurrences);
    keep[0].sql+=" AND "+audit;keep[0].args.push(...aa);
    batch.push(...keep.map(s=>({...s,kind:"keep:"+s.kind})));
    batch.push(q("atomicCheckRetained","SELECT CASE WHEN "+audit+" AND NOT EXISTS(SELECT 1 FROM sa_activity_log WHERE id=? AND organization_id=? AND subject_id=?) THEN json('invalid schedule split') ELSE 1 END AS ok",[...aa,retainedAuditId,org,retained.id]));
   }
   if(!replacement||replacement.person_id!==rule.person_id)batch.push(q("releaseAssignment","DELETE FROM sa_address_assignments WHERE organization_id=? AND address_id=? AND person_id=? AND NOT EXISTS(SELECT 1 FROM sa_schedule_rules r WHERE r.organization_id=? AND r.address_id=? AND r.person_id=? AND r.active=1 AND (r.recurrence<>'once' OR r.single_date>=?)) AND NOT EXISTS(SELECT 1 FROM sa_jobs j JOIN sa_job_account_assignments a ON a.organization_id=j.organization_id AND a.job_id=j.id WHERE j.organization_id=? AND j.address_id=? AND a.person_id=? AND j.status='laukia' AND j.archived_at IS NULL AND j.deleted_at IS NULL AND j.scheduled_date>=?) AND "+audit,[org,address.id,rule.person_id,org,address.id,rule.person_id,cutoff,org,address.id,rule.person_id,cutoff,...aa]));
  }
 }
 if(mergedRules.length){
  batch.push(q("atomicCheckMerge","SELECT CASE WHEN "+audit+" AND ((SELECT count(*) FROM sa_schedule_rules WHERE organization_id=? AND id IN(SELECT value FROM json_each(?)) AND active=0 AND updated_at=?)<>json_array_length(?) OR EXISTS(SELECT 1 FROM sa_jobs WHERE organization_id=? AND id IN(SELECT value FROM json_each(?)) AND archived_at IS NULL)) THEN json('invalid schedule merge') ELSE 1 END AS ok",[...aa,org,replacedJSON,now,replacedJSON,org,ids]));
 }
 batch.push(q("oldReadback","SELECT * FROM sa_schedule_rules WHERE organization_id=? AND id=? AND "+audit,[org,rule.id,...aa]));
 if(batch.some(s=>s.args.some(v=>v===undefined)||(s.sql.match(/\?/g)||[]).length!==s.args.length||s.args.length>100)||JSON.stringify(batch).length>1000000)throw Error("SCHEDULE_BATCH_INVALID");
 return batch;
}
export function confirmScheduleChange(plan,batch,out){
 if(!Array.isArray(out)||out.length!==batch.length||out.some(r=>r?.success!==true))throw Error("SCHEDULE_WRITE_UNCONFIRMED");
 const result=k=>out[batch.findIndex(s=>s.kind===k)],n=k=>result(k)?.meta?.changes;
 if(n("changeAudit")===0&&out.every((x,i)=>batch[i].kind.startsWith("atomicCheck")||batch[i].kind.endsWith("readback")||batch[i].kind==="oldReadback"?true:x.meta?.changes===0))return {conflict:true};
 if(n("changeAudit")!==1||result("oldReadback")?.results?.length!==1)throw Error("SCHEDULE_WRITE_UNCONFIRMED");
 const old=result("oldReadback").results[0];
 if(plan.c.scope==="rule"&&(n("deactivate")!==1+(plan.mergedRules?.length??0)||old.active!==0)||plan.c.scope==="date"&&old.updated_at!==plan.rule.updated_at)throw Error("SCHEDULE_WRITE_UNCONFIRMED");
 if(plan.c.scope==="date"&&plan.c.operation==="transfer"){if(n("transferJob")!==1||n("transferAccount")!==1||![0,1].includes(n("transferAssignment")))throw Error("SCHEDULE_WRITE_UNCONFIRMED");}
 else if(n("archiveJobs")!==plan.rows.length)throw Error("SCHEDULE_WRITE_UNCONFIRMED");
 let generated=0,replacement=null;
 if(plan.replacement){const indices=batch.map((s,i)=>s.kind.startsWith("new:")?i:-1).filter(i=>i>=0);const v=confirmScheduleBatch(indices.map(i=>({...batch[i],kind:batch[i].kind.slice(4)})),indices.map(i=>out[i]));if(v.conflict||v.generated!==plan.occurrences.length)throw Error("SCHEDULE_WRITE_UNCONFIRMED");generated=v.generated;replacement=v.row;}
 let retained=null;
 if(plan.retained){const indices=batch.map((s,i)=>s.kind.startsWith("keep:")?i:-1).filter(i=>i>=0);const v=confirmScheduleBatch(indices.map(i=>({...batch[i],kind:batch[i].kind.slice(5)})),indices.map(i=>out[i]));if(v.conflict||v.generated!==plan.retainedOccurrences.length)throw Error("SCHEDULE_WRITE_UNCONFIRMED");generated+=v.generated;retained=v.row;}
 return {conflict:false,row:old,replacement,generated,affected:plan.rows.length,...(retained?{retained}:{})};
}
