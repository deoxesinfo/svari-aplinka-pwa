import {json} from './sa-v3-access.ts';
import {sameOriginPost} from './security/request-origin.ts';
import {reserveLoginBudget} from './security/login-throttle.ts';
import {hashNewPassword,verifyPassword} from './security/password-kdf.ts';
import {newSessionMaterial} from './security/session-material.ts';
import {sendAccountTokenEmail} from './sa-v3-account-mail.ts';
const fail=(status,code)=>json(status,{ok:false,code});
const EMAIL=/^[^\s@\x00-\x1f\x7f]+@[^\s@\x00-\x1f\x7f]+\.[^\s@\x00-\x1f\x7f]+$/;
const HEX=/^[a-f0-9]{64}$/;
export const KDF_EVENT='admin_bootstrap_kdf_passed';
const EMPTY="(SELECT count(*) FROM sa_schema_versions)=7 AND (SELECT count(*) FROM sa_schema_versions WHERE version IN ('0001','0002','0003','0004','0005','0006','0007'))=7 AND NOT EXISTS(SELECT 1 FROM sa_organizations) AND NOT EXISTS(SELECT 1 FROM sa_users) AND NOT EXISTS(SELECT 1 FROM sa_memberships) AND NOT EXISTS(SELECT 1 FROM sa_sessions) AND NOT EXISTS(SELECT 1 FROM sa_account_tokens) AND NOT EXISTS(SELECT 1 FROM sa_account_directory) AND NOT EXISTS(SELECT 1 FROM sa_account_lifecycle_events)";
export const EMPTY_SQL='SELECT CASE WHEN '+EMPTY+' THEN 1 ELSE 0 END AS empty';
const EMPTY_GUARD='INSERT INTO sa_organizations(id,name) SELECT CASE WHEN '+EMPTY+' THEN ? ELSE NULL END,?';
const validEmail=x=>typeof x==='string'&&x.length<=254&&x===x.trim().toLowerCase()&&EMAIL.test(x);
export const authConfigured=e=>e.SA_V4_AUTH_ENABLED==='true'&&!!e.SA_DB&&HEX.test(e.SA_LOGIN_RATE_SECRET||'');
export function bootstrapConfigured(e){
 return authConfigured(e)&&e.SA_V4_BOOTSTRAP_ENABLED==='true'&&validEmail(e.SA_V4_OWNER_EMAIL)&&typeof e.SA_RESEND_API_KEY==='string'&&e.SA_RESEND_API_KEY.startsWith('re_')&&validEmail(e.SA_RESEND_FROM)&&e.SA_RESEND_FROM===e.SA_RESEND_VERIFIED_SENDER;
}
export async function authValidated(e){
 if(!authConfigured(e))return false;
 const row=await e.SA_DB.prepare("SELECT count(*) AS n FROM sa_account_lifecycle_events WHERE event_type=?").bind(KDF_EVENT).first();
 return row?.n===1;
}
export async function bootstrapAvailable(e){
 return bootstrapConfigured(e)&&(await e.SA_DB.prepare(EMPTY_SQL).first())?.empty===1;
}
// Only the fixed, separately approved owner receives the single invitation.
// No caller-controlled email, token or password. No account is usable until email
// possession and password are verified. No automatic retry on uncertain delivery.
export async function bootstrap({request:r,env:e}){
 if(!sameOriginPost(r)||r.body!==null||r.headers.has('cookie')||r.headers.has('authorization'))return fail(403,'BOOTSTRAP_DENIED');
 if(!bootstrapConfigured(e))return fail(503,'BOOTSTRAP_DISABLED');
 try{
  if(!await bootstrapAvailable(e))return fail(409,'BOOTSTRAP_NOT_AVAILABLE');
  const budget=await reserveLoginBudget(e.SA_DB,e.SA_LOGIN_RATE_SECRET,r.headers.get('cf-connecting-ip')||'','bootstrap-'+e.SA_V4_OWNER_EMAIL);
  if(!budget.allowed)return fail(budget.status,'TRY_LATER');
  try{const p='SA synthetic runtime check 2026',v=await hashNewPassword(p);if(!await verifyPassword(p,v.algorithm,v.hash))return fail(503,'KDF_UNAVAILABLE');}catch{return fail(503,'KDF_UNAVAILABLE');}
  const db=e.SA_DB,org=crypto.randomUUID(),user=crypto.randomUUID(),email=e.SA_V4_OWNER_EMAIL,t=await newSessionMaterial(),expires=new Date(Date.now()+86400000).toISOString();
  const statements=[
   db.prepare(EMPTY_GUARD).bind(org,'Švari aplinka'),
   db.prepare('INSERT INTO sa_users(id,email,display_name) VALUES(?,?,?)').bind(user,email,'Administratorius'),
   db.prepare("INSERT INTO sa_memberships(organization_id,user_id,role,active) VALUES(?,?,'admin',1)").bind(org,user),
   db.prepare('INSERT INTO sa_account_directory(organization_id,user_id,email,display_name,activation_required) VALUES(?,?,?,?,1)').bind(org,user,email,'Administratorius'),
   db.prepare("INSERT INTO sa_account_lifecycle_events(id,organization_id,subject_user_id,actor_user_id,event_type) VALUES(?,?,?,?,?)").bind(crypto.randomUUID(),org,user,user,KDF_EVENT),
   db.prepare("INSERT INTO sa_account_tokens(id,organization_id,user_id,purpose,token_hash,expires_at) VALUES(?,?,?,'invite',?,?)").bind(t.id,org,user,t.tokenHash,expires)];
  const out=await db.batch(statements);
  if(out.length!==6||!out.every(x=>x.success===true&&x.meta?.changes===1))return fail(503,'BOOTSTRAP_UNCONFIRMED');
  const result=await sendAccountTokenEmail(db,{enabled:'true',apiKey:e.SA_RESEND_API_KEY,from:e.SA_RESEND_FROM,verifiedSender:e.SA_RESEND_VERIFIED_SENDER,appOrigin:e.SA_V4_ORIGIN,verifiedOrigin:e.SA_V4_ORIGIN,linkActivation:true},'invite',t.id,t.token);
  return result.ok?json(200,{ok:true,accepted:true,kdf:true}):fail(503,'MAIL_UNCONFIRMED_NO_RETRY');
 }catch{return fail(503,'BOOTSTRAP_UNCONFIRMED_NO_RETRY');}
}
