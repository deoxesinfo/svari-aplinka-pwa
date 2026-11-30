const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const now="strftime('%Y-%m-%dT%H:%M:%fZ','now')";
export const CLAIM_SQL=`UPDATE sa_push_outbox SET status='processing',attempt_count=attempt_count+1,processed_at=${now} WHERE id=(SELECT id FROM sa_push_outbox WHERE organization_id=? AND status='pending' AND available_at<=${now} ORDER BY available_at,id LIMIT 1) AND organization_id=? AND status='pending' RETURNING id,organization_id,recipient_id,message_id,available_at,attempt_count`;
const eligible=`SELECT o.id FROM sa_push_outbox o JOIN sa_staff_messages m ON m.organization_id=o.organization_id AND m.id=o.message_id JOIN sa_staff_message_receipts r ON r.organization_id=m.organization_id AND r.message_id=m.id AND r.recipient_id=o.recipient_id JOIN sa_memberships mem ON mem.organization_id=o.organization_id AND mem.user_id=o.recipient_id JOIN sa_users u ON u.id=mem.user_id JOIN sa_account_directory d ON d.organization_id=mem.organization_id AND d.user_id=mem.user_id WHERE o.organization_id=? AND o.id=? AND o.status='processing' AND o.attempt_count=? AND o.available_at>=strftime('%Y-%m-%dT%H:%M:%fZ','now','-1 hour') AND m.deleted_at IS NULL AND COALESCE(m.scheduled_for,m.created_at)<=${now} AND r.hidden_at IS NULL AND r.read_at IS NULL AND mem.active=1 AND mem.role IN('admin','manager','worker') AND u.suspended_at IS NULL AND u.deleted_at IS NULL AND d.suspended_at IS NULL AND d.deleted_at IS NULL AND (d.activation_required=0 OR d.activation_completed_at IS NOT NULL) AND (mem.role='admin' OR EXISTS(SELECT 1 FROM sa_user_permissions p WHERE p.organization_id=mem.organization_id AND p.user_id=mem.user_id AND p.module='messages' AND p.access IN('view','edit')))`;
export const DEVICES_SQL=`WITH eligible AS (${eligible}) SELECT s.id,s.endpoint,s.p256dh,s.auth_secret FROM eligible e JOIN sa_push_outbox o ON o.id=e.id JOIN sa_push_subscriptions s ON s.organization_id=o.organization_id AND s.user_id=o.recipient_id WHERE s.revoked_at IS NULL ORDER BY s.id LIMIT 6`;
export const RECHECK_DEVICE_SQL=`WITH eligible AS (${eligible}) SELECT s.id FROM eligible e JOIN sa_push_outbox o ON o.id=e.id JOIN sa_push_subscriptions s ON s.organization_id=o.organization_id AND s.user_id=o.recipient_id WHERE s.id=? AND s.endpoint=? AND s.p256dh=? AND s.auth_secret=? AND s.revoked_at IS NULL`;
export const FINISH_SQL=`UPDATE sa_push_outbox SET status=?,last_error_code=?,processed_at=${now} WHERE organization_id=? AND id=? AND status='processing' AND attempt_count=? RETURNING id`;
export function safePushEndpoint(endpoint){
 if(typeof endpoint!=='string'||endpoint.length>2048)return false;
 try{const u=new URL(endpoint);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&!u.hash&&(u.hostname==='fcm.googleapis.com'||u.hostname==='updates.push.services.mozilla.com'||u.hostname==='web.push.apple.com'||/^[a-z0-9-]+\.push\.apple\.com$/.test(u.hostname))}catch{return false}
}
const validKeys=d=>typeof d.p256dh==='string'&&/^[A-Za-z0-9_-]{87}$/.test(d.p256dh)&&typeof d.auth_secret==='string'&&/^[A-Za-z0-9_-]{22}$/.test(d.auth_secret);
/** Internal scheduler candidate. No public route, secret generation, network sender or auto retry.
 * send is a trusted adapter, must encrypt Web Push using vetted implementation, forbid redirects,
 * and return explicit provider acceptance. Never accept adapter from HTTP request.
 */
export async function dispatchOne(db,enabled,org,send){
 if(enabled!=='true'||!db||typeof org!=='string'||!UUID.test(org)||typeof send!=='function')return {ok:false,code:'DISPATCH_DISABLED'};
 let job;
 try{
 job=await db.prepare(CLAIM_SQL).bind(org,org).first();if(!job)return {ok:true,claimed:0,accepted:0};
 const finish=async(status,code,accepted)=>{const r=await db.prepare(FINISH_SQL).bind(status,code,org,job.id,job.attempt_count).first();return r?.id===job.id?{ok:true,claimed:1,accepted,status,code}:{ok:false,code:'FINISH_UNCONFIRMED',reconciliationId:job.id}};
 const {results}=await db.prepare(DEVICES_SQL).bind(org,job.id,job.attempt_count).all();
 if(!results.length)return finish('failed','NO_ELIGIBLE_DEVICE',0);
 if(results.length>5)return finish('failed','DEVICE_LIMIT',0);
 let accepted=0,failed=0;
 for(const d of results){
  if(!safePushEndpoint(d.endpoint)||!validKeys(d)){failed++;continue}
  const allowed=await db.prepare(RECHECK_DEVICE_SQL).bind(org,job.id,job.attempt_count,d.id,d.endpoint,d.p256dh,d.auth_secret).first();
  if(!allowed){failed++;continue}
  try{const r=await send({endpoint:d.endpoint,keys:{p256dh:d.p256dh,auth:d.auth_secret}},{id:job.id,title:'Švari Aplinka',body:'Turite naują pranešimą.',path:'/#/pranesimai'},{ttl:3600,redirect:'error'});if(r?.accepted===true)accepted++;else failed++}catch{failed++}
 }
 return await finish(accepted?'sent':'failed',failed?(accepted?'PARTIAL_ACCEPTANCE':'DELIVERY_NOT_CONFIRMED'):null,accepted);
 }catch{return {ok:false,code:'DISPATCH_UNCONFIRMED',...(job?{reconciliationId:job.id}:{})}}
}
