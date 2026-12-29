import {ACTIVE_PUSH,categoryGate,pushConfig} from "./push-common.mjs";
import {sendPush} from "./web-push.mjs";
import {RELEASE_NOTICE,RELEASE_ORDINAL} from "../src/lib/release-notice.mjs";
const uuid=v=>typeof v==="string"&&/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(v);
const recipient=(category)=>category==="quality"?"a.user_id":"COALESCE(a.manager_user_id,a.user_id)";
export async function enqueueSmartJob(db,{org,job,actor,event,category}){
 if(![org,job,actor,event].every(uuid)||!["jobs","tasks","quality"].includes(category))return;
 const rec=recipient(category);
 const type=category==="tasks"?" AND json_extract(j.data_json,'$.type')='patikrinimas'":category==="jobs"?" AND json_extract(j.data_json,'$.type')<>'patikrinimas'":" AND json_extract(j.data_json,'$.inspection') IN ('patikrinta','taisyti')";
 await db.prepare("INSERT OR IGNORE INTO sa_push_outbox(id,organization_id,recipient_id,title,body,target_path) SELECT ?,j.organization_id,"+rec+",?,'','/darbai/'||j.id FROM sa_jobs j JOIN sa_job_account_assignments a ON a.organization_id=j.organization_id AND a.job_id=j.id JOIN sa_memberships m ON m.organization_id=j.organization_id AND m.user_id="+rec+" AND m.active=1 WHERE j.organization_id=? AND j.id=? AND j.deleted_at IS NULL AND j.archived_at IS NULL AND "+rec+"<>?"+type).bind("sa-smart:"+category+":"+event,category,org,job,actor).run()
}
export function queueSmartJob(ctx,scope){const config=pushConfig(ctx.env);if(!config)return;try{ctx.waitUntil((async()=>{await enqueueSmartJob(ctx.env.SA_DB,scope);await dispatchSmartPush(ctx.env.SA_DB,config)})().catch(()=>console.warn("SA_SMART_PUSH_UNCONFIRMED")))}catch{}}
export async function dispatchSmartPush(db,config,send=sendPush){
 if(!config)return;
 const now=new Date().toISOString(),cutoff=new Date(Date.now()-86400000).toISOString();
 // One announcement per eligible account per release; acknowledgement remains unchanged.
 await db.prepare("INSERT OR IGNORE INTO sa_push_outbox(id,organization_id,recipient_id,title,body,target_path) SELECT 'sa-smart:updates:'||?||':'||p.user_id,p.organization_id,p.user_id,'updates','','/paskyra' FROM sa_push_subscriptions p WHERE "+ACTIVE_PUSH+" AND "+categoryGate("updates")+" AND NOT EXISTS(SELECT 1 FROM sa_release_notice_acknowledgements a WHERE a.organization_id=p.organization_id AND a.user_id=p.user_id AND a.last_release>=?) AND NOT EXISTS(SELECT 1 FROM sa_push_outbox o WHERE o.id='sa-smart:updates:'||?||':'||p.user_id) GROUP BY p.organization_id,p.user_id LIMIT 2").bind(RELEASE_NOTICE.version,RELEASE_ORDINAL,RELEASE_NOTICE.version).run();
 const rows=await db.prepare("SELECT id,organization_id,recipient_id,title,target_path FROM sa_push_outbox WHERE id GLOB 'sa-smart:*' AND status='pending' AND available_at<=? AND available_at>=? ORDER BY available_at,id LIMIT 2").bind(now,cutoff).all();
 for(const row of rows.results??[]){
  const cat=row.title,job=row.target_path.split("/").at(-1);if(!["jobs","tasks","quality","updates"].includes(cat)||cat!=="updates"&&!uuid(job))continue;
  const claim=await db.prepare("UPDATE sa_push_outbox SET status='processing',attempt_count=attempt_count+1,processed_at=? WHERE id=? AND organization_id=? AND status='pending'").bind(now,row.id,row.organization_id).run();if(claim.meta?.changes!==1)continue;
  let accepted=0;
  try{
   const jobGuard=cat==="updates"?"":" AND EXISTS(SELECT 1 FROM sa_jobs j JOIN sa_job_account_assignments a ON a.organization_id=j.organization_id AND a.job_id=j.id WHERE j.organization_id=p.organization_id AND j.id=? AND j.deleted_at IS NULL AND j.archived_at IS NULL AND "+recipient(cat)+"=p.user_id AND EXISTS(SELECT 1 FROM sa_user_permissions x WHERE x.organization_id=p.organization_id AND x.user_id=p.user_id AND x.module='jobs' AND x.access IN ('view','edit')))";
   const args=[row.organization_id,row.recipient_id,...(cat==="updates"?[]:[job])],query="SELECT p.id,p.endpoint,p.p256dh,p.auth_secret AS auth FROM sa_push_subscriptions p WHERE p.organization_id=? AND p.user_id=? AND "+ACTIVE_PUSH+" AND "+categoryGate(cat)+jobGuard;
   const devices=await db.prepare(query+" LIMIT 4").bind(...args).all();if(devices.success&&devices.results.length<=3)for(const d of devices.results){const active=await db.prepare(query+" AND p.id=?").bind(...args,d.id).first();if(!active)continue;const payload=cat==="updates"?{kind:"smart-update",version:RELEASE_NOTICE.version}:{kind:"smart-job",category:cat,jobId:job,eventId:row.id.split(":").at(-1)};const r=await send(active,payload,config);if(r.accepted)accepted++}
  }finally{await db.prepare("UPDATE sa_push_outbox SET status=?,last_error_code=?,processed_at=? WHERE id=? AND organization_id=? AND status='processing'").bind(accepted?"sent":"failed",accepted?null:"SMART_PUSH_NOT_SENT",new Date().toISOString(),row.id,row.organization_id).run()}
 }
}
