import {isAdminTask} from "../src/lib/task-instructions.mjs";
import {JOB_PHOTO_READ_LIMIT,JOB_PHOTO_OVERFLOW_LIMIT} from "../src/lib/photo-limits.mjs";
import {workDay} from "../src/lib/job-day-outcomes.mjs";
import {captureCompletion,currentStairPlan} from "../src/lib/tabelis-snapshot.mjs";
import {targetQuery} from "./media-write-sql.mjs";
import {completionEvidence} from "./photo-gps-contract.mjs";
import {mediaId} from "./media-environment.mjs";
const photoJoin=" FROM sa_photo_metadata m JOIN sa_v4_media_uploads i ON i.id=m.id AND i.organization_id=m.organization_id AND i.job_id=m.job_id AND i.address_id=m.address_id AND i.user_id=m.uploaded_by AND i.state='committed' WHERE m.organization_id=? AND m.job_id=? AND m.address_id=? AND m.uploaded_by=? AND m.trashed_at IS NULL AND m.purged_at IS NULL";
const photoArgs=s=>[s.org,s.jobId,s.addressId,s.userId];
export function completionCommand(c){
 if(!c||typeof c!=="object"||Array.isArray(c)||!["addressId,expectedUpdatedAt,jobId,position","addressId,completedEntranceNumbers,expectedUpdatedAt,jobId,position","addressId,completedEntranceNumbers,expectedUpdatedAt,jobId,position,territoryCompleted"].includes(Object.keys(c).sort().join(","))||!mediaId(c.jobId)||!mediaId(c.addressId)||typeof c.expectedUpdatedAt!=="string"||!Number.isFinite(Date.parse(c.expectedUpdatedAt)))throw Error("COMPLETE_INVALID");
 const p=c.position;if(p!==null&&(!p||typeof p!=="object"||Object.keys(p).sort().join(",")!=="accuracy,latitude,longitude"||![p.accuracy,p.latitude,p.longitude].every(Number.isFinite)||p.accuracy<=0||Math.abs(p.latitude)>90||Math.abs(p.longitude)>180))throw Error("COMPLETE_INVALID");return c;
}
export function completionPhotos(s){return {sql:"SELECT m.id,m.job_id AS jobId,m.address_id AS addressId,m.uploaded_by AS uploadedBy,m.trashed_at AS trashedAt,m.purged_at AS purgedAt,i.state,i.address_revision AS addressRevision,i.job_revision AS jobRevision,json_extract(i.proof_json,'$.mode') AS proofMode"+photoJoin+" ORDER BY m.id LIMIT "+JOB_PHOTO_OVERFLOW_LIMIT,args:photoArgs(s)}}
export function completionPlan(s,c,t,photos,now){
 completionCommand(c);if(!["worker","admin","manager"].includes(s.role)||!t||t.job_id!==s.jobId||t.address_id!==s.addressId||t.job_revision!==c.expectedUpdatedAt||!Array.isArray(photos)||photos.length>JOB_PHOTO_READ_LIMIT)throw Error("COMPLETE_CONFLICT");
 const address={...JSON.parse(t.address_json),id:t.address_id,status:t.address_status,updatedAt:t.address_revision};
 const job={...JSON.parse(t.job_json),id:t.job_id,addressId:t.address_id,status:t.job_status,updatedAt:t.job_revision,date:t.job_date};
 if(s.role!=="worker"&&(job.type!=="patikrinimas"||job.assignedPersonId||job.worker||s.role==="admin"&&!isAdminTask(job)||s.role==="manager"&&!job.managerId))throw Error("COMPLETE_DENIED");
 if(!Array.isArray(job.history)||job.history.length>=2000)throw Error("COMPLETE_HISTORY_LIMIT");
 const proof=completionEvidence({actor:{role:s.role,userId:s.userId},job,address,position:c.position,photos,now});
 const stamp=new Date(Math.max(Date.parse(now),Date.parse(t.job_revision)+1)).toISOString();
 const plan=currentStairPlan(job,address,workDay(now));
 return {proof,stamp,addressRevision:t.address_revision,jobRevision:t.job_revision,...(plan&&plan!==job.tabelisPlan?{revisedPlan:plan}:{}),tabelis:captureCompletion({...job,tabelisPlan:plan},address,stamp,c.completedEntranceNumbers,c.territoryCompleted)};
}
export function completionBatch(s,p,event,accessSQL){
 if(!["worker","admin","manager"].includes(s.role)||!mediaId(event)||!["none","gps_live"].includes(p.proof?.mode))throw Error("COMPLETE_INVALID");
 const inspectionGuard=s.role==="worker"?"":" AND json_extract(target.job_json,'$.type')='patikrinimas' AND COALESCE(json_extract(target.job_json,'$.assignedPersonId'),'')='' AND COALESCE(json_extract(target.job_json,'$.worker'),'')=''"+(s.role==="admin"?" AND COALESCE(json_extract(target.job_json,'$.managerId'),'')='' AND instr(char(10)||json_extract(target.job_json,'$.instructions')||char(10),char(10)||'Atsakingas: Administratorius'||char(10))>0":"");
 const t=targetQuery(s,accessSQL),photoProof=p.proof.mode==="gps_live"?" AND json_extract(i.proof_json,'$.mode')='gps_live' AND i.address_revision=? AND i.job_revision=?":" AND json_extract(i.proof_json,'$.mode') IN('none','gps_live')";
 const photo="EXISTS(SELECT 1"+photoJoin+photoProof+")";
 const pending="NOT EXISTS(SELECT 1 FROM sa_v4_media_uploads WHERE organization_id=? AND job_id=? AND state='pending') AND NOT EXISTS(SELECT 1 FROM sa_v4_media_write_leases l JOIN sa_v4_media_uploads i ON i.organization_id=l.organization_id AND i.id=l.photo_id WHERE i.organization_id=? AND i.job_id=?)";
 const gate="EXISTS(SELECT 1 FROM sa_activity_log WHERE id=? AND organization_id=? AND actor_id=? AND subject_type='job' AND subject_id=? AND action='job.worker_complete')";
 const ga=[event,s.org,s.userId,s.jobId];
 return [
 {kind:"audit",sql:"INSERT INTO sa_activity_log(id,organization_id,actor_id,action,subject_type,subject_id,details_json) SELECT ?,?,?,'job.worker_complete','job',?,? WHERE EXISTS(SELECT 1 FROM ("+t.sql+") target WHERE target.job_revision=? AND target.address_revision=? AND target.job_status='laukia' AND json_type(target.job_json,'$.history')='array' AND json_array_length(target.job_json,'$.history')<2000"+inspectionGuard+") AND "+photo+" AND "+pending,args:[...ga,JSON.stringify({proof:p.proof}),...t.args,p.jobRevision,p.addressRevision,...photoArgs(s),...(p.proof.mode==="gps_live"?[p.addressRevision,p.jobRevision]:[]),s.org,s.jobId,s.org,s.jobId]},
 {kind:"write",sql:"UPDATE sa_jobs SET status='atlikta',updated_at=?,data_json=json_set(CASE WHEN ? IS NULL THEN data_json ELSE json_set(data_json,'$.tabelisPlan',json(?)) END,'$.completedAt',?,'$.inspection',NULL,'$.tabelisCompletion',CASE WHEN ? IS NULL THEN NULL ELSE json_set(json(?),'$.personId',(SELECT person_id FROM sa_job_account_assignments a WHERE a.organization_id=sa_jobs.organization_id AND a.job_id=sa_jobs.id)) END,'$.history',json_insert(json_extract(data_json,'$.history'),'$[#]',json_object('at',?,'text','"+(s.role==="worker"?"Darbuotojas užbaigė darbą":"Patikrinimas užbaigtas")+"','workAction','completed','actorId',(SELECT actor_id FROM sa_activity_log WHERE id=? AND organization_id=sa_jobs.organization_id),'personId',(SELECT person_id FROM sa_job_account_assignments a WHERE a.organization_id=sa_jobs.organization_id AND a.job_id=sa_jobs.id),'personName',json_extract(data_json,'$.worker'),'workDay',?,'tabelis',CASE WHEN ? IS NULL THEN NULL ELSE json_set(json(?),'$.personId',(SELECT person_id FROM sa_job_account_assignments a WHERE a.organization_id=sa_jobs.organization_id AND a.job_id=sa_jobs.id)) END))) WHERE organization_id=? AND id=? AND updated_at=? AND status='laukia' AND "+gate,args:[p.stamp,p.revisedPlan?JSON.stringify(p.revisedPlan):null,JSON.stringify(p.revisedPlan??null),p.stamp,p.tabelis?JSON.stringify(p.tabelis):null,JSON.stringify(p.tabelis??null),p.stamp,event,workDay(p.stamp),p.tabelis?JSON.stringify(p.tabelis):null,JSON.stringify(p.tabelis??null),s.org,s.jobId,p.jobRevision,...ga]},
 {kind:"readback",sql:"SELECT id,status,updated_at AS updatedAt,json_extract(data_json,'$.completedAt') AS completedAt FROM sa_jobs WHERE organization_id=? AND id=? AND updated_at=? AND "+gate,args:[s.org,s.jobId,p.stamp,...ga]}
 ];
}
export function confirmCompletion(out,p,s){
 if(!Array.isArray(out)||out.length!==3||out.some(r=>r?.success!==true))throw Error("COMPLETE_UNCONFIRMED");
 const a=out[0].meta?.changes,w=out[1].meta?.changes,rows=out[2].results;
 if(a===0&&w===0&&Array.isArray(rows)&&!rows.length)return null;
 if(a!==1||w!==1||rows?.length!==1||rows[0].id!==s.jobId||rows[0].status!=="atlikta"||rows[0].updatedAt!==p.stamp||rows[0].completedAt!==p.stamp)throw Error("COMPLETE_UNCONFIRMED");
 return rows[0];
}
