import {senderHidden} from "./message-mailbox.mjs";
// One fenced D1 transaction. Only a genuinely new, authorized reply can reopen
// the opposite mailbox. Ordinary restore/purge semantics remain unchanged.
export function newThreadReplyBatch(actor,view,edit,due,v,time){
 const {id,side,requestId,text}=v;
 const sender=side==="sender";if(!sender&&side!=="recipient")throw Error("MESSAGE_SIDE_INVALID");
 const newId="NOT EXISTS(SELECT 1 FROM sa_message_thread_replies z WHERE z.id=?)";
 const live=actor+", live AS MATERIALIZED (SELECT r.id,r.organization_id,r.message_id,r.recipient_id,r.reply_text,m.sender_id,a.userId AS author_id,1+coalesce((SELECT max(t.slot) FROM sa_message_thread_replies t WHERE t.receipt_id=r.id AND t.side='"+side+"'),CASE WHEN '"+side+"'='recipient' AND r.reply_text IS NOT NULL THEN 1 ELSE 0 END) AS slot FROM actor a JOIN sa_staff_message_receipts r ON r.organization_id=a.organizationId JOIN sa_staff_messages m ON m.organization_id=r.organization_id AND m.id=r.message_id WHERE r.id=? AND "+view+" AND "+(sender?edit+" AND m.sender_id=a.userId AND NOT "+senderHidden:"r.recipient_id=a.userId AND r.hidden_at IS NULL")+" AND m.deleted_at IS NULL AND "+due+") ";
 const fresh=live+", fresh AS MATERIALIZED (SELECT * FROM live WHERE slot<=2 AND "+newId+") ";
 const freshArgs=[id,requestId],steps=[];
 if(sender){
  // If the recipient purged its copy, its retained audit is owned by the active
  // sender. Restore only that exact receipt, and only when a new slot exists.
  const archived=actor+", archived AS MATERIALIZED (SELECT r.*,m.sender_id,m.created_at AS original_created_at FROM actor a JOIN sa_staff_messages m ON m.organization_id=a.organizationId AND m.sender_id=a.userId JOIN sa_staff_message_purge_audit r ON r.organization_id=m.organization_id AND r.message_id=m.id WHERE r.id=? AND "+edit+" AND "+view+" AND m.deleted_at IS NULL AND "+due+" AND NOT "+senderHidden+" AND r.recipient_id<>a.userId AND NOT EXISTS(SELECT 1 FROM sa_staff_message_receipts z WHERE z.id=r.id OR (z.organization_id=r.organization_id AND z.message_id=r.message_id AND z.recipient_id=r.recipient_id)) AND json_valid(coalesce(r.retained_thread_json,'[]')) AND json_array_length(coalesce(r.retained_thread_json,'[]'))<=4 AND (SELECT count(*) FROM json_each(r.retained_thread_json) j WHERE json_extract(j.value,'$.side')='sender')<2 AND NOT EXISTS(SELECT 1 FROM json_each(r.retained_thread_json) j WHERE json_extract(j.value,'$.id')=?) AND "+newId+") ";
  steps.push({sql:archived+"INSERT INTO sa_staff_message_receipts(id,organization_id,message_id,recipient_id,read_at,response,responded_at,reply_text,replied_at,hidden_at,created_at) SELECT id,organization_id,message_id,recipient_id,read_at,response,responded_at,retained_reply_text,replied_at,NULL,original_created_at FROM archived",args:[id,requestId,requestId]});
  // Newly restored receipt and archive coexist only within this transaction.
  // Archived replies retain IDs, timestamps, read states and historical slot count.
  const restore=live+", replay AS MATERIALIZED (SELECT q.id AS receipt_id,q.organization_id,q.message_id,CASE json_extract(j.value,'$.side') WHEN 'sender' THEN q.sender_id ELSE q.recipient_id END AS author_id,json_extract(j.value,'$.id') AS id,json_extract(j.value,'$.side') AS side,row_number() OVER(PARTITION BY json_extract(j.value,'$.side') ORDER BY json_extract(j.value,'$.created_at'),json_extract(j.value,'$.id'))+CASE WHEN json_extract(j.value,'$.side')='recipient' AND q.reply_text IS NOT NULL THEN 1 ELSE 0 END AS slot,json_extract(j.value,'$.text') AS text,json_extract(j.value,'$.created_at') AS created_at,json_extract(j.value,'$.read_at') AS read_at FROM live q JOIN sa_staff_message_purge_audit r ON r.id=q.id AND r.organization_id=q.organization_id AND r.message_id=q.message_id AND r.recipient_id=q.recipient_id JOIN json_each(r.retained_thread_json) j WHERE "+newId+" AND NOT EXISTS(SELECT 1 FROM sa_message_thread_replies z WHERE z.receipt_id=q.id)) ";
  steps.push({sql:restore+"INSERT INTO sa_message_thread_replies(id,receipt_id,organization_id,message_id,author_id,side,slot,text,created_at,read_at) SELECT id,receipt_id,organization_id,message_id,author_id,side,slot,text,created_at,read_at FROM replay",args:[id,requestId]});
 }else{
  // Sender trash/permanent marker is removed only for a valid new recipient
  // reply while that recipient still owns a live, unhidden copy.
  steps.push({sql:fresh+"DELETE FROM sa_message_sender_hidden AS h WHERE EXISTS(SELECT 1 FROM fresh q WHERE q.organization_id=h.organization_id AND q.message_id=h.message_id AND q.sender_id=h.sender_id AND q.author_id<>q.sender_id)",args:freshArgs});
 }
 steps.push({sql:fresh+"INSERT INTO sa_message_thread_replies(id,receipt_id,organization_id,message_id,author_id,side,slot,text,created_at) SELECT ?,id,organization_id,message_id,author_id,?,slot,?,? FROM fresh",args:[...freshArgs,requestId,side,text,time]});
 // Match a new reply written in this transaction, not a replay of an old request.
 const justWritten="EXISTS(SELECT 1 FROM sa_message_thread_replies t WHERE t.id=? AND t.receipt_id=q.id AND t.organization_id=q.organization_id AND t.message_id=q.message_id AND t.author_id=q.author_id AND t.side='"+side+"' AND t.created_at=? AND t.text=?)";
 if(sender){
  steps.push({sql:live+"UPDATE sa_staff_message_receipts AS r SET hidden_at=NULL WHERE r.hidden_at IS NOT NULL AND EXISTS(SELECT 1 FROM live q WHERE q.id=r.id AND q.organization_id=r.organization_id AND q.message_id=r.message_id AND q.recipient_id<>q.author_id AND "+justWritten+" AND r.hidden_at<=?)",args:[id,requestId,time,text,time]});
  steps.push({sql:live+"DELETE FROM sa_staff_message_purge_audit AS r WHERE EXISTS(SELECT 1 FROM live q WHERE q.id=r.id AND q.organization_id=r.organization_id AND q.message_id=r.message_id AND q.recipient_id=r.recipient_id AND "+justWritten+")",args:[id,requestId,time,text]});
 }else{
  steps.push({sql:live+"UPDATE sa_staff_message_receipts AS r SET read_at=coalesce(read_at,?) WHERE EXISTS(SELECT 1 FROM live q WHERE q.id=r.id AND q.organization_id=r.organization_id AND q.message_id=r.message_id AND "+justWritten+")",args:[id,time,requestId,time,text]});
 }
 return steps;
}
