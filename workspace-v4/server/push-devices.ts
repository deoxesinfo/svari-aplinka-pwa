import {companyInventoryCanNotify} from "../src/lib/inventory-permissions.mjs";
import {inventoryAnyReminderEditSQL} from "./route-permissions.mjs";
import {inventoryStaffEligibilitySQL} from "./inventory-company-scope.mjs";
import {writeMailboxBatch,writeMailboxStatement} from "./mailbox-fence-writer.mjs";
import {dispatch} from "../../server/sa-v4-auth.ts";
import {json,cookieValue,sha256} from "../../server/sa-v3-access.ts";
import {CURRENT_ACCESS_SQL} from "../../server/sa-v3-current-access.ts";
import {sameOriginPost} from "../../server/security/request-origin.ts";
import {staffEligibility,staffPreviewEnabled} from "./staff-preview-guard.ts";
import {validateReminderCommand} from "./ad-reminder-contract.mjs";
import {sendPush,pushFailureCode} from "./web-push.mjs";
import {pushConfig,PUSH_PREFIX,inventoryActivePush,inventoryDeviceOwner} from "./push-common.mjs";
import {vehicleSchemaReady,grantExists} from "./private-vehicles.mjs";
const fail=(s,c)=>json(s,{ok:false,code:c});
async function body(r){if(r.headers.get("content-type")?.split(";")[0].trim()!=="application/json"||!r.body)throw Error("INVALID");const reader=r.body.getReader(),buffer=new Uint8Array(4096);let n=0;try{for(;;){const {done,value}=await reader.read();if(done)break;if(n+value.length>buffer.length){await reader.cancel();throw Error("INVALID")}buffer.set(value,n);n+=value.length;}return JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(buffer.subarray(0,n)));}finally{reader.releaseLock();}}
export async function pushDevices(ctx){
 const r=ctx.request,e=ctx.env;if(!["GET","POST"].includes(r.method)||new URL(r.url).search)return fail(405,"METHOD_NOT_ALLOWED");if(r.method==="POST"&&!sameOriginPost(r))return fail(403,"ORIGIN_DENIED");
 const token=cookieValue(r);if(!token)return fail(401,"LOGIN_REQUIRED");const access=await dispatch({...ctx,request:new Request(r.url,{method:"GET",headers:{cookie:r.headers.get("cookie")||""}})},"access");if(access.status!==200)return access;const a=await access.json();if(a?.ok!==true||!["view","edit"].includes(a.permissions?.messages)&&a.privateVehicles!==true&&!companyInventoryCanNotify(a))return fail(403,"PUSH_ACCESS_DENIED");
 if(a.role!=="admin"){if(!staffPreviewEnabled(ctx))return fail(403,"PUSH_ACCESS_DENIED");const staff=await staffEligibility({...ctx,request:new Request(new URL("/api/workspace/staff-access",r.url),{headers:{cookie:r.headers.get("cookie")||""}})});if(staff.status!==200)return staff;}
 const config=pushConfig(e),db=e.SA_DB,hash=await sha256(token),org=a.organization.id,user=a.user.id;
 try{
 // Disabled mode does not query or write Push tables.
 if(!config)return r.method==="GET"?json(200,{ok:true,enabled:false,registered:false,publicKey:null}):fail(503,"PUSH_DISABLED");
 const ready=await vehicleSchemaReady(db),activePush=inventoryActivePush(ready),deviceOwner=inventoryDeviceOwner(ready);
 const s=await db.prepare("SELECT s.id FROM sa_sessions s JOIN ("+CURRENT_ACCESS_SQL+") a ON a.userId=s.user_id WHERE s.session_token_hash=? AND a.organizationId=? AND a.userId=?").bind(hash,hash,org,user).first();if(!s?.id)return fail(401,"LOGIN_REQUIRED");const device=PUSH_PREFIX+s.id;
 if(r.method==="GET"){const q=await db.prepare("SELECT p.id FROM sa_push_subscriptions p WHERE p.id IN (?,?) AND p.organization_id=? AND p.user_id=? AND "+activePush).bind(device,"sa-device:"+s.id,org,user).first();return json(200,{ok:true,enabled:true,registered:!!q,publicKey:config.publicKey});}
 const raw=await body(r).catch(()=>null);
 if(raw&&raw.action==="test"&&Object.keys(raw).join(",")==="action"){
  const now=new Date().toISOString(),event="sa-test:"+s.id+":"+Math.floor(Date.now()/60000);
  const claim=await writeMailboxStatement(db,db.prepare("INSERT OR IGNORE INTO sa_push_outbox(id,organization_id,recipient_id,title,body,target_path,status,attempt_count,available_at,processed_at) SELECT ?,p.organization_id,p.user_id,'Bandomasis Push','','/paskyra','processing',1,?,? FROM sa_push_subscriptions p WHERE p.id=? AND p.organization_id=? AND p.user_id=? AND "+activePush).bind(event,now,now,device,org,user));
  if(claim.success!==true)return fail(503,"PUSH_TEST_UNCONFIRMED");if(claim.meta?.changes!==1)return fail(409,"PUSH_TEST_DEVICE_OR_RATE_LIMIT");
  let accepted=false,gone=false,errorCode="PUSH_SUBSCRIPTION_UNAVAILABLE";try{const sub=await db.prepare("SELECT p.endpoint,p.p256dh,p.auth_secret AS auth FROM sa_push_subscriptions p WHERE p.id=? AND p.organization_id=? AND p.user_id=? AND "+activePush).bind(device,org,user).first();if(sub){const result=await sendPush(sub,{kind:"test",tag:crypto.randomUUID()},config);accepted=result.accepted;gone=result.gone;errorCode=pushFailureCode(result.code);if(gone){const retired=await db.prepare("UPDATE sa_push_subscriptions SET revoked_at=?,updated_at=? WHERE id=? AND organization_id=? AND user_id=? AND endpoint=? AND p256dh=? AND auth_secret=? AND revoked_at IS NULL").bind(now,now,device,org,user,sub.endpoint,sub.p256dh,sub.auth).run();if(retired.success!==true)throw Error("PUSH_REVOKE_UNCONFIRMED");}}}catch{accepted=false;errorCode="PUSH_TEST_UNCONFIRMED";}
  const result=await writeMailboxStatement(db,db.prepare("UPDATE sa_push_outbox SET status=?,last_error_code=?,processed_at=? WHERE id=? AND organization_id=? AND recipient_id=? AND status='processing'").bind(accepted?"sent":"failed",accepted?null:errorCode,new Date().toISOString(),event,org,user));
  if(result.success!==true||result.meta?.changes!==1)return fail(503,"PUSH_TEST_UNCONFIRMED");return json(200,{ok:true,accepted,gone,errorCode:accepted?null:errorCode,deliveryConfirmed:false});
 }
 let c;const rebind=raw?.action==="rebind";
 try{c=validateReminderCommand(rebind?{...raw,action:"subscribe"}:raw);if(!["subscribe","unsubscribe"].includes(c.action))throw Error("INVALID")}catch{return fail(400,"PUSH_INVALID")}
 const guard="EXISTS(SELECT 1 FROM ("+CURRENT_ACCESS_SQL+") x WHERE x.organizationId=? AND x.userId=? AND (x.role='admin' OR json_extract(x.permissions_json,'$.messages') IN ('view','edit')"+(ready?" OR "+grantExists("x.organizationId","x.userId"):"")+" OR ("+inventoryAnyReminderEditSQL("x.organizationId","x.userId")+" AND "+inventoryStaffEligibilitySQL("x")+")))";
 const auth=[hash,org,user],now=new Date().toISOString();
 // Silent renewal is limited to the exact already-authorized endpoint and keys of this user.
 if(rebind){
  const q=await db.prepare("UPDATE sa_push_subscriptions AS p SET id=?,updated_at=? WHERE p.organization_id=? AND p.user_id=? AND p.endpoint=? AND p.p256dh=? AND p.auth_secret=? AND "+deviceOwner+" AND "+guard+" AND NOT EXISTS(SELECT 1 FROM sa_push_subscriptions other WHERE other.id=? AND other.endpoint<>p.endpoint)").bind(device,now,org,user,c.endpoint,c.p256dh,c.auth,...auth,device).run();
  return q.success===true&&q.meta?.changes===1?json(200,{ok:true}):fail(409,"PUSH_DEVICE_CONFLICT");
 }
 if(c.action==="unsubscribe"){const q=await db.prepare("UPDATE sa_push_subscriptions SET revoked_at=?,updated_at=? WHERE organization_id=? AND user_id=? AND endpoint=? AND id GLOB 'sa-device:*' AND "+guard).bind(now,now,org,user,c.endpoint,...auth).run();return q.success===true?json(200,{ok:true}):fail(503,"PUSH_UNCONFIRMED");}
 // A device endpoint may never be reassigned to another account. Explicit re-subscribe may rotate the same account endpoint.
 const q=await db.prepare("INSERT INTO sa_push_subscriptions(id,organization_id,user_id,endpoint,p256dh,auth_secret,created_at,updated_at,revoked_at) SELECT ?,?,?,?,?,?,?,?,NULL WHERE "+guard+" AND NOT EXISTS(SELECT 1 FROM sa_push_subscriptions p WHERE p.endpoint=? AND (p.organization_id<>? OR p.user_id<>?)) ON CONFLICT(organization_id,user_id,endpoint) DO UPDATE SET id=excluded.id,p256dh=excluded.p256dh,auth_secret=excluded.auth_secret,updated_at=excluded.updated_at,revoked_at=NULL WHERE sa_push_subscriptions.id GLOB 'sa-device:*' ON CONFLICT(id) DO UPDATE SET endpoint=excluded.endpoint,p256dh=excluded.p256dh,auth_secret=excluded.auth_secret,updated_at=excluded.updated_at,revoked_at=NULL WHERE sa_push_subscriptions.organization_id=excluded.organization_id AND sa_push_subscriptions.user_id=excluded.user_id").bind(device,org,user,c.endpoint,c.p256dh,c.auth,now,now,...auth,c.endpoint,org,user).run();
 return q.success===true&&q.meta?.changes===1?json(200,{ok:true}):fail(409,"PUSH_DEVICE_CONFLICT");
 }catch{return fail(503,"PUSH_UNCONFIRMED")}
}
