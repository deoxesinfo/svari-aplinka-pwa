import {applicationScheduleActorSQL} from "./application-write-contract.mjs";
import {evidenceSQL,ruleSnapshotGuard} from "./schedule-change-sql.mjs";
import {scheduleBatch,confirmScheduleBatch} from "./schedule-write-sql.mjs";
const q=(kind,sql,args)=>({kind,sql,args});
const workerGuard="EXISTS(SELECT 1 FROM sa_people WHERE organization_id=? AND id=? AND updated_at=? AND deleted_at IS NULL AND status='aktyvus' AND json_extract(data_json,'$.role')='darbuotojas')";
export function serviceOccurrenceRead(org,ids,service,cutoff){
 return {sql:"SELECT o.schedule_id,j.id,j.address_id,j.status,j.scheduled_date,j.updated_at,j.archived_at,j.deleted_at,j.data_json,o.work_date,o.service,a.person_id,a.manager_user_id,CASE WHEN "+evidenceSQL("j")+" THEN 1 ELSE 0 END AS has_evidence FROM sa_schedule_occurrences o JOIN sa_jobs j ON j.organization_id=o.organization_id AND j.id=o.job_id LEFT JOIN sa_job_account_assignments a ON a.organization_id=j.organization_id AND a.job_id=j.id WHERE o.organization_id=? AND o.schedule_id IN(SELECT value FROM json_each(?)) AND o.service=? AND o.work_date>=? ORDER BY o.work_date,j.id LIMIT 501",args:[org,JSON.stringify(ids),service,cutoff]};
}
// Same-worker/date/service/time collision only. Distinct confirmed staircase sets may coexist.
export function serviceCollisionGuard(p,org,x,excludeIds=[]){
 const candidates=JSON.stringify(x.occurrences.map(o=>({date:o.work_date,numbers:o.entranceNumbers??null})));
 return {sql:"NOT EXISTS(SELECT 1 FROM json_each(?) v JOIN sa_jobs j ON j.organization_id=? AND j.address_id=? AND j.scheduled_date=json_extract(v.value,'$.date') JOIN sa_job_account_assignments a ON a.organization_id=j.organization_id AND a.job_id=j.id WHERE a.person_id=? AND j.archived_at IS NULL AND j.deleted_at IS NULL AND j.id NOT IN(SELECT value FROM json_each(?)) AND (json_extract(j.data_json,'$.type')=? OR json_extract(j.data_json,'$.type')='abu') AND json_extract(j.data_json,'$.startTime') IS ? AND (?='teritorija' OR json_type(v.value,'$.numbers') IS NOT 'array' OR json_type(j.data_json,'$.entranceNumbers') IS NOT 'array' OR EXISTS(SELECT 1 FROM json_each(v.value,'$.numbers') n JOIN json_each(j.data_json,'$.entranceNumbers') k ON n.value=k.value)))",args:[candidates,org,p.address.id,x.rule.person_id,JSON.stringify(excludeIds),p.c.service,x.rule.start_time,p.c.service]};
}
export function serviceAssignmentBatch(p,{org,actor,sessionHash,auditId,entranceSchema},accessSQL){
 const {c,rule,address,source,target,others,selected,keep,rows,safe,protectedRows,replacement,cutoff,now}=p;
 const ids=JSON.stringify(selected.map(r=>r.id)),keepIds=JSON.stringify(keep.map(r=>r.id)),safeIds=JSON.stringify(safe.map(r=>r.id));
 const snapshot=JSON.stringify(rows.map(j=>({id:j.id,schedule:j.schedule_id,date:j.work_date,revision:j.updated_at,person:j.person_id,manager:j.manager_user_id,evidence:j.has_evidence})));
 const aa=[auditId,org,actor,rule.id],audit="EXISTS(SELECT 1 FROM sa_activity_log l WHERE l.id=? AND l.organization_id=? AND l.actor_id=? AND l.subject_type='schedule' AND l.subject_id=?)";
 const where="o.organization_id=? AND o.schedule_id IN(SELECT value FROM json_each(?)) AND o.service=? AND o.work_date>=?",oa=[org,ids,c.service,cutoff];
 const gs=ruleSnapshotGuard(org,address.id,others),guards=[applicationScheduleActorSQL(accessSQL),gs.sql,workerGuard,"EXISTS(SELECT 1 FROM sa_addresses WHERE organization_id=? AND id=? AND updated_at=? AND archived_at IS NULL AND deleted_at IS NULL AND status NOT IN('sustabdytas','nebeaptarnaujamas'))","(SELECT count(*) FROM sa_schedule_occurrences o WHERE "+where+")=json_array_length(?)","NOT EXISTS(SELECT 1 FROM json_each(?) x WHERE NOT EXISTS(SELECT 1 FROM sa_schedule_occurrences o JOIN sa_jobs j ON j.organization_id=o.organization_id AND j.id=o.job_id LEFT JOIN sa_job_account_assignments a ON a.organization_id=j.organization_id AND a.job_id=j.id WHERE "+where+" AND o.schedule_id=json_extract(x.value,'$.schedule') AND o.work_date=json_extract(x.value,'$.date') AND j.id=json_extract(x.value,'$.id') AND j.updated_at=json_extract(x.value,'$.revision') AND a.person_id IS json_extract(x.value,'$.person') AND a.manager_user_id IS json_extract(x.value,'$.manager') AND (CASE WHEN "+evidenceSQL("j")+" THEN 1 ELSE 0 END)=json_extract(x.value,'$.evidence')))"];
 const args=[sessionHash,actor,org,...gs.args,org,source.id,source.updatedAt,org,address.id,address.updatedAt,...oa,snapshot,snapshot,...oa];
 if(target){guards.push(workerGuard);args.push(org,target.id,target.updatedAt);}
 const detail=JSON.stringify({scope:"assignment",operation:c.operation,service:c.service,source:source.id,target:target?.id??null,rules:selected.map(r=>({id:r.id,revision:r.updated_at,previous:r})),archived:safe.map(j=>j.id),preserved:protectedRows.map(j=>j.id),replacements:replacement.map(x=>x.rule.id)});
 const batch=[q("groupAudit","INSERT INTO sa_activity_log(id,organization_id,actor_id,subject_type,subject_id,action,details_json) SELECT ?,?,?,'schedule',?,?,? WHERE "+guards.join(" AND "),[...aa,"schedule.assignment."+c.operation,detail,...args])];
 batch.push(q("archiveGroupJobs","UPDATE sa_jobs SET archived_at=?,updated_at=?,data_json=json_insert(data_json,'$.history[#]',json_object('at',?,'text','Būsimas darbas archyvuotas pakeitus priskyrimą','auditAction','archived','actorId',?)) WHERE organization_id=? AND id IN(SELECT value FROM json_each(?)) AND "+audit,[now,now,now,actor,org,safeIds,...aa]));
 batch.push(q("deactivateGroup","UPDATE sa_schedule_rules SET active=0,updated_at=? WHERE organization_id=? AND id IN(SELECT value FROM json_each(?)) AND id NOT IN(SELECT value FROM json_each(?)) AND active=1 AND "+audit,[now,org,ids,keepIds,...aa]));
 const remaining=c.service==="laiptine"?"teritorija":"laiptine",clear=c.service==="laiptine"?"stair_days='[]'"+(entranceSchema?",stair_entrance_numbers=NULL":""):"yard_days='[]'";
 batch.push(q("narrowGroup","UPDATE sa_schedule_rules SET service_types=?,"+clear+",updated_at=? WHERE organization_id=? AND id IN(SELECT value FROM json_each(?)) AND active=1 AND "+audit,[JSON.stringify([remaining]),now,org,keepIds,...aa]));
 // Each replacement is created through the existing guarded schedule writer, in the same DB transaction.
 for(const [i,x] of replacement.entries()){
  const prefix="group"+i+":",next=scheduleBatch({rule:x.rule,creating:true,occurrences:x.occurrences,now,addressAssignmentId:x.assignmentId},{org,actor,sessionHash,auditId:x.auditId,state:{addresses:[address],people:[p.person]}},accessSQL);
  // A distinct worker/time is allowed; do not generate over an existing same-worker unarchived visit.
  const g=serviceCollisionGuard(p,org,x);
  next[0].sql+=" AND "+audit+" AND "+g.sql;
  next[0].args.push(...aa,...g.args);
  batch.push(...next.map(s=>({...s,kind:prefix+s.kind})));
  batch.push(q("atomicCheckCreate"+i,"SELECT CASE WHEN "+audit+" AND NOT EXISTS(SELECT 1 FROM sa_activity_log WHERE id=? AND organization_id=? AND subject_id=?) THEN json('invalid assignment replacement') ELSE 1 END AS ok",[...aa,x.auditId,org,x.rule.id]));
  const moved=JSON.stringify(x.moves.map(j=>j.id));
  batch.push(q("moveGroup"+i,"UPDATE sa_schedule_occurrences SET schedule_id=? WHERE organization_id=? AND job_id IN(SELECT value FROM json_each(?)) AND "+audit,[x.rule.id,org,moved,...aa]));
  batch.push(q("atomicCheckMove"+i,"SELECT CASE WHEN "+audit+" AND (SELECT count(*) FROM sa_schedule_occurrences WHERE organization_id=? AND schedule_id=? AND job_id IN(SELECT value FROM json_each(?)))<>json_array_length(?) THEN json('invalid assignment coverage') ELSE 1 END AS ok",[...aa,org,x.rule.id,moved,moved]));
 }
 batch.push(q("releaseGroupAssignment","DELETE FROM sa_address_assignments WHERE organization_id=? AND address_id=? AND person_id=? AND NOT EXISTS(SELECT 1 FROM sa_schedule_rules r WHERE r.organization_id=? AND r.address_id=? AND r.person_id=? AND r.active=1 AND (r.recurrence<>'once' OR r.single_date>=?)) AND NOT EXISTS(SELECT 1 FROM sa_jobs j JOIN sa_job_account_assignments a ON a.organization_id=j.organization_id AND a.job_id=j.id WHERE j.organization_id=? AND j.address_id=? AND a.person_id=? AND j.status='laukia' AND j.archived_at IS NULL AND j.deleted_at IS NULL AND j.scheduled_date>=?) AND "+audit,[org,address.id,source.id,org,address.id,source.id,cutoff,org,address.id,source.id,cutoff,...aa]));
 batch.push(q("atomicCheckGroup","SELECT CASE WHEN "+audit+" AND ((SELECT count(*) FROM sa_schedule_rules WHERE organization_id=? AND id IN(SELECT value FROM json_each(?)) AND updated_at=?)<>json_array_length(?) OR EXISTS(SELECT 1 FROM sa_jobs WHERE organization_id=? AND id IN(SELECT value FROM json_each(?)) AND archived_at IS NULL)) THEN json('invalid assignment change') ELSE 1 END AS ok",[...aa,org,ids,now,ids,org,safeIds]));
 batch.push(q("groupReadback","SELECT * FROM sa_schedule_rules WHERE organization_id=? AND id IN(SELECT value FROM json_each(?)) AND "+audit+" ORDER BY id",[org,ids,...aa]));
 if(batch.length>100||batch.some(s=>s.args.some(v=>v===undefined)||(s.sql.match(/\?/g)||[]).length!==s.args.length||s.args.length>100)||JSON.stringify(batch).length>1000000)throw Error("SCHEDULE_GROUP_LIMIT");
 return batch;
}
export function confirmServiceAssignment(p,batch,out){
 if(!Array.isArray(out)||out.length!==batch.length||out.some(r=>r?.success!==true))throw Error("SCHEDULE_WRITE_UNCONFIRMED");
 const result=k=>out[batch.findIndex(s=>s.kind===k)],n=k=>result(k)?.meta?.changes;
 if(n("groupAudit")===0&&out.every((r,i)=>batch[i].kind.startsWith("atomicCheck")||batch[i].kind.endsWith("readback")||batch[i].kind==="groupReadback"?true:r.meta?.changes===0))return {conflict:true};
 const originals=result("groupReadback")?.results;
 if(n("groupAudit")!==1||n("archiveGroupJobs")!==p.safe.length||n("deactivateGroup")!==p.selected.length-p.keep.length||n("narrowGroup")!==p.keep.length||!Array.isArray(originals)||originals.length!==p.selected.length||originals.some(r=>p.keep.some(x=>x.id===r.id)?r.active!==1||JSON.parse(r.service_types).includes(p.c.service):r.active!==0))throw Error("SCHEDULE_WRITE_UNCONFIRMED");
 const replacements=[];let generated=0;
 for(const [i,x] of p.replacement.entries()){
  const prefix="group"+i+":",indices=batch.map((s,k)=>s.kind.startsWith(prefix)?k:-1).filter(k=>k>=0),v=confirmScheduleBatch(indices.map(k=>({...batch[k],kind:batch[k].kind.slice(prefix.length)})),indices.map(k=>out[k]));
  if(v.conflict||v.generated!==x.occurrences.length||n("moveGroup"+i)!==x.moves.length)throw Error("SCHEDULE_WRITE_UNCONFIRMED");
  generated+=v.generated;replacements.push(v.row);
 }
 return {conflict:false,originals,replacements,generated,affected:p.safe.length,preserved:p.protectedRows.length};
}
