import {json,cookieValue,sha256} from "../../server/sa-v3-access.ts";
import {CURRENT_ACCESS_SQL} from "../../server/sa-v3-current-access.ts";
import {sameOriginPost} from "../../server/security/request-origin.ts";
import {reserveLoginBudget} from "../../server/security/login-throttle.ts";
import {verifyPassword,hashNewPassword,validNewPassword} from "../../server/security/password-kdf.ts";
import {newSessionMaterial,sessionCookie} from "../../server/security/session-material.ts";
const fail=(s:number,code:string)=>json(s,{ok:false,code});
export async function selfPassword(ctx:any){
 const r:Request=ctx.request;if(r.method!=="POST")return fail(405,"METHOD_NOT_ALLOWED");if(!sameOriginPost(r)||new URL(r.url).search)return fail(403,"ORIGIN_DENIED");
 const token=cookieValue(r);if(!token)return fail(401,"LOGIN_REQUIRED");if(r.headers.get("content-type")?.split(";")[0]!=="application/json"||!r.body)return fail(400,"INVALID");
 let c:any;try{const reader=r.body.getReader(),buffer=new Uint8Array(4096);let n=0;try{for(;;){const {done,value}=await reader.read();if(done)break;if(n+value.length>buffer.length){await reader.cancel();return fail(400,"INVALID");}buffer.set(value,n);n+=value.length;}c=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(buffer.subarray(0,n)));}finally{reader.releaseLock();}}catch{return fail(400,"INVALID");}
 if(!c||Object.keys(c).sort().join(",")!=="current,password"||typeof c.current!=="string"||!c.current||new TextEncoder().encode(c.current).length>1024||!validNewPassword(c.password)||c.current===c.password)return fail(400,"INVALID");
 const db=ctx.env.SA_DB;
 try{
  const hash=await sha256(token),actor=await db.prepare(CURRENT_ACCESS_SQL).bind(hash).first();if(!actor)return fail(401,"LOGIN_REQUIRED");if(actor.email==="cloudflare-admin@sa.invalid")return fail(403,"ACCESS_DENIED");
  const budget=await reserveLoginBudget(db,ctx.env.SA_LOGIN_RATE_SECRET,r.headers.get("cf-connecting-ip")||"",actor.email.trim().toLowerCase());if(!budget.allowed)return fail(budget.status,"TRY_LATER");
  const credential=await db.prepare("SELECT password_hash,password_algorithm FROM sa_users WHERE id=?").bind(actor.userId).first();if(!credential||!await verifyPassword(c.current,credential.password_algorithm,credential.password_hash))return fail(403,"INVALID_CREDENTIALS");
  const next=await hashNewPassword(c.password),session=await newSessionMaterial(),event=crypto.randomUUID(),org=actor.organizationId,user=actor.userId;
  // Atomically recheck active identity and unchanged old credential; gate every mutation on the audit receipt.
  const gate="EXISTS(SELECT 1 FROM sa_activity_log l WHERE l.id=? AND l.organization_id=? AND l.actor_id=? AND l.subject_id=? AND l.action='account.self_password')";
  const args=[event,org,user,user];
  const out=await db.batch([
   db.prepare("INSERT INTO sa_activity_log(id,organization_id,actor_id,action,subject_type,subject_id,details_json) SELECT ?,?,?,'account.self_password','account',?,'{}' WHERE EXISTS(SELECT 1 FROM ("+CURRENT_ACCESS_SQL+") a JOIN sa_users u ON u.id=a.userId WHERE a.userId=? AND a.organizationId=? AND u.password_hash=? AND u.password_algorithm=?)").bind(...args,hash,user,org,credential.password_hash,credential.password_algorithm),
   db.prepare("UPDATE sa_users SET password_hash=?,password_algorithm=? WHERE id=? AND "+gate).bind(next.hash,next.algorithm,user,...args),
   db.prepare("UPDATE sa_sessions SET revoked_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE user_id=? AND session_token_hash<>? AND revoked_at IS NULL AND "+gate).bind(user,hash,...args),
   db.prepare("UPDATE sa_account_tokens SET used_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE user_id=? AND used_at IS NULL AND "+gate).bind(user,...args),
   db.prepare("UPDATE sa_sessions SET session_token_hash=?,expires_at=? WHERE user_id=? AND session_token_hash=? AND revoked_at IS NULL AND "+gate).bind(session.tokenHash,session.expiresAt,user,hash,...args)
  ]);
  if(!Array.isArray(out)||out.length!==5||out.some(x=>x.success!==true)||[0,1,4].some(i=>out[i].meta?.changes!==1))return fail(409,"PASSWORD_CHANGE_UNCONFIRMED");
  const response=json(200,{ok:true});response.headers.set("set-cookie",sessionCookie(session.token));return response;
 }catch{return fail(503,"PASSWORD_CHANGE_UNCONFIRMED");}
}
