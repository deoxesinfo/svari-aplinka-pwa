import {writeMailboxBatch,writeMailboxStatement} from "./mailbox-fence-writer.mjs";
import {sendPush,pushFailureCode} from "./web-push.mjs";import {ACTIVE_PUSH,pushConfig,categoryGate} from "./push-common.mjs";import {messageId} from "./message-contract.mjs";
const messageTitle="Gavote naują ŠA pranešimą",replyTitle="Gautas atsakymas į ŠA pranešimą";
// Archived receipts retain only the other party’s existing conversation and queued replies.
const archivedFrom="sa_staff_message_purge_audit a JOIN sa_staff_messages m ON m.organization_id=a.organization_id AND m.id=a.message_id";
const archivedSenderActive="m.deleted_at IS NULL AND m.sender_id<>a.recipient_id AND NOT EXISTS(SELECT 1 FROM sa_message_sender_hidden h WHERE h.organization_id=m.organization_id AND h.message_id=m.id AND h.sender_id=m.sender_id)";
const archivedThread="json_extract(j.value,'$.side')='recipient'";
const archivedThreadQueue=archivedThread+" AND coalesce(json_extract(j.value,'$.push_status'),'') NOT IN ('sent','failed')";
// Use exact receipt IDs as deterministic deduplication keys. No historic backfill or client-selected target.
export function enqueueMessageSql(org,id,reply=false){
 if(!messageId(org)||!messageId(id))throw Error("PUSH_EVENT_INVALID");
 const prefix=reply?"sa-reply:":"sa-msg:",recipient=reply?"m.sender_id":"r.recipient_id",title=reply?replyTitle:messageTitle,available=reply?"r.replied_at":"coalesce(m.scheduled_for,m.created_at)";
 const sql="INSERT OR IGNORE INTO sa_push_outbox(id,organization_id,recipient_id,message_id,title,body,target_path,available_at) SELECT ?||r.id,m.organization_id,"+recipient+",m.id,?,'',?, "+available+" FROM sa_staff_message_receipts r JOIN sa_staff_messages m ON m.organization_id=r.organization_id AND m.id=r.message_id WHERE m.organization_id=? AND "+(reply?"r.id=? AND r.replied_at IS NOT NULL":"m.id=?")+" AND m.deleted_at IS NULL AND "+(reply?"NOT EXISTS(SELECT 1 FROM sa_message_sender_hidden h WHERE h.organization_id=m.organization_id AND h.message_id=m.id AND h.sender_id=m.sender_id)":"r.hidden_at IS NULL")+" AND "+recipient+"<>"+(reply?"r.recipient_id":"''");
 return {sql:sql+(reply?" UNION ALL SELECT 'sa-reply:'||a.id,a.organization_id,m.sender_id,m.id,?,'','/pranesimai?tab=issiusti',a.replied_at FROM "+archivedFrom+" WHERE a.organization_id=? AND a.id=? AND a.retained_reply_text IS NOT NULL AND a.replied_at IS NOT NULL AND coalesce(json_extract(a.retained_push_json,'$.reply_push_status'),'') NOT IN ('sent','failed') AND "+archivedSenderActive:""),args:[prefix,title,reply?"/pranesimai?tab=issiusti":"/pranesimai?tab=gauti",org,id,...(reply?[title,org,id]:[])]};
}
const visible="EXISTS(SELECT 1 FROM sa_staff_messages m JOIN sa_staff_message_receipts r ON r.organization_id=m.organization_id AND r.message_id=m.id WHERE m.organization_id=o.organization_id AND m.id=o.message_id AND m.deleted_at IS NULL AND ((o.id='sa-msg:'||r.id AND r.hidden_at IS NULL AND r.recipient_id=o.recipient_id AND r.read_at IS NULL AND coalesce(m.scheduled_for,m.created_at)<=?) OR (o.id='sa-reply:'||r.id AND m.sender_id=o.recipient_id AND r.replied_at IS NOT NULL AND NOT EXISTS(SELECT 1 FROM sa_message_sender_hidden h WHERE h.organization_id=m.organization_id AND h.message_id=m.id AND h.sender_id=m.sender_id))))";
// Thread events have distinct immutable event IDs, while legacy delivery IDs remain unchanged.
// A read receipt is independent of notification delivery. Keep exact recipient and mailbox visibility guards.
const threadVisible="EXISTS(SELECT 1 FROM sa_message_thread_replies t JOIN sa_staff_message_receipts r ON r.id=t.receipt_id AND r.organization_id=t.organization_id AND r.message_id=t.message_id JOIN sa_staff_messages m ON m.organization_id=t.organization_id AND m.id=t.message_id WHERE o.id='sa-thread:'||t.id AND o.organization_id=t.organization_id AND o.message_id=t.message_id AND m.deleted_at IS NULL AND t.author_id<>o.recipient_id AND ((t.side='sender' AND r.hidden_at IS NULL AND o.recipient_id=r.recipient_id) OR (t.side='recipient' AND o.recipient_id=m.sender_id AND NOT EXISTS(SELECT 1 FROM sa_message_sender_hidden h WHERE h.organization_id=m.organization_id AND h.message_id=m.id AND h.sender_id=m.sender_id))))";
const archivedVisible="EXISTS(SELECT 1 FROM "+archivedFrom+" WHERE a.organization_id=o.organization_id AND a.message_id=o.message_id AND m.sender_id=o.recipient_id AND "+archivedSenderActive+" AND ((o.id='sa-reply:'||a.id AND a.retained_reply_text IS NOT NULL AND a.replied_at IS NOT NULL) OR EXISTS(SELECT 1 FROM json_each(a.retained_thread_json) j WHERE "+archivedThread+" AND o.id='sa-thread:'||json_extract(j.value,'$.id'))))";
// Quick responses are separate from typed replies and use the same validated
// reply notification/deep-link format. Archived receipt responses remain visible
// only to the original sender and only while that sender owns the message.
const answerVisible="(EXISTS(SELECT 1 FROM sa_staff_messages m JOIN sa_staff_message_receipts r ON r.organization_id=m.organization_id AND r.message_id=m.id WHERE o.id='sa-answer:'||r.id AND o.organization_id=m.organization_id AND o.message_id=m.id AND o.recipient_id=m.sender_id AND r.recipient_id<>m.sender_id AND r.response IS NOT NULL AND r.responded_at IS NOT NULL AND m.deleted_at IS NULL AND NOT EXISTS(SELECT 1 FROM sa_message_sender_hidden h WHERE h.organization_id=m.organization_id AND h.message_id=m.id AND h.sender_id=m.sender_id)) OR EXISTS(SELECT 1 FROM "+archivedFrom+" WHERE o.id='sa-answer:'||a.id AND o.organization_id=a.organization_id AND o.message_id=a.message_id AND o.recipient_id=m.sender_id AND a.response IS NOT NULL AND a.responded_at IS NOT NULL AND "+archivedSenderActive+"))";
const deliverable="("+visible+" OR "+threadVisible+" OR "+archivedVisible+" OR "+answerVisible+")";
const scope="p.organization_id=o.organization_id AND p.user_id=o.recipient_id";
const own="(o.id GLOB 'sa-msg:*' OR o.id GLOB 'sa-reply:*' OR o.id GLOB 'sa-thread:*' OR o.id GLOB 'sa-answer:*')";
export async function dispatchMessagePush(db,config,{org=null,message=null,receipt=null,thread=null,answer=null,now=Date.now(),limit=2,send=sendPush}={}){
 if(!config)return {claimed:0,accepted:0};if(org!==null&&!messageId(org)||message!==null&&!messageId(message)||receipt!==null&&!messageId(receipt)||thread!==null&&!messageId(thread)||answer!==null&&!messageId(answer)||!Number.isInteger(limit)||limit<1||limit>8)throw Error("PUSH_SCOPE_INVALID");
 const stamp=new Date(now).toISOString(),where=own+" AND o.status='pending' AND o.available_at<=? AND o.available_at>=? AND "+deliverable+" AND EXISTS(SELECT 1 FROM sa_push_subscriptions p WHERE "+scope+" AND "+ACTIVE_PUSH+" AND "+categoryGate("messages")+")"+(org?" AND o.organization_id=?":"")+(message?" AND o.message_id=?":"")+(receipt?" AND o.id=?":"")+(thread?" AND o.id=?":"")+(answer?" AND o.id=?":"");
 const args=[stamp,new Date(now-86400000).toISOString(),stamp,...(org?[org]:[]),...(message?[message]:[]),...(receipt?["sa-reply:"+receipt]:[]),...(thread?["sa-thread:"+thread]:[]),...(answer?["sa-answer:"+answer]:[])];
 const rows=await db.prepare("SELECT o.id,o.organization_id,o.recipient_id,o.message_id FROM sa_push_outbox o WHERE "+where+" ORDER BY o.available_at,o.id LIMIT ?").bind(...args,limit).all();if(rows.success!==true)throw Error("PUSH_READ_FAILED");
 let claimed=0,accepted=0;
 for(const row of rows.results){
 const c=await writeMailboxStatement(db,db.prepare("UPDATE sa_push_outbox AS o SET status='processing',attempt_count=attempt_count+1,processed_at=? WHERE o.id=? AND o.organization_id=? AND "+where).bind(stamp,row.id,row.organization_id,...args));if(c.success!==true)throw Error("PUSH_CLAIM_FAILED");if(c.meta?.changes!==1)continue;claimed++;
 let n=0,complete=true,errorCode="PUSH_PARTIAL_OR_UNCONFIRMED";
 try{
 const devices=await db.prepare("SELECT p.id,p.endpoint,p.p256dh,p.auth_secret AS auth FROM sa_push_subscriptions p JOIN sa_push_outbox o ON "+scope+" WHERE o.id=? AND o.organization_id=? AND o.status='processing' AND "+deliverable+" AND "+ACTIVE_PUSH+" AND "+categoryGate("messages")+" ORDER BY p.updated_at DESC LIMIT 4").bind(row.id,row.organization_id,stamp).all();if(devices.success!==true||devices.results.length>3)throw Error("PUSH_DEVICE_LIMIT");
 for(const d of devices.results){
 // Check each subscription and receipt immediately before external send.
 const active=await db.prepare("SELECT p.endpoint,p.p256dh,p.auth_secret AS auth FROM sa_push_subscriptions p JOIN sa_push_outbox o ON "+scope+" WHERE p.id=? AND o.id=? AND o.organization_id=? AND o.status='processing' AND "+deliverable+" AND "+ACTIVE_PUSH+" AND "+categoryGate("messages")).bind(d.id,row.id,row.organization_id,stamp).first();if(!active)continue;
 try{let payload;const reply=row.id.startsWith("sa-reply:")||row.id.startsWith("sa-answer:");
 if(row.id.startsWith("sa-thread:")){
  const t=await db.prepare("SELECT t.id,t.receipt_id,t.side FROM sa_message_thread_replies t WHERE t.id=? AND t.organization_id=? AND t.message_id=?").bind(row.id.slice(10),row.organization_id,row.message_id).first()??await db.prepare("SELECT json_extract(j.value,'$.id') AS id,a.id AS receipt_id,'recipient' AS side FROM "+archivedFrom+" JOIN json_each(a.retained_thread_json) j WHERE json_extract(j.value,'$.id')=? AND a.organization_id=? AND a.message_id=? AND m.sender_id=? AND "+archivedSenderActive+" AND "+archivedThread).bind(row.id.slice(10),row.organization_id,row.message_id,row.recipient_id).first();
  if(!t||!messageId(t.receipt_id)||!messageId(t.id)||!["sender","recipient"].includes(t.side))throw Error("PUSH_EVENT_INVALID");
  payload={kind:"message-thread",messageId:row.message_id,receiptId:t.receipt_id,eventId:t.id,tab:t.side==="sender"?"gauti":"issiusti"};
 }else payload={kind:reply?"message-reply":"message",messageId:row.message_id,receiptId:row.id.split(":")[1]};
 const r=await send(active,payload,config);if(r.accepted)n++;else{complete=false;errorCode=pushFailureCode(r.code,"PUSH_PARTIAL_OR_UNCONFIRMED");}if(r.gone)await db.prepare("UPDATE sa_push_subscriptions SET revoked_at=?,updated_at=? WHERE id=? AND organization_id=? AND user_id=? AND endpoint=? AND p256dh=? AND auth_secret=? AND revoked_at IS NULL").bind(stamp,stamp,d.id,row.organization_id,row.recipient_id,active.endpoint,active.p256dh,active.auth).run();}catch{complete=false;}
 }
 }catch{complete=false;}
 if(n)accepted++;
 const result=await writeMailboxStatement(db,db.prepare("UPDATE sa_push_outbox SET status=?,last_error_code=?,processed_at=? WHERE id=? AND organization_id=? AND status='processing'").bind(n?"sent":"failed",complete&&n?null:errorCode,stamp,row.id,row.organization_id));if(result.success!==true)throw Error("PUSH_RESULT_FAILED");
 }
 return {claimed,accepted};
}
// Persist the queue before acknowledging message creation. Dispatch remains optional and bounded.
export async function queueMessagePush(ctx,org,id,reply=false,{dispatch=dispatchMessagePush}={}){
 const config=pushConfig(ctx.env);if(!config)return {queued:false,code:"PUSH_DISABLED"};
 try{
  const q=enqueueMessageSql(org,id,reply),r=await writeMailboxStatement(ctx.env.SA_DB,ctx.env.SA_DB.prepare(q.sql).bind(...q.args));
  if(r.success!==true||!Number.isInteger(r.meta?.changes))throw Error("PUSH_QUEUE_FAILED");
  if(r.meta.changes===0)return {queued:false,code:"PUSH_NO_NEW_EVENT"};
 }catch{console.warn("SA_PUSH_QUEUE_UNCONFIRMED");return {queued:false,code:"PUSH_QUEUE_FAILED"};}
 if(typeof ctx.waitUntil!=="function")return {queued:true,code:"PUSH_WAITUNTIL_UNAVAILABLE"};
 // Start only once; if the request context cannot extend its lifetime, the existing scheduler can drain pending rows.
 try{ctx.waitUntil(Promise.resolve().then(()=>dispatch(ctx.env.SA_DB,config,{org,...(reply?{receipt:id}:{message:id})})).catch(()=>{console.warn("SA_PUSH_EVENT_UNCONFIRMED");}));return {queued:true,code:"PUSH_QUEUED"};}
 catch{return {queued:true,code:"PUSH_WAITUNTIL_UNAVAILABLE"};}
}

