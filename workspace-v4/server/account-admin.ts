import {dispatch} from "../../server/sa-v4-auth.ts";
import {json,cookieValue,sha256} from "../../server/sa-v3-access.ts";
import {CURRENT_ACCESS_SQL} from "../../server/sa-v3-current-access.ts";
import {configuredAuthOrigin,sameOriginPost} from "../../server/security/request-origin.ts";
import {issueManualAccountToken} from "../../server/sa-v3-account-tokens.ts";
import {targetRow} from "./core-target.mjs";
import {prepareAccount,readAccount} from "./account-contract.mjs";
import {ACCOUNT_SELECT,buildAccountBatch,confirmAccountBatch} from "./account-write-sql.mjs";
async function body(r){
 if(r.headers.get("content-type")?.split(";")[0].trim().toLowerCase()!=="application/json"||!r.body)throw Error("ACCOUNT_COMMAND_INVALID");
 const reader=r.body.getReader(),buffer=new Uint8Array(16384);let n=0;
 try{for(;;){const {done,value}=await reader.read();if(done)break;if(n+value.length>buffer.length){await reader.cancel();throw Error("ACCOUNT_COMMAND_INVALID");}buffer.set(value,n);n+=value.length;}return JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(buffer.subarray(0,n)));}
 finally{reader.releaseLock();}
}
// Candidate only: no route, no delivery, no password creation, no non-admin workspace enablement.
export async function accountAdmin(ctx){
 const r=ctx.request,e=ctx.env;
 if(!["GET","POST"].includes(r.method))return json(405,{ok:false,code:"METHOD_NOT_ALLOWED"});
 if(!configuredAuthOrigin(r,e.SA_V4_ORIGIN)||r.method==="POST"&&!sameOriginPost(r))return json(403,{ok:false,code:"ORIGIN_DENIED"});
 const token=cookieValue(r);if(!token)return json(401,{ok:false,code:"LOGIN_REQUIRED"});
 const access=await dispatch({...ctx,request:new Request(r.url,{method:"GET",headers:{cookie:r.headers.get("cookie")||""}})},"access");
 if(access.status!==200)return access;
 const p=await access.json();if(p.ok!==true||p.role!=="admin"||p.permissions?.account!=="edit"||typeof p.organization?.id!=="string"||typeof p.user?.id!=="string")return json(403,{ok:false,code:"ACCOUNT_ACCESS_DENIED"});
 const org=p.organization.id,actor=p.user.id,db=e.SA_DB;
 try{
  if(r.method==="GET"){
   if(new URL(r.url).search)return json(400,{ok:false,code:"ACCOUNT_QUERY_INVALID"});
   const out=await db.prepare(ACCOUNT_SELECT+" ORDER BY u.id LIMIT 501").bind(org).all();
   if(out.success!==true||!Array.isArray(out.results)||out.results.length>500)throw Error("ACCOUNT_LIST_UNCONFIRMED");
   return json(200,{ok:true,accounts:out.results.map(readAccount),deliveryEnabled:false,manualLinksEnabled:e.SA_ACCOUNT_TOKEN_ISSUE_ENABLED==="true",livePermissionsEnabled:e.SA_ACCOUNT_LIVE_PERMISSIONS_ENABLED==="true"});
  }
  let cmd;
  try{cmd=await body(r);if(!cmd||typeof cmd!=="object"||Array.isArray(cmd))throw Error("ACCOUNT_COMMAND_INVALID");}catch{return json(400,{ok:false,code:"ACCOUNT_COMMAND_INVALID"});}
  const person=cmd.action==="prepare"?await targetRow(db,"people",org,cmd.personId):null;
  let target=null;
  if(cmd.action!=="prepare"&&typeof cmd.userId==="string"&&cmd.userId.length<=128){
   const out=await db.prepare(ACCOUNT_SELECT+" AND m.user_id=? LIMIT 2").bind(org,cmd.userId).all();
   if(out.success!==true||!Array.isArray(out.results)||out.results.length>1)throw Error("ACCOUNT_TARGET_UNCONFIRMED");
   if(out.results.length)target=readAccount(out.results[0]);
  }
  if(cmd.action==="invite"||cmd.action==="reset_password"){
   if(Object.keys(cmd).sort().join(",")!=="action,revision,userId"||!target||target.revision!==cmd.revision||target.role==="admin"||target.state!==(cmd.action==="invite"?"pending":"active"))return json(409,{ok:false,code:"ACCOUNT_CONFLICT"});
   const link=await issueManualAccountToken(ctx,org,target.userId,cmd.action,cmd.revision);
   if(!link.ok)return json(409,{ok:false,code:"TOKEN_NOT_ISSUED"});
   const url=new URL(cmd.action==="invite"?"/account/activate":"/account/reset",r.url);url.hash="token="+link.token;
   return json(200,{ok:true,account:target,deliveryEnabled:false,manualLink:url.href,expiresAt:link.expiresAt});
  }
  let plan;
  try{plan=prepareAccount(cmd,{id:actor,org},target,person,{user:crypto.randomUUID(),event:crypto.randomUUID()},new Date().toISOString());}
  catch(err){const code=err instanceof Error&&/^ACCOUNT_[A-Z_]+$/.test(err.message)?err.message:"ACCOUNT_COMMAND_INVALID";return json(["ACCOUNT_CONFLICT","ACCOUNT_DELETED","ACCOUNT_STATE_INVALID"].includes(code)?409:400,{ok:false,code});}
  if(plan.action==="permissions"&&e.SA_ACCOUNT_LIVE_PERMISSIONS_ENABLED==="true")plan={...plan,preserveSessions:true};
  const batch=buildAccountBatch(plan,await sha256(token),CURRENT_ACCESS_SQL);
  const out=await db.batch(batch.map(s=>db.prepare(s.sql).bind(...s.args)));
  const confirmed=confirmAccountBatch(batch,out,plan.action);
  if(confirmed.conflict)return json(409,{ok:false,code:"ACCOUNT_CONFLICT"});
  const item=readAccount(confirmed.row);
  if(item.userId!==plan.user||item.revision!==plan.event||plan.action==="prepare"&&item.state!=="pending")throw Error("ACCOUNT_WRITE_UNCONFIRMED");
  return json(plan.action==="prepare"?201:200,{ok:true,account:item,deliveryEnabled:false});
 }catch{return json(503,{ok:false,code:"ACCOUNT_WRITE_UNCONFIRMED"});}
}
