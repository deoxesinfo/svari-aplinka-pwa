const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const stamp="strftime('%Y-%m-%dT%H:%M:%fZ','now')";
const actor=`SELECT u.id,m.organization_id,m.role FROM sa_sessions s JOIN sa_users u ON u.id=s.user_id JOIN sa_memberships m ON m.user_id=u.id JOIN sa_account_directory d ON d.organization_id=m.organization_id AND d.user_id=u.id WHERE s.session_token_hash=? AND m.organization_id=? AND m.active=1 AND m.role IN('admin','manager','worker') AND s.revoked_at IS NULL AND s.expires_at>${stamp} AND u.suspended_at IS NULL AND u.deleted_at IS NULL AND d.suspended_at IS NULL AND d.deleted_at IS NULL AND (d.activation_required=0 OR d.activation_completed_at IS NOT NULL) AND (m.role='admin' OR EXISTS(SELECT 1 FROM sa_user_permissions p WHERE p.organization_id=m.organization_id AND p.user_id=u.id AND p.module='messages' AND p.access='edit'))`;
const recipient=`SELECT m.user_id FROM sa_memberships m JOIN sa_users u ON u.id=m.user_id JOIN sa_account_directory d ON d.organization_id=m.organization_id AND d.user_id=u.id WHERE m.organization_id=? AND m.active=1 AND m.role IN('admin','manager','worker') AND u.suspended_at IS NULL AND u.deleted_at IS NULL AND d.suspended_at IS NULL AND d.deleted_at IS NULL AND (d.activation_required=0 OR d.activation_completed_at IS NOT NULL)`;
export const SEND_GUARD_SQL=`WITH actor AS (${actor}), eligible AS (${recipient}) INSERT INTO sa_staff_messages(id,organization_id,sender_id,title,body,kind,scheduled_for) SELECT CASE WHEN EXISTS(SELECT 1 FROM actor) AND (SELECT count(*) FROM eligible WHERE user_id IN(SELECT value FROM json_each(?)))=? THEN ? ELSE NULL END,?,(SELECT id FROM actor),?,?,?,?`;
export const RECEIPT_SQL='INSERT INTO sa_staff_message_receipts(id,organization_id,message_id,recipient_id) VALUES(?,?,?,?)';
export const OUTBOX_SQL="INSERT INTO sa_push_outbox(id,organization_id,recipient_id,message_id,title,body,target_path,available_at) VALUES(?,?,?,?,'Švari Aplinka','Turite naują pranešimą.','/#/pranesimai',?)";
export const REMIND_SQL=`WITH actor AS (${actor}), eligible AS (${recipient}) INSERT INTO sa_message_reminders(id,organization_id,message_id,recipient_id,remind_at) SELECT CASE WHEN EXISTS(SELECT 1 FROM actor a JOIN sa_staff_messages msg ON msg.organization_id=a.organization_id AND (msg.sender_id=a.id OR a.role='admin') JOIN sa_staff_message_receipts r ON r.organization_id=msg.organization_id AND r.message_id=msg.id WHERE msg.id=? AND msg.deleted_at IS NULL AND COALESCE(msg.scheduled_for,msg.created_at)<=${stamp} AND r.recipient_id=? AND r.read_at IS NULL AND r.hidden_at IS NULL AND r.recipient_id IN(SELECT user_id FROM eligible)) AND NOT EXISTS(SELECT 1 FROM sa_message_reminders WHERE organization_id=? AND message_id=? AND recipient_id=? AND remind_at>strftime('%Y-%m-%dT%H:%M:%fZ','now','-30 minutes')) AND (SELECT count(*) FROM sa_message_reminders WHERE organization_id=? AND message_id=? AND recipient_id=? AND remind_at>strftime('%Y-%m-%dT%H:%M:%fZ','now','-24 hours'))<3 THEN ? ELSE NULL END,?,?,?,${stamp}`;
export const REMIND_OUTBOX_SQL="INSERT INTO sa_push_outbox(id,organization_id,recipient_id,message_id,title,body,target_path) VALUES(?,?,?,?,'Švari Aplinka','Turite neperskaitytą pranešimą.','/#/pranesimai')";
export function normalizeMessage(input,now=Date.now()){
 if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).some(k=>!['title','body','kind','recipients','scheduledFor'].includes(k)))return null;
 const {title,body,kind,recipients,scheduledFor}=input;
 const valid=(v,max)=>typeof v==='string'&&v.trim().length>0&&Array.from(v.trim()).length<=max&&!v.includes('\u0000');
 if(!valid(title,120)||!valid(body,2000)||!['info','read','response'].includes(kind)||!Array.isArray(recipients)||recipients.length<1||recipients.length>50||recipients.some(x=>typeof x!=='string'||!UUID.test(x))||new Set(recipients).size!==recipients.length)return null;
 const at=scheduledFor==null?now:typeof scheduledFor==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{3})?Z$/.test(scheduledFor)?Date.parse(scheduledFor):NaN;
 if(!Number.isFinite(at)||at<now-60000||at>now+90*86400000)return null;
 return {title:title.trim(),body:body.trim(),kind,recipients:[...recipients],scheduledFor:new Date(Math.max(at,now)).toISOString()};
}
const fail=(status,code)=>({status,body:{ok:false,code}});
const scope=(org,digest)=>typeof org==='string'&&UUID.test(org)&&typeof digest==='string'&&/^[a-f0-9]{64}$/.test(digest);
/** Internal candidate. Trusted handler must enforce same-origin, bounded JSON and session hash. */
export async function sendMessage(db,enabled,org,digest,input){
 if(enabled!=='true'||!db||typeof db.batch!=='function')return fail(503,'SEND_DISABLED');
 const m=normalizeMessage(input);if(!scope(org,digest)||!m)return fail(400,'INVALID_MESSAGE');
 const id=crypto.randomUUID();
 try{
 const statements=[db.prepare(SEND_GUARD_SQL).bind(digest,org,org,JSON.stringify(m.recipients),m.recipients.length,id,org,m.title,m.body,m.kind,m.scheduledFor)];
 for(const recipient of m.recipients){statements.push(db.prepare(RECEIPT_SQL).bind(crypto.randomUUID(),org,id,recipient));statements.push(db.prepare(OUTBOX_SQL).bind(crypto.randomUUID(),org,recipient,id,m.scheduledFor))}
 const r=await db.batch(statements);if(r.length!==statements.length||r.some(x=>x.success!==true||x.meta?.changes!==1))throw Error('UNCONFIRMED');
 return {status:201,body:{ok:true,id,queued:m.recipients.length,delivered:false}};
 }catch{return {status:503,body:{ok:false,code:'SEND_UNCONFIRMED',reconciliationId:id}}}
}
export async function queueReminder(db,enabled,org,digest,messageId,recipientId){
 if(enabled!=='true'||!db||typeof db.batch!=='function')return fail(503,'REMINDER_DISABLED');
 if(!scope(org,digest)||!UUID.test(messageId)||!UUID.test(recipientId))return fail(400,'INVALID_REMINDER');
 const id=crypto.randomUUID();
 try{
 const r=await db.batch([db.prepare(REMIND_SQL).bind(digest,org,org,messageId,recipientId,org,messageId,recipientId,org,messageId,recipientId,id,org,messageId,recipientId),db.prepare(REMIND_OUTBOX_SQL).bind(crypto.randomUUID(),org,recipientId,messageId)]);
 if(r.length!==2||r.some(x=>x.success!==true||x.meta?.changes!==1))throw Error('UNCONFIRMED');
 return {status:201,body:{ok:true,id,queued:true,delivered:false}};
 }catch{return {status:503,body:{ok:false,code:'REMINDER_UNCONFIRMED',reconciliationId:id}}}
}