export async function queueThreadPush(ctx,org,id,{dispatch=dispatchMessagePush}={}){
 if(!messageId(org)||!messageId(id))throw Error("PUSH_EVENT_INVALID");
 const config=pushConfig(ctx.env);if(!config)return {queued:false,code:"PUSH_DISABLED"};
 try{
  const sql="INSERT OR IGNORE INTO sa_push_outbox(id,organization_id,recipient_id,message_id,title,body,target_path,available_at) SELECT 'sa-thread:'||t.id,t.organization_id,CASE WHEN t.side='sender' THEN r.recipient_id ELSE m.sender_id END,t.message_id,'Gautas atsakymas į ŠA pranešimą','',CASE WHEN t.side='sender' THEN '/pranesimai?tab=gauti' ELSE '/pranesimai?tab=issiusti' END,t.created_at FROM sa_message_thread_replies t JOIN sa_staff_message_receipts r ON r.id=t.receipt_id AND r.organization_id=t.organization_id AND r.message_id=t.message_id JOIN sa_staff_messages m ON m.organization_id=t.organization_id AND m.id=t.message_id WHERE t.organization_id=? AND t.id=? AND m.deleted_at IS NULL AND t.author_id<>CASE WHEN t.side='sender' THEN r.recipient_id ELSE m.sender_id END AND ((t.side='sender' AND r.hidden_at IS NULL) OR (t.side='recipient' AND NOT EXISTS(SELECT 1 FROM sa_message_sender_hidden h WHERE h.organization_id=m.organization_id AND h.message_id=m.id AND h.sender_id=m.sender_id))) UNION ALL SELECT 'sa-thread:'||json_extract(j.value,'$.id'),a.organization_id,m.sender_id,m.id,'Gautas atsakymas į ŠA pranešimą','','/pranesimai?tab=issiusti',json_extract(j.value,'$.created_at') FROM "+archivedFrom+" JOIN json_each(a.retained_thread_json) j WHERE a.organization_id=? AND json_extract(j.value,'$.id')=? AND "+archivedSenderActive+" AND "+archivedThreadQueue;
  const result=await writeMailboxStatement(ctx.env.SA_DB,ctx.env.SA_DB.prepare(sql).bind(org,id,org,id));
  if(result.success!==true||!Number.isInteger(result.meta?.changes))throw Error("PUSH_QUEUE_FAILED");
  if(result.meta.changes===0)return {queued:false,code:"PUSH_NO_NEW_EVENT"};
 }catch{return {queued:false,code:"PUSH_QUEUE_FAILED"};}
 if(typeof ctx.waitUntil!=="function")return {queued:true,code:"PUSH_WAITUNTIL_UNAVAILABLE"};
 try{ctx.waitUntil(Promise.resolve().then(()=>dispatch(ctx.env.SA_DB,config,{org,thread:id})).catch(()=>{console.warn("SA_PUSH_EVENT_UNCONFIRMED");}));return {queued:true,code:"PUSH_QUEUED"};}
 catch{return {queued:true,code:"PUSH_WAITUNTIL_UNAVAILABLE"};}
}

export function dispatchQuickAnswerPush(ctx,org,id,queued,{dispatch=dispatchMessagePush}={}){
 if(!queued)return {queued:false,code:"PUSH_NO_NEW_EVENT"};
 const config=pushConfig(ctx.env);
 if(!config)return {queued:true,code:"PUSH_DISABLED"};
 if(typeof ctx.waitUntil!=="function")return {queued:true,code:"PUSH_WAITUNTIL_UNAVAILABLE"};
 try{ctx.waitUntil(Promise.resolve().then(()=>dispatch(ctx.env.SA_DB,config,{org,answer:id})).catch(()=>{console.warn("SA_QUICK_ANSWER_PUSH_UNCONFIRMED");}));return {queued:true,code:"PUSH_QUEUED"};}
 catch{return {queued:true,code:"PUSH_WAITUNTIL_UNAVAILABLE"};}
}
