import {writeMailboxBatch,writeMailboxStatement} from "./mailbox-fence-writer.mjs";
import {dispatch} from "../../server/sa-v4-auth.ts";
import {json,cookieValue,sha256} from "../../server/sa-v3-access.ts";
import {CURRENT_ACCESS_SQL} from "../../server/sa-v3-current-access.ts";
import {sameOriginPost} from "../../server/security/request-origin.ts";
import {staffPreviewEnabled,staffEligibility} from "./staff-preview-guard.ts";
import {queueMessagePush,queueThreadPush,dispatchQuickAnswerPush} from "./message-push.mjs";
import {messagePushFields,THREAD_PUSH_JOIN,THREAD_PUSH_STATUS} from "./message-push-status.mjs";
import {pushFailureCode} from "./web-push.mjs";
import {messageCommand,messageReadQuery} from "./message-contract.mjs";
import {isQuickKind} from "../src/lib/quick-replies.mjs";
import {quickReplyReady} from "../../server/security/quick-reply-schema.mjs";
import {quickAnswerSql,quickAnswerEnqueueSql} from "./quick-answer.mjs";
import {senderHidden,senderPurged,senderTrash,senderMailboxSql,archivedReadSql,recipientPurgeSql,confirmedMailboxIds} from "./message-mailbox.mjs";
const fail=(s:number,code:string)=>json(s,{ok:false,code});
const nowSql="strftime('%Y-%m-%dT%H:%M:%fZ','now')";
const due="coalesce(m.scheduled_for,m.created_at)<="+nowSql;
const view="(a.role='admin' OR json_extract(a.permissions_json,'$.messages') IN ('view','edit'))";
const edit="(a.role='admin' OR json_extract(a.permissions_json,'$.messages')='edit')";
const actor="WITH actor AS (SELECT a.* FROM ("+CURRENT_ACCESS_SQL+") a WHERE a.role='admin' OR EXISTS(SELECT 1 FROM sa_person_accounts pa JOIN sa_people p ON p.organization_id=pa.organization_id AND p.id=pa.person_id WHERE pa.organization_id=a.organizationId AND pa.user_id=a.userId AND p.deleted_at IS NULL AND p.status IN ('aktyvus','atostogos') AND json_extract(p.data_json,'$.role')=CASE a.role WHEN 'worker' THEN 'darbuotojas' WHEN 'manager' THEN 'vadybininkas' END)) ";
const messageColumns=(quick:boolean)=>"m.id,m.organization_id,m.sender_id,m.title,m.body,"+(quick?"CASE WHEN m.kind=\x27response\x27 AND m.response_mode<>\x27agreement\x27 THEN m.response_mode ELSE m.kind END AS kind":"m.kind")+",coalesce(m.scheduled_for,m.created_at) AS scheduled_for,m.created_at";
const rcols="r.id,r.organization_id,r.message_id,r.recipient_id,r.read_at,r.response,r.responded_at,r.reply_text,r.replied_at,r.hidden_at";
// Only administrator outbox receipts; never expose endpoint or keys.
const eligible=" JOIN sa_users u ON u.id=e.user_id JOIN sa_account_directory d ON d.organization_id=e.organization_id AND d.user_id=e.user_id WHERE e.active=1 AND e.role IN ('admin','manager','worker') AND u.deleted_at IS NULL AND u.suspended_at IS NULL AND d.deleted_at IS NULL AND d.suspended_at IS NULL AND (d.activation_required=0 OR d.activation_completed_at IS NOT NULL) AND (SELECT count(*) FROM sa_memberships x WHERE x.user_id=e.user_id)=1";
// Every sender sees their own sent messages; admin may not accidentally treat another sender as its own.
const outbox=(trash:boolean)=>"selected AS (SELECT m.* FROM actor a JOIN sa_staff_messages m ON m.organization_id=a.organizationId WHERE "+edit+" AND m.sender_id=a.userId AND m.deleted_at IS NULL AND "+(trash?senderTrash:"NOT "+senderHidden)+" ORDER BY m.created_at DESC,m.id DESC LIMIT 100) ";
const threadSelect="SELECT t.receipt_id,t.id,t.side,t.text,t.created_at,t.read_at,CASE WHEN a.role='admin' OR t.author_id=a.userId THEN "+THREAD_PUSH_STATUS+" ELSE NULL END AS push_status,CASE WHEN a.role='admin' OR t.author_id=a.userId THEN tp.last_error_code ELSE NULL END AS push_code FROM actor a JOIN sa_staff_message_receipts r ON r.organization_id=a.organizationId JOIN sa_staff_messages m ON m.organization_id=r.organization_id AND m.id=r.message_id JOIN sa_message_thread_replies t ON t.receipt_id=r.id AND t.organization_id=r.organization_id AND t.message_id=r.message_id"+THREAD_PUSH_JOIN;
const recipientAllowed=" AND (a.role='admin' OR e.role='admin' OR (EXISTS(SELECT 1 FROM sa_user_permissions ep WHERE ep.organization_id=e.organization_id AND ep.user_id=e.user_id AND ep.module='messages' AND ep.access IN ('view','edit')) AND EXISTS(SELECT 1 FROM sa_person_accounts pa JOIN sa_people pp ON pp.organization_id=pa.organization_id AND pp.id=pa.person_id WHERE pa.organization_id=e.organization_id AND pa.user_id=e.user_id AND pp.deleted_at IS NULL AND pp.status IN ('aktyvus','atostogos') AND json_extract(pp.data_json,'$.role')=CASE e.role WHEN 'worker' THEN 'darbuotojas' WHEN 'manager' THEN 'vadybininkas' END)))";
async function boundedBody(request:Request){
 if(request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase()!=="application/json"||!request.body)throw Error("MESSAGE_INVALID");
 const reader=request.body.getReader(),buffer=new Uint8Array(16384);let n=0;
 try{for(;;){const {done,value}=await reader.read();if(done)break;if(n+value.length>buffer.length){await reader.cancel();throw Error("MESSAGE_INVALID");}buffer.set(value,n);n+=value.length;}}finally{reader.releaseLock();}
 return JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(buffer.subarray(0,n)));
}
export async function messages(ctx:any){
 const request=ctx.request,token=cookieValue(request);
 if(!["GET","POST"].includes(request.method))return fail(405,"METHOD_NOT_ALLOWED");
 if(!token)return fail(401,"LOGIN_REQUIRED");
 if(request.method==="POST"&&!sameOriginPost(request))return fail(403,"ORIGIN_DENIED");
 let stage="access";
 try{
 const access=await dispatch({...ctx,request:new Request(request.url,{method:"GET",headers:{cookie:request.headers.get("cookie")||""}})},"access");if(access.status!==200)return access;
 const p=await access.json(),admin=p.role==="admin",canEdit=admin||p.permissions?.messages==="edit";
 if(p?.ok!==true||!["admin","worker","manager"].includes(p.role)||!["view","edit"].includes(p.permissions?.messages)||!admin&&!staffPreviewEnabled(ctx))return fail(403,"MESSAGE_ACCESS_DENIED");
 if(!admin){const staff=await staffEligibility({...ctx,request:new Request(new URL("/api/workspace/staff-access",request.url),{headers:{cookie:request.headers.get("cookie")||""}})});if(staff.status!==200)return staff;}
 const org=p.organization.id,hash=await sha256(token),db=ctx.env.SA_DB;
 const quick=await quickReplyReady(db),mcols=messageColumns(quick);
 const ok=(v:any)=>json(200,{ok:true,organizationId:org,...v});
 const stmt=(sql:string,args:any[]=[])=>db.prepare(sql).bind(hash,...args);
 const rows=async(sql:string,args:any[]=[],cap=1000)=>{const r=await stmt(sql,args).all();if(r.success!==true||!Array.isArray(r.results)||r.results.length>cap)throw Error("MESSAGE_READ_UNCONFIRMED");return r.results;};
 // Read replies independently from base receipts; no correlated JSON aggregate on the inbox.
 const threads=async(ids:string[],sent:boolean)=>{
  const map=new Map<string,any[]>();if(!ids.length)return map;
  const scope=sent?edit+" AND m.sender_id=a.userId":"r.recipient_id=a.userId AND "+view+" AND "+due;
  for(let i=0;i<ids.length;i+=250){
   const list=await rows(actor+threadSelect+" WHERE "+scope+" AND m.deleted_at IS NULL AND r.id IN (SELECT value FROM json_each(?)) ORDER BY t.created_at,t.id LIMIT 1001",[JSON.stringify(ids.slice(i,i+250))],1000);
   for(const {receipt_id,...t} of list){const group=map.get(receipt_id)??[];group.push({...t,push_code:t.push_code?pushFailureCode(t.push_code):null});map.set(receipt_id,group);}
  }
  return map;
 };
 if(request.method==="GET"){
  stage="read";
  let q;try{q=messageReadQuery([...new URL(request.url).searchParams.entries()]);}catch{return fail(400,"MESSAGE_QUERY_INVALID");}
  if(q.action==="unread_count"){
   const found=await rows(actor+"SELECT count(*) AS count FROM actor a JOIN sa_staff_message_receipts r ON r.organization_id=a.organizationId AND r.recipient_id=a.userId JOIN sa_staff_messages m ON m.organization_id=r.organization_id AND m.id=r.message_id WHERE "+view+" AND "+due+" AND m.deleted_at IS NULL AND r.hidden_at IS NULL AND r.read_at IS NULL",[],1);
   const count=found[0]?.count;if(!Number.isSafeInteger(count)||count<0)return fail(503,"MESSAGE_COUNT_UNCONFIRMED");
   return ok({count});
  }
  if(q.action==="recipients"){
   if(!canEdit)return fail(403,"MESSAGE_EDIT_DENIED");
   stage="recipients";
   return ok({quickRepliesAvailable:quick,items:await rows(actor+"SELECT e.user_id AS userId,u.display_name AS name,e.role FROM actor a JOIN sa_memberships e ON e.organization_id=a.organizationId"+eligible+recipientAllowed+" AND "+edit+" ORDER BY e.role,u.display_name,e.user_id LIMIT 1001")});
  }
  if(q.action==="participants"){
   const sql=actor+", visible AS (SELECT m.id,m.organization_id,m.sender_id,CASE WHEN m.sender_id=a.userId AND NOT "+senderPurged+" THEN 1 ELSE 0 END AS own_sent FROM actor a JOIN sa_staff_messages m ON m.organization_id=a.organizationId WHERE "+view+" AND m.deleted_at IS NULL AND ((m.sender_id=a.userId AND NOT "+senderPurged+") OR ("+due+" AND EXISTS(SELECT 1 FROM sa_staff_message_receipts mine WHERE mine.organization_id=m.organization_id AND mine.message_id=m.id AND mine.recipient_id=a.userId)))), parties AS (SELECT sender_id AS uid,organization_id FROM visible UNION SELECT r.recipient_id,r.organization_id FROM visible v JOIN sa_staff_message_receipts r ON r.organization_id=v.organization_id AND r.message_id=v.id JOIN actor a ON a.organizationId=v.organization_id WHERE v.own_sent=1 OR r.recipient_id=a.userId UNION SELECT r.recipient_id,r.organization_id FROM visible v JOIN sa_staff_message_purge_audit r ON r.organization_id=v.organization_id AND r.message_id=v.id JOIN actor a ON a.organizationId=v.organization_id AND v.own_sent=1) SELECT parties.uid AS userId,coalesce(u.display_name,'Paskyra '||substr(parties.uid,1,8)) AS name,coalesce(e.role,'neaktyvi') AS role FROM parties LEFT JOIN sa_users u ON u.id=parties.uid LEFT JOIN sa_memberships e ON e.organization_id=parties.organization_id AND e.user_id=parties.uid ORDER BY name,userId LIMIT 1001";
   return ok({items:await rows(sql)});
  }
  if(q.action==="outbox"){
   if(!canEdit)return fail(403,"MESSAGE_EDIT_DENIED");
   stage="outbox";
   const prefix=actor+", "+outbox(q.view==="trash");
   const result=await db.batch([
    stmt(prefix+"SELECT "+mcols+" FROM selected m ORDER BY m.created_at DESC,m.id DESC"),
    stmt(prefix+"SELECT "+rcols+",NULL AS purged_at,"+messagePushFields()+","+messagePushFields(true)+" FROM selected m JOIN sa_staff_message_receipts r ON r.organization_id=m.organization_id AND r.message_id=m.id LEFT JOIN sa_push_outbox o ON o.id='sa-msg:'||r.id AND o.organization_id=r.organization_id AND o.recipient_id=r.recipient_id AND o.message_id=m.id LEFT JOIN sa_push_outbox rp ON rp.id='sa-reply:'||r.id AND rp.organization_id=r.organization_id AND rp.recipient_id=m.sender_id AND rp.message_id=m.id LIMIT 5001"),
    stmt(prefix+"SELECT r.id,r.organization_id,r.message_id,r.recipient_id,r.read_at,r.response,r.responded_at,r.retained_reply_text AS reply_text,r.replied_at,NULL AS hidden_at,r.purged_at,(SELECT json_group_array(json(CASE WHEN tp.id IS NOT NULL THEN json_set(j.value,'$.push_status',tp.status,'$.push_code',tp.last_error_code) ELSE j.value END)) FROM json_each(r.retained_thread_json) j LEFT JOIN sa_push_outbox tp ON tp.id='sa-thread:'||json_extract(j.value,'$.id') AND tp.organization_id=r.organization_id AND tp.message_id=r.message_id AND tp.recipient_id=m.sender_id) AS retained_thread_json,r.retained_push_json,rp.status AS live_reply_push_status,rp.last_error_code AS live_reply_push_code FROM selected m JOIN sa_staff_message_purge_audit r ON r.organization_id=m.organization_id AND r.message_id=m.id LEFT JOIN sa_push_outbox rp ON rp.id='sa-reply:'||r.id AND rp.organization_id=r.organization_id AND rp.message_id=r.message_id AND rp.recipient_id=m.sender_id LIMIT 5001")]);
   if(!Array.isArray(result)||result.length!==3||result.some((r:any)=>r?.success!==true||!Array.isArray(r.results))||result[0].results.length>100||result[1].results.length+result[2].results.length>5000)throw Error("MESSAGE_READ_UNCONFIRMED");
   stage="threads";
   const threadMap=await threads(result[1].results.map((r:any)=>r.id),true);
   const receipts=result[1].results.map((r:any)=>({...r,thread_replies:threadMap.get(r.id)??[],push_code:r.push_code?pushFailureCode(r.push_code):null,reply_push_code:r.reply_push_code?pushFailureCode(r.reply_push_code):null}));const archived=result[2].results.map(({retained_thread_json,retained_push_json,live_reply_push_status,live_reply_push_code,...r}:any)=>{const thread=retained_thread_json?JSON.parse(retained_thread_json):[];const push=retained_push_json?JSON.parse(retained_push_json):{};if(!Array.isArray(thread)||thread.length>4)throw Error("MESSAGE_ARCHIVE_INVALID");const replyCode=live_reply_push_status?live_reply_push_code:push.reply_push_code;return {...r,push_status:push.push_status,push_code:push.push_code?pushFailureCode(push.push_code):null,reply_push_status:live_reply_push_status??push.reply_push_status,reply_push_code:replyCode?pushFailureCode(replyCode):null,thread_replies:thread.map((t:any)=>({...t,push_status:admin||t.side==="sender"?t.push_status:null,push_code:(admin||t.side==="sender")&&t.push_code?pushFailureCode(t.push_code):null}))};});return ok({messages:result[0].results,receipts:[...receipts,...archived]});
  }
  const sql=actor+"SELECT "+mcols+",r.id AS receipt_id,r.recipient_id,r.read_at,r.response,r.responded_at,r.reply_text,r.replied_at,r.hidden_at,CASE WHEN "+senderPurged+" THEN 1 ELSE 0 END AS sender_purged FROM actor a JOIN sa_staff_message_receipts r ON r.organization_id=a.organizationId AND r.recipient_id=a.userId JOIN sa_staff_messages m ON m.organization_id=r.organization_id AND m.id=r.message_id WHERE "+view+" AND m.deleted_at IS NULL AND "+due+" AND r.hidden_at IS "+(q.view==="trash"?"NOT NULL":"NULL")+" ORDER BY coalesce(m.scheduled_for,m.created_at) DESC,m.id DESC LIMIT 1001";
  stage="inbox";
  const list=await rows(sql);
  stage="threads";
  const threadMap=await threads(list.map((r:any)=>r.receipt_id),false);
  return ok({items:list.map((r:any)=>({message:{id:r.id,organization_id:r.organization_id,sender_id:r.sender_id,title:r.title,body:r.body,kind:r.kind,scheduled_for:r.scheduled_for,created_at:r.created_at},receipt:{id:r.receipt_id,organization_id:r.organization_id,message_id:r.id,recipient_id:r.recipient_id,read_at:r.read_at,response:r.response,responded_at:r.responded_at,reply_text:r.reply_text,replied_at:r.replied_at,hidden_at:r.hidden_at,sender_purged:Boolean(r.sender_purged),thread_replies:threadMap.get(r.receipt_id)??[]}}))});
 }
 stage="write";
 if(new URL(request.url).search)return fail(400,"MESSAGE_QUERY_INVALID");
 let v;try{v=messageCommand(await boundedBody(request));}catch{return fail(400,"MESSAGE_INVALID");}
 if(v.action==="send"){
  if(!canEdit)return fail(403,"MESSAGE_EDIT_DENIED");
  if(isQuickKind(v.kind)&&!quick)return fail(503,"QUICK_REPLY_SCHEMA_REQUIRED");
  const storedKind=isQuickKind(v.kind)?"response":v.kind,mode=isQuickKind(v.kind)?v.kind:"agreement";
  // The same request id is accepted only if the stored message and entire recipient set match.
  const prior=await rows(actor+"SELECT "+mcols+" FROM actor a JOIN sa_staff_messages m ON m.organization_id=a.organizationId AND m.sender_id=a.userId WHERE "+edit+" AND m.id=? AND m.deleted_at IS NULL",[v.requestId],1);
  if(prior.length){
   const m=prior[0],rs=await rows(actor+", own_message AS (SELECT m.* FROM actor a JOIN sa_staff_messages m ON m.organization_id=a.organizationId AND m.sender_id=a.userId WHERE "+edit+" AND m.id=? AND NOT "+senderPurged+") SELECT r.recipient_id FROM own_message m JOIN sa_staff_message_receipts r ON r.organization_id=m.organization_id AND r.message_id=m.id UNION SELECT r.recipient_id FROM own_message m JOIN sa_staff_message_purge_audit r ON r.organization_id=m.organization_id AND r.message_id=m.id",[v.requestId],50);
   if(m.title!==v.title||m.body!==v.body||m.kind!==v.kind||(v.sendAt!==null&&m.scheduled_for!==v.sendAt)||JSON.stringify(rs.map((r:any)=>r.recipient_id).sort())!==JSON.stringify([...v.recipients].sort()))return fail(409,"MESSAGE_REPLAY_CONFLICT");
   return ok({id:v.requestId,replayed:true});
  }
  const now=new Date(),date=v.sendAt??now.toISOString(),ms=Date.parse(date);
  if(ms<now.getTime()-60000||ms>now.getTime()+90*86400000)return fail(400,"MESSAGE_SCHEDULE_INVALID");
  const recipients=JSON.stringify(v.recipients),pairs=JSON.stringify(v.recipients.map((id:string)=>({id:crypto.randomUUID(),recipient:id})));
  const insert=actor+"INSERT INTO sa_staff_messages(id,organization_id,sender_id,title,body,kind,scheduled_for,created_at"+(quick?",response_mode":"")+") SELECT ?,a.organizationId,a.userId,?,?,?,?,?"+(quick?",?":"")+" FROM actor a WHERE "+edit+" AND (SELECT count(*) FROM sa_memberships e"+eligible+recipientAllowed+" AND e.organization_id=a.organizationId AND e.user_id IN (SELECT value FROM json_each(?)))=?";
  const receipts=actor+"INSERT INTO sa_staff_message_receipts(id,organization_id,message_id,recipient_id,created_at) SELECT json_extract(j.value,'$.id'),a.organizationId,m.id,json_extract(j.value,'$.recipient'),? FROM actor a JOIN sa_staff_messages m ON m.organization_id=a.organizationId AND m.sender_id=a.userId AND m.id=? AND m.created_at=? CROSS JOIN json_each(?) j WHERE "+edit+" AND NOT EXISTS(SELECT 1 FROM sa_staff_message_receipts old WHERE old.organization_id=m.organization_id AND old.message_id=m.id) AND NOT EXISTS(SELECT 1 FROM sa_staff_message_purge_audit old WHERE old.organization_id=m.organization_id AND old.message_id=m.id)";
  const out=await writeMailboxBatch(db,[stmt(insert,[v.requestId,v.title,v.body,storedKind,date,now.toISOString(),...(quick?[mode]:[]),recipients,v.recipients.length]),stmt(receipts,[now.toISOString(),v.requestId,now.toISOString(),pairs])]);
  if(!Array.isArray(out)||out.length!==2||out.some((r:any)=>r.success!==true)||out[0].meta?.changes!==1||out[1].meta?.changes!==v.recipients.length)return fail(409,"MESSAGE_SEND_UNCONFIRMED");
  const push=await queueMessagePush(ctx,org,v.requestId);
  return ok({id:v.requestId,push});
 }
 if(["hide_sent","restore_sent","purge_sent"].includes(v.action)){
  if(!canEdit)return fail(403,"MESSAGE_EDIT_DENIED");
  const q=senderMailboxSql(actor,edit,due,v.action,v.ids,new Date().toISOString());
  const result=await writeMailboxStatement(db,stmt(q.sql+(v.action==="purge_sent"?" RETURNING message_id":""),q.args));
  if(result.success!==true)return fail(409,"MESSAGE_STATE_CONFLICT");
  if(v.action==="hide_sent"){
   const confirmed=await rows(actor+"SELECT h.message_id AS id FROM actor a JOIN sa_message_sender_hidden h ON h.organization_id=a.organizationId AND h.sender_id=a.userId WHERE "+edit+" AND h.purged_at IS NULL AND h.message_id IN (SELECT value FROM json_each(?))",[JSON.stringify(v.ids)],100);
   if(confirmed.length!==v.ids.length)return fail(409,"MESSAGE_STATE_CONFLICT");
  }else if(v.action==="purge_sent"?!confirmedMailboxIds(result,v.ids,"message_id"):result.meta?.changes!==v.ids.length)return fail(409,"MESSAGE_STATE_CONFLICT");
  return ok({ids:v.ids});
 }
 if(v.action==="thread_reply"||v.action==="thread_read"){
  const side=v.side,other=side==="sender"?"recipient":"sender";
  // The requested side selects a fixed predicate only; authenticated actor owns that side.
  const party=side==="sender"?edit+" AND a.userId=m.sender_id AND NOT "+senderHidden:"a.userId=r.recipient_id AND r.hidden_at IS NULL"+(v.action==="thread_reply"?" AND NOT "+senderPurged:"");
  const thread=actor+", thread AS (SELECT r.id,r.organization_id,r.message_id,r.recipient_id,r.reply_text,a.userId AS author_id FROM actor a JOIN sa_staff_message_receipts r ON r.organization_id=a.organizationId JOIN sa_staff_messages m ON m.organization_id=r.organization_id AND m.id=r.message_id WHERE r.id=? AND "+view+" AND "+party+" AND m.deleted_at IS NULL AND "+due+") ";
  if(v.action==="thread_read"){
   const ids=JSON.stringify(v.ids);
   const result=await writeMailboxStatement(db,stmt(thread+", targets AS (SELECT t.id FROM thread q JOIN sa_message_thread_replies t ON t.receipt_id=q.id AND t.organization_id=q.organization_id AND t.message_id=q.message_id WHERE t.side=? AND t.id IN (SELECT value FROM json_each(?))) UPDATE sa_message_thread_replies SET read_at=coalesce(read_at,?) WHERE id IN (SELECT id FROM targets) AND (SELECT count(*) FROM targets)=?",[v.id,other,ids,new Date().toISOString(),v.ids.length]));
   if(result.success!==true)return fail(409,"MESSAGE_STATE_CONFLICT");
   const found=await rows(thread+"SELECT t.id FROM thread q JOIN sa_message_thread_replies t ON t.receipt_id=q.id AND t.organization_id=q.organization_id AND t.message_id=q.message_id WHERE t.side=? AND t.read_at IS NOT NULL AND t.id IN (SELECT value FROM json_each(?))",[v.id,other,JSON.stringify(v.ids)],4);
   if(found.length!==v.ids.length){if(side!=="sender"||found.length!==0)return fail(409,"MESSAGE_STATE_CONFLICT");const q=archivedReadSql(actor,edit,due,v.id,v.ids,new Date().toISOString());const archived=await writeMailboxStatement(db,stmt(q.sql,q.args));if(archived.success!==true||archived.meta?.changes!==1)return fail(409,"MESSAGE_STATE_CONFLICT");}
   return ok({id:v.id});
  }
  const time=new Date().toISOString();
  const insert=thread+", candidate AS (SELECT q.*,1+coalesce((SELECT max(t.slot) FROM sa_message_thread_replies t WHERE t.receipt_id=q.id AND t.side=?),CASE WHEN ?='recipient' AND q.reply_text IS NOT NULL THEN 1 ELSE 0 END) AS slot FROM thread q) INSERT OR IGNORE INTO sa_message_thread_replies(id,receipt_id,organization_id,message_id,author_id,side,slot,text,created_at) SELECT ?,id,organization_id,message_id,author_id,?,slot,?,? FROM candidate WHERE slot<=2";
  const result=await writeMailboxStatement(db,stmt(insert,[v.id,side,side,v.requestId,side,v.text,time]));
  if(result.success!==true)return fail(409,"MESSAGE_STATE_CONFLICT");
  const saved=await rows(thread+"SELECT t.id,t.text,t.side FROM thread q JOIN sa_message_thread_replies t ON t.receipt_id=q.id AND t.organization_id=q.organization_id AND t.message_id=q.message_id AND t.author_id=q.author_id WHERE t.id=?",[v.id,v.requestId],1);
  if(saved.length!==1||saved[0].text!==v.text||saved[0].side!==side)return fail(409,"MESSAGE_STATE_CONFLICT");
  // Preserve the original read confirmation and never send a duplicate Push for a replay.
  if(side==="recipient"){
   const read=await writeMailboxStatement(db,stmt(thread+"UPDATE sa_staff_message_receipts SET read_at=coalesce(read_at,?) WHERE id IN (SELECT id FROM thread)",[v.id,time]));
   if(read.success!==true)return fail(409,"MESSAGE_STATE_CONFLICT");
  }
  const push=await queueThreadPush(ctx,org,v.requestId);
  return ok({id:v.id,push});
 }
 if(["hide","purge"].includes(v.action)&&!canEdit)return fail(403,"MESSAGE_EDIT_DENIED");
 const permission=["hide","purge"].includes(v.action)?edit:view;
 const own="r.id=? AND EXISTS(SELECT 1 FROM actor a WHERE a.organizationId=r.organization_id AND a.userId=r.recipient_id AND "+permission+") AND EXISTS(SELECT 1 FROM sa_staff_messages m WHERE m.organization_id=r.organization_id AND m.id=r.message_id AND m.deleted_at IS NULL AND "+due+")";
 const time=new Date().toISOString();
 if(v.action==="quick_answer"){
  if(!quick)return fail(503,"QUICK_REPLY_SCHEMA_REQUIRED");
  const q=quickAnswerSql(actor,view,due,v.id,v.kind,v.answer,time);
  const event=quickAnswerEnqueueSql(actor,view,org,v.id,v.kind,v.answer,time);
  const result=await writeMailboxBatch(db,[stmt(q.sql,q.args),stmt(event.sql,event.args)]);
  if(!confirmedMailboxIds(result[0],[v.id]))return fail(409,"MESSAGE_STATE_CONFLICT");
  const push=dispatchQuickAnswerPush(ctx,org,v.id,result[1].meta?.changes===1);
  return ok({id:v.id,push});
 }
 if(v.action==="purge"||v.action==="purge_received"){
  if(!canEdit)return fail(403,"MESSAGE_EDIT_DENIED");
  stage="purge";
  const ids=v.action==="purge"?[v.id]:v.ids;
  const queries=recipientPurgeSql(actor,edit,due,ids,time);
  const out=await writeMailboxBatch(db,queries.map(q=>stmt(q.sql,q.args)));
  if(!Array.isArray(out)||out.length!==2||out.some(r=>!confirmedMailboxIds(r,ids)))return fail(409,"MESSAGE_PURGE_UNCONFIRMED");
  return ok(v.action==="purge"?{id:v.id}:{ids});
 }
 let set:string,extra:string,args:any[];
 if(v.action==="ack"){set="read_at=coalesce(read_at,?)";args=[time];extra=" AND r.hidden_at IS NULL";if(v.response!==null){set+=",response=?,responded_at=?";args.push(v.response,time);extra+=" AND r.response IS NULL AND EXISTS(SELECT 1 FROM sa_staff_messages m WHERE m.organization_id=r.organization_id AND m.id=r.message_id AND m.kind='response'"+(quick?" AND m.response_mode='agreement'":"")+")";}}
 else if(v.action==="reply"){set="reply_text=?,replied_at=?,read_at=coalesce(read_at,?)";args=[v.text,time,time];extra=" AND r.hidden_at IS NULL AND r.reply_text IS NULL AND NOT EXISTS(SELECT 1 FROM sa_message_thread_replies t WHERE t.receipt_id=r.id AND t.side='recipient') AND NOT EXISTS(SELECT 1 FROM sa_message_sender_hidden h WHERE h.organization_id=r.organization_id AND h.message_id=r.message_id AND h.purged_at IS NOT NULL)";}
 else{set=v.hide?"hidden_at=?":"hidden_at=NULL";args=v.hide?[time]:[];extra=" AND r.hidden_at IS "+(v.hide?"NULL":"NOT NULL");}
 const result=await writeMailboxStatement(db,stmt(actor+"UPDATE sa_staff_message_receipts AS r SET "+set+" WHERE "+own+extra,[...args,v.id]));
 if(result.success!==true||result.meta?.changes!==1)return fail(409,"MESSAGE_STATE_CONFLICT");if(v.action==="reply"){const push=await queueMessagePush(ctx,org,v.id,true);return ok({id:v.id,push});}return ok({id:v.id});
 }catch{return fail(503,"MESSAGE_"+stage.toUpperCase()+"_UNCONFIRMED");}
}
