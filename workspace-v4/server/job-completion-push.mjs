import {pushConfig,ACTIVE_PUSH,preferenceGate} from "./push-common.mjs";
import {sendPush} from "./web-push.mjs";
import {writeMailboxStatement} from "./mailbox-fence-writer.mjs";
const uuid=v=>typeof v==="string"&&/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(v);
// No guessed recipient. Audit records identify the actual assigning account;
// existing schedule creation is used only for the exact generated occurrence.
export async function enqueueJobCompletion(db,org,job,actor,event){
 if(![org,job,actor,event].every(uuid))return false;
 const recipient="(SELECT actor_id FROM (SELECT l.actor_id,l.created_at,l.id FROM sa_activity_log l WHERE l.organization_id=j.organization_id AND l.subject_type='job' AND l.subject_id=j.id AND (l.action IN ('job.create','job.transfer') OR l.action='job.update' AND json_extract(l.details_json,'$.assignmentChanged')=1) UNION ALL SELECT l.actor_id,l.created_at,l.id FROM sa_activity_log l JOIN json_each(l.details_json,'$.affectedJobs') x WHERE l.organization_id=j.organization_id AND l.subject_type='schedule' AND l.action='schedule.transfer' AND json_extract(l.details_json,'$.scope')='date' AND x.value=j.id UNION ALL SELECT l.actor_id,l.created_at,l.id FROM sa_schedule_occurrences s JOIN sa_activity_log l ON l.organization_id=s.organization_id AND l.subject_id=s.schedule_id AND l.subject_type='schedule' AND l.action='schedule.create' WHERE s.organization_id=j.organization_id AND s.job_id=j.id) ORDER BY created_at DESC,id DESC LIMIT 1)";
 const sql="INSERT OR IGNORE INTO sa_push_outbox(id,organization_id,recipient_id,title,body,target_path) SELECT 'sa-job-complete:'||?,j.organization_id,m.user_id,'Darbas atliktas','Jūsų priskirtas darbas atliktas.','/darbai/'||j.id FROM sa_jobs j JOIN sa_memberships m ON m.organization_id=j.organization_id AND m.user_id="+recipient+" AND m.active=1 AND m.role IN ('admin','manager') WHERE j.organization_id=? AND j.id=? AND j.status='atlikta' AND j.deleted_at IS NULL AND j.archived_at IS NULL AND m.user_id<>? AND EXISTS(SELECT 1 FROM sa_activity_log a WHERE a.id=? AND a.organization_id=j.organization_id AND a.subject_id=j.id AND a.actor_id=?)";
 const r=await writeMailboxStatement(db,db.prepare(sql).bind(event,org,job,actor,event,actor));return r.success===true&&r.meta?.changes===1;
}
const permitted=ACTIVE_PUSH+" AND EXISTS(SELECT 1 FROM sa_memberships m2 WHERE m2.organization_id=p.organization_id AND m2.user_id=p.user_id AND m2.active=1 AND (m2.role='admin' OR m2.role='manager' AND EXISTS(SELECT 1 FROM sa_user_permissions x WHERE x.organization_id=m2.organization_id AND x.user_id=m2.user_id AND x.module='jobs' AND x.access IN ('view','edit'))))";
export async function dispatchJobCompletionPush(db,config,{org=null,event=null,send=sendPush}={}){
 if(!config||org!==null&&!uuid(org)||event!==null&&!uuid(event))return;
 const now=new Date().toISOString(),cutoff=new Date(Date.now()-86400000).toISOString();
 const where="o.id GLOB 'sa-job-complete:*' AND o.status='pending' AND o.available_at<=? AND o.available_at>=?"+(org?" AND o.organization_id=?":"")+(event?" AND o.id=?":"");
 const args=[now,cutoff,...(org?[org]:[]),...(event?["sa-job-complete:"+event]:[])];
 const rows=await db.prepare("SELECT o.id,o.organization_id,o.recipient_id,o.target_path FROM sa_push_outbox o WHERE "+where+" ORDER BY o.available_at LIMIT 2").bind(...args).all();
 if(!rows.success)throw Error("JOB_PUSH_READ_FAILED");
 for(const row of rows.results){
  const job=row.target_path?.split("/").at(-1),id=row.id.split(":")[1];if(!uuid(job)||!uuid(id))continue;
  const claim=await writeMailboxStatement(db,db.prepare("UPDATE sa_push_outbox SET status='processing',attempt_count=attempt_count+1,processed_at=? WHERE id=? AND organization_id=? AND status='pending'").bind(now,row.id,row.organization_id));if(claim.meta?.changes!==1)continue;
  let accepted=0;
  try{
   const query="SELECT p.id,p.endpoint,p.p256dh,p.auth_secret AS auth FROM sa_push_subscriptions p WHERE p.organization_id=? AND p.user_id=? AND "+permitted+" AND EXISTS(SELECT 1 FROM sa_jobs j WHERE j.organization_id=p.organization_id AND j.id=? AND j.status='atlikta' AND j.archived_at IS NULL AND j.deleted_at IS NULL AND "+preferenceGate("CASE WHEN json_extract(j.data_json,'$.type')='patikrinimas' THEN 'tasks' ELSE 'jobs' END")+")";
   const devices=await db.prepare(query+" LIMIT 4").bind(row.organization_id,row.recipient_id,job).all();
   if(devices.success&&devices.results.length<=3)for(const d of devices.results){
    const active=await db.prepare(query+" AND p.id=?").bind(row.organization_id,row.recipient_id,job,d.id).first();if(!active)continue;
    try{const r=await send(active,{kind:"job-completed",eventId:id,jobId:job},config);if(r.accepted)accepted++;}catch{}
   }
  }finally{await writeMailboxStatement(db,db.prepare("UPDATE sa_push_outbox SET status=?,last_error_code=?,processed_at=? WHERE id=? AND organization_id=? AND status='processing'").bind(accepted?"sent":"failed",accepted?null:"JOB_PUSH_UNCONFIRMED",now,row.id,row.organization_id));}
 }
}
export function queueJobCompletion(ctx,org,job,actor,event){
 const config=pushConfig(ctx.env);if(!config)return;
 try{ctx.waitUntil((async()=>{if(await enqueueJobCompletion(ctx.env.SA_DB,org,job,actor,event))await dispatchJobCompletionPush(ctx.env.SA_DB,config,{org,event});})().catch(()=>console.warn("SA_JOB_PUSH_UNCONFIRMED")));}catch{console.warn("SA_JOB_PUSH_UNCONFIRMED");}
}
