import {sendPush,pushFailureCode} from "./web-push.mjs";import {ACTIVE_PUSH,pushConfig} from "./push-common.mjs";import {messageId} from "./message-contract.mjs";
const messageTitle="Gavote naują ŠA pranešimą",replyTitle="Gautas atsakymas į ŠA pranešimą";
// Use exact receipt IDs as deterministic deduplication keys. No historic backfill or client-selected target.
export function enqueueMessageSql(org,id,reply=false){
 if(!messageId(org)||!messageId(id))throw Error("PUSH_EVENT_INVALID");
 const prefix=reply?"sa-reply:":"sa-msg:",recipient=reply?"m.sender_id":"r.recipient_id",title=reply?replyTitle:messageTitle,available=reply?"r.replied_at":"coalesce(m.scheduled_for,m.created_at)";
 return {sql:"INSERT OR IGNORE INTO sa_push_outbox(id,organization_id,recipient_id,message_id,title,body,target_path,available_at) SELECT ?||r.id,m.organization_id,"+recipient+",m.id,?,'',?, "+available+" FROM sa_staff_message_receipts r JOIN sa_staff_messages m ON m.organization_id=r.organization_id AND m.id=r.message_id WHERE m.organization_id=? AND "+(reply?"r.id=? AND r.replied_at IS NOT NULL":"m.id=?")+" AND m.deleted_at IS NULL AND r.hidden_at IS NULL AND "+recipient+"<>"+(reply?"r.recipient_id":"''"),args:[prefix,title,reply?"/pranesimai?tab=issiusti":"/pranesimai?tab=gauti",org,id]};
}
const visible="EXISTS(SELECT 1 FROM sa_staff_messages m JOIN sa_staff_message_receipts r ON r.organization_id=m.organization_id AND r.message_id=m.id WHERE m.organization_id=o.organization_id AND m.id=o.message_id AND m.deleted_at IS NULL AND r.hidden_at IS NULL AND ((o.id='sa-msg:'||r.id AND r.recipient_id=o.recipient_id AND r.read_at IS NULL AND coalesce(m.scheduled_for,m.created_at)<=?) OR (o.id='sa-reply:'||r.id AND m.sender_id=o.recipient_id AND r.replied_at IS NOT NULL)))";
const scope="p.organization_id=o.organization_id AND p.user_id=o.recipient_id";
const own="(o.id GLOB 'sa-msg:*' OR o.id GLOB 'sa-reply:*')";
export async function dispatchMessagePush(db,config,{org=null,message=null,receipt=null,now=Date.now(),limit=2,send=sendPush}={}){
 if(!config)return {claimed:0,accepted:0};if(org!==null&&!messageId(org)||message!==null&&!messageId(message)||receipt!==null&&!messageId(receipt)||!Number.isInteger(limit)||limit<1||limit>8)throw Error("PUSH_SCOPE_INVALID");
 const stamp=new Date(now).toISOString(),where=own+" AND o.status='pending' AND o.available_at<=? AND o.available_at>=? AND "+visible+" AND EXISTS(SELECT 1 FROM sa_push_subscriptions p WHERE "+scope+" AND "+ACTIVE_PUSH+")"+(org?" AND o.organization_id=?":"")+(message?" AND o.message_id=?":"")+(receipt?" AND o.id=?":"");
 const args=[stamp,new Date(now-86400000).toISOString(),stamp,...(org?[org]:[]),...(message?[message]:[]),...(receipt?["sa-reply:"+receipt]:[])];
 const rows=await db.prepare("SELECT o.id,o.organization_id,o.recipient_id,o.message_id FROM sa_push_outbox o WHERE "+where+" ORDER BY o.available_at,o.id LIMIT ?").bind(...args,limit).all();if(rows.success!==true)throw Error("PUSH_READ_FAILED");
 let claimed=0,accepted=0;
 for(const row of rows.results){
 const c=await db.prepare("UPDATE sa_push_outbox AS o SET status='processing',attempt_count=attempt_count+1,processed_at=? WHERE o.id=? AND o.organization_id=? AND "+where).bind(stamp,row.id,row.organization_id,...args).run();if(c.success!==true)throw Error("PUSH_CLAIM_FAILED");if(c.meta?.changes!==1)continue;claimed++;
 let n=0,complete=true,errorCode="PUSH_PARTIAL_OR_UNCONFIRMED";
 try{
 const devices=await db.prepare("SELECT p.id,p.endpoint,p.p256dh,p.auth_secret AS auth FROM sa_push_subscriptions p JOIN sa_push_outbox o ON "+scope+" WHERE o.id=? AND o.organization_id=? AND o.status='processing' AND "+visible+" AND "+ACTIVE_PUSH+" ORDER BY p.updated_at DESC LIMIT 4").bind(row.id,row.organization_id,stamp).all();if(devices.success!==true||devices.results.length>3)throw Error("PUSH_DEVICE_LIMIT");
 for(const d of devices.results){
 // Check each subscription and receipt immediately before external send.
 const active=await db.prepare("SELECT p.endpoint,p.p256dh,p.auth_secret AS auth FROM sa_push_subscriptions p JOIN sa_push_outbox o ON "+scope+" WHERE p.id=? AND o.id=? AND o.organization_id=? AND o.status='processing' AND "+visible+" AND "+ACTIVE_PUSH).bind(d.id,row.id,row.organization_id,stamp).first();if(!active)continue;
 try{const reply=row.id.startsWith("sa-reply:"),r=await send(active,{kind:reply?"message-reply":"message",messageId:row.message_id,receiptId:row.id.split(":")[1]},config);if(r.accepted)n++;else{complete=false;errorCode=pushFailureCode(r.code,"PUSH_PARTIAL_OR_UNCONFIRMED");}if(r.gone)await db.prepare("UPDATE sa_push_subscriptions SET revoked_at=?,updated_at=? WHERE id=? AND organization_id=? AND user_id=? AND endpoint=?").bind(stamp,stamp,d.id,row.organization_id,row.recipient_id,active.endpoint).run();}catch{complete=false;}
 }
 }catch{complete=false;}
 if(n)accepted++;
 const result=await db.prepare("UPDATE sa_push_outbox SET status=?,last_error_code=?,processed_at=? WHERE id=? AND organization_id=? AND status='processing'").bind(n?"sent":"failed",complete&&n?null:errorCode,stamp,row.id,row.organization_id).run();if(result.success!==true)throw Error("PUSH_RESULT_FAILED");
 }
 return {claimed,accepted};
}
// Persist the queue before acknowledging message creation. Dispatch remains optional and bounded.
export async function queueMessagePush(ctx,org,id,reply=false,{dispatch=dispatchMessagePush}={}){
 const config=pushConfig(ctx.env);if(!config)return {queued:false,code:"PUSH_DISABLED"};
 try{
  const q=enqueueMessageSql(org,id,reply),r=await ctx.env.SA_DB.prepare(q.sql).bind(...q.args).run();
  if(r.success!==true||!Number.isInteger(r.meta?.changes))throw Error("PUSH_QUEUE_FAILED");
  if(r.meta.changes===0)return {queued:false,code:"PUSH_NO_NEW_EVENT"};
 }catch{console.warn("SA_PUSH_QUEUE_UNCONFIRMED");return {queued:false,code:"PUSH_QUEUE_FAILED"};}
 if(typeof ctx.waitUntil!=="function")return {queued:true,code:"PUSH_WAITUNTIL_UNAVAILABLE"};
 // Start only once; if the request context cannot extend its lifetime, the existing scheduler can drain pending rows.
 try{ctx.waitUntil(Promise.resolve().then(()=>dispatch(ctx.env.SA_DB,config,{org,...(reply?{receipt:id}:{message:id})})).catch(()=>{console.warn("SA_PUSH_EVENT_UNCONFIRMED");}));return {queued:true,code:"PUSH_QUEUED"};}
 catch{return {queued:true,code:"PUSH_WAITUNTIL_UNAVAILABLE"};}
}
