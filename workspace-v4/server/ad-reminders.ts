import {dispatch} from "../../server/sa-v4-auth.ts";
import {json,cookieValue,sha256} from "../../server/sa-v3-access.ts";
import {CURRENT_ACCESS_SQL} from "../../server/sa-v3-current-access.ts";
import {sameOriginPost} from "../../server/security/request-origin.ts";
import {validateReminderCommand,reminderTransition,validPushKey} from "./ad-reminder-contract.mjs";
const fail=(s,c)=>json(s,{ok:false,code:c});
const guard="EXISTS(SELECT 1 FROM ("+CURRENT_ACCESS_SQL+") a WHERE a.role='admin' AND a.organizationId=? AND a.userId=?)";
async function body(r){if(r.headers.get("content-type")?.split(";")[0].trim()!=="application/json"||!r.body)throw Error("INVALID");const reader=r.body.getReader(),buffer=new Uint8Array(8192);let n=0;try{for(;;){const {done,value}=await reader.read();if(done)break;if(n+value.length>buffer.length){await reader.cancel();throw Error("INVALID")}buffer.set(value,n);n+=value.length;}return JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(buffer.subarray(0,n)));}finally{reader.releaseLock();}}
export async function adReminders(ctx){
 const r=ctx.request,e=ctx.env;if(!["GET","POST"].includes(r.method)||new URL(r.url).search)return fail(405,"METHOD_NOT_ALLOWED");if(r.method==="POST"&&!sameOriginPost(r))return fail(403,"ORIGIN_DENIED");
 const token=cookieValue(r);if(!token)return fail(401,"LOGIN_REQUIRED");const access=await dispatch({...ctx,request:new Request(r.url,{method:"GET",headers:{cookie:r.headers.get("cookie")||""}})},"access");if(access.status!==200)return access;const p=await access.json();if(p?.ok!==true||p.role!=="admin"||p.permissions?.people!=="edit")return fail(403,"ACCESS_DENIED");
 const db=e.SA_DB,org=p.organization.id,user=p.user.id,hash=await sha256(token),auth=[hash,org,user];const enabled=e.SA_PUSH_ENABLED==="true"&&validPushKey(e.SA_PUSH_VAPID_PUBLIC_KEY);
 try{
 const schema=await db.prepare("SELECT version FROM sa_schema_versions WHERE version='0010'").first();if(schema?.version!=="0010")return fail(503,"REMINDER_SCHEMA_NOT_READY");
 if(r.method==="GET"){const q=await db.prepare("SELECT link_id AS id,interval_minutes AS interval,reserve_minutes AS reserve,enabled,last_updated_at AS lastUpdated,next_due_at AS nextDue,notified_at AS notifiedAt,revision FROM sa_ad_reminders WHERE organization_id=? AND user_id=? AND "+guard+" LIMIT 501").bind(org,user,...auth).all();const h=await db.prepare("SELECT link_id AS id,action,created_at AS createdAt FROM sa_ad_reminder_events WHERE organization_id=? AND user_id=? AND "+guard+" ORDER BY created_at DESC LIMIT 100").bind(org,user,...auth).all();if(q.success!==true||h.success!==true||q.results.length>500)return fail(503,"REMINDER_READ_UNCONFIRMED");return json(200,{ok:true,rows:q.results,history:h.results,pushEnabled:enabled,publicKey:enabled?e.SA_PUSH_VAPID_PUBLIC_KEY:null});}
 let c;try{c=validateReminderCommand(await body(r));}catch{return fail(400,"REMINDER_INVALID")}
 if(c.action==="subscribe"||c.action==="unsubscribe"){
 if(c.action==="subscribe"&&!enabled)return fail(503,"PUSH_DISABLED");
 const stmt=c.action==="subscribe"?db.prepare("INSERT INTO sa_ad_push_subscriptions(id,organization_id,user_id,session_hash,endpoint,p256dh,auth,created_at) SELECT ?,?,?,?,?,?,?,? WHERE "+guard+" ON CONFLICT(endpoint) DO UPDATE SET session_hash=excluded.session_hash,p256dh=excluded.p256dh,auth=excluded.auth,created_at=excluded.created_at WHERE sa_ad_push_subscriptions.organization_id=excluded.organization_id AND sa_ad_push_subscriptions.user_id=excluded.user_id").bind(crypto.randomUUID(),org,user,hash,c.endpoint,c.p256dh,c.auth,new Date().toISOString(),...auth):db.prepare("DELETE FROM sa_ad_push_subscriptions WHERE organization_id=? AND user_id=? AND endpoint=? AND "+guard).bind(org,user,c.endpoint,...auth);
 const result=await stmt.run();return result.success===true&&(c.action==="unsubscribe"||result.meta?.changes===1)?json(200,{ok:true}):fail(409,"PUSH_CONFLICT");
 }
 const old=await db.prepare("SELECT * FROM sa_ad_reminders WHERE organization_id=? AND user_id=? AND link_id=? AND "+guard).bind(org,user,c.id,...auth).first();let state;try{state=reminderTransition(old,c,Date.now())}catch{return fail(400,"REMINDER_INVALID")}
 const args=[org,user,c.id,state.interval_minutes,state.reserve_minutes,state.enabled,state.last_updated_at,state.next_due_at,state.revision,state.updated_at];
 const q=db.prepare("INSERT INTO sa_ad_reminders(organization_id,user_id,link_id,interval_minutes,reserve_minutes,enabled,last_updated_at,next_due_at,revision,updated_at) SELECT ?,?,?,?,?,?,?,?,?,? WHERE "+guard+" AND EXISTS(SELECT 1 FROM sa_recruitment_links WHERE organization_id=? AND id=?) ON CONFLICT(organization_id,user_id,link_id) DO UPDATE SET interval_minutes=excluded.interval_minutes,reserve_minutes=excluded.reserve_minutes,enabled=excluded.enabled,last_updated_at=excluded.last_updated_at,next_due_at=excluded.next_due_at,revision=excluded.revision,notified_at=NULL,updated_at=excluded.updated_at WHERE sa_ad_reminders.revision=?").bind(...args,...auth,org,c.id,old?.revision??0);
 const log=db.prepare("INSERT INTO sa_ad_reminder_events(id,organization_id,user_id,link_id,action,created_at) SELECT ?,?,?,?,?,? WHERE changes()=1 AND "+guard+" AND EXISTS(SELECT 1 FROM sa_ad_reminders WHERE organization_id=? AND user_id=? AND link_id=? AND revision=?)").bind(crypto.randomUUID(),org,user,c.id,c.action,state.updated_at,...auth,org,user,c.id,state.revision);
 const out=await db.batch([q,log]);if(out.some(x=>x.success!==true)||out[0].meta?.changes!==1||out[1].meta?.changes!==1)return fail(409,"REMINDER_CONFLICT");
 return json(200,{ok:true,id:c.id});
 }catch{return fail(503,"REMINDER_UNCONFIRMED");}
}
