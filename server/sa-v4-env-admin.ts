import {timingSafeEqual} from 'node:crypto';
import {adminConfigIssue,adminNameValid,adminPasswordValid} from './security/env-admin-config.ts';
export {adminConfigIssue};
import {json,sha256} from './sa-v3-access.ts';
import {sameOriginPost} from './security/request-origin.ts';
import {reserveLoginBudget} from './security/login-throttle.ts';
import {newSessionMaterial,sessionCookie} from './security/session-material.ts';
const fail=(status,code)=>json(status,{ok:false,code});
const bytes=v=>new TextEncoder().encode(v);
export const ENV_ADMIN_EMAIL='cloudflare-admin@sa.invalid';
export const ENV_ADMIN_EVENT='admin_env_bootstrap_v1';
export const envAdminMode=e=>e.SA_V4_ADMIN_MODE==='env'||e.ADMIN_USERNAME!==undefined||e.ADMIN_PASSWORD!==undefined;
export const envAdminConfigured=e=>envAdminMode(e)&&adminConfigIssue(e)===null;
const EMPTY="(SELECT count(*) FROM sa_schema_versions)=7 AND (SELECT count(*) FROM sa_schema_versions WHERE version IN ('0001','0002','0003','0004','0005','0006','0007'))=7 AND NOT EXISTS(SELECT 1 FROM sa_organizations) AND NOT EXISTS(SELECT 1 FROM sa_users) AND NOT EXISTS(SELECT 1 FROM sa_memberships) AND NOT EXISTS(SELECT 1 FROM sa_sessions) AND NOT EXISTS(SELECT 1 FROM sa_account_tokens) AND NOT EXISTS(SELECT 1 FROM sa_account_directory) AND NOT EXISTS(SELECT 1 FROM sa_account_lifecycle_events)";
const EMPTY_GUARD='INSERT INTO sa_organizations(id,name) SELECT CASE WHEN '+EMPTY+' THEN ? ELSE NULL END,?';
const ELIGIBLE=" FROM sa_users u JOIN sa_memberships m ON m.user_id=u.id JOIN sa_account_directory d ON d.organization_id=m.organization_id AND d.user_id=u.id JOIN sa_account_lifecycle_events a ON a.organization_id=m.organization_id AND a.subject_user_id=u.id AND a.actor_user_id=u.id WHERE u.email=? COLLATE NOCASE AND d.email=u.email COLLATE NOCASE AND u.password_hash IS NULL AND u.password_algorithm IS NULL AND u.suspended_at IS NULL AND u.deleted_at IS NULL AND m.role='admin' AND m.active=1 AND d.suspended_at IS NULL AND d.deleted_at IS NULL AND d.activation_required=0 AND (SELECT count(*) FROM sa_memberships WHERE user_id=u.id)=1 AND a.event_type=? AND (SELECT count(*) FROM sa_account_lifecycle_events WHERE event_type=?)=1";
const LOOKUP='SELECT u.id'+ELIGIBLE+' LIMIT 1';
const SESSION='INSERT INTO sa_sessions(id,user_id,session_token_hash,expires_at) SELECT ?,u.id,?,?'+ELIGIBLE+' RETURNING id';
const identityArgs=[ENV_ADMIN_EMAIL,ENV_ADMIN_EVENT,ENV_ADMIN_EVENT];
export async function envAdminExists(e){return !!e.SA_DB&&!!(await e.SA_DB.prepare(LOOKUP).bind(...identityArgs).first())?.id;}
async function readInput(r){
 if(r.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase()!=='application/json'||!r.body)return null;
 const length=r.headers.get('content-length');if(length!==null&&(!/^\d+$/.test(length)||Number(length)>4096))return null;
 const reader=r.body.getReader(),buffer=new Uint8Array(4096);let offset=0;
 try{for(;;){const {done,value}=await reader.read();if(done)break;if(offset+value.length>4096){await reader.cancel();return null;}buffer.set(value,offset);offset+=value.length;}
 const d=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(buffer.subarray(0,offset)));
 return d&&typeof d==='object'&&!Array.isArray(d)&&Object.keys(d).sort().join(',')==='password,username'&&adminNameValid(d.username)&&adminPasswordValid(d.password)?d:null;
 }catch{return null;}finally{reader.releaseLock();}
}
function success(s){const r=json(200,{ok:true});r.headers.set('set-cookie',sessionCookie(s.token));return r;}
export async function envAdminLogin({request:r,env:e}){
 if(!sameOriginPost(r)||new URL(r.url).origin!==e.SA_V4_ORIGIN||new URL(r.url).search)return fail(403,'ORIGIN_DENIED');
 const issue=adminConfigIssue(e);if(!envAdminMode(e)||issue)return fail(503,issue||'AUTH_DISABLED');
 const input=await readInput(r);if(!input)return fail(400,'INVALID_LOGIN_INPUT');
 const db=e.SA_DB;
 let stage='LOGIN_THROTTLE_UNAVAILABLE';
 try{
 const budget=await reserveLoginBudget(db,e.SA_LOGIN_RATE_SECRET,r.headers.get('cf-connecting-ip')||'','env-admin');
 if(!budget.allowed){const response=fail(budget.status,budget.status===429?'LOGIN_RATE_LIMITED':'LOGIN_THROTTLE_UNAVAILABLE');response.headers.set('retry-after',String(budget.retryAfter));return response;}
 stage='LOGIN_CRYPTO_UNAVAILABLE';
 const [un,expectedUn,pw,expectedPw]=await Promise.all([input.username,e.ADMIN_USERNAME,input.password,e.ADMIN_PASSWORD].map(sha256));
 const userMatches=timingSafeEqual(bytes(un),bytes(expectedUn)),passwordMatches=timingSafeEqual(bytes(pw),bytes(expectedPw));
 if(!userMatches||!passwordMatches)return fail(401,'INVALID_CREDENTIALS');
 stage='LOGIN_SESSION_UNAVAILABLE';
 const session=await newSessionMaterial();
 stage='LOGIN_D1_LOOKUP_UNAVAILABLE';
 if(await envAdminExists(e)){
  stage='LOGIN_D1_SESSION_UNAVAILABLE';
  const row=await db.prepare(SESSION).bind(session.id,session.tokenHash,session.expiresAt,...identityArgs).first();
  return row?.id===session.id?success(session):fail(403,'LOGIN_DENIED');
 }
 // New installations only. Existing identities are never adopted or overwritten.
 // D1 batch is atomic; a concurrent bootstrap or a nonempty schema rolls back.
 stage='LOGIN_D1_BOOTSTRAP_UNAVAILABLE';
 const guard=await db.prepare('SELECT CASE WHEN '+EMPTY+' THEN 1 ELSE 0 END AS allowed').first();
 if(guard?.allowed!==1)return fail(503,'LOGIN_BOOTSTRAP_BLOCKED');
 const org=crypto.randomUUID(),user=crypto.randomUUID();
 const statements=[db.prepare(EMPTY_GUARD).bind(org,'Švari aplinka'),db.prepare('INSERT INTO sa_users(id,email,display_name) VALUES(?,?,?)').bind(user,ENV_ADMIN_EMAIL,'Administratorius'),db.prepare("INSERT INTO sa_memberships(organization_id,user_id,role,active) VALUES(?,?,'admin',1)").bind(org,user),db.prepare('INSERT INTO sa_account_directory(organization_id,user_id,email,display_name,activation_required) VALUES(?,?,?,?,0)').bind(org,user,ENV_ADMIN_EMAIL,'Administratorius'),db.prepare('INSERT INTO sa_account_lifecycle_events(id,organization_id,subject_user_id,actor_user_id,event_type) VALUES(?,?,?,?,?)').bind(crypto.randomUUID(),org,user,user,ENV_ADMIN_EVENT),db.prepare('INSERT INTO sa_sessions(id,user_id,session_token_hash,expires_at) VALUES(?,?,?,?)').bind(session.id,user,session.tokenHash,session.expiresAt)];
 const out=await db.batch(statements);
 return out.length===6&&out.every(x=>x.success===true&&x.meta?.changes===1)?success(session):fail(503,'LOGIN_D1_BOOTSTRAP_UNAVAILABLE');
 }catch{return fail(503,stage);}
}
