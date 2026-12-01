import {timingSafeEqual} from 'node:crypto';
import {json,sha256} from './sa-v3-access.ts';
import {login} from './sa-v3-login.ts';
import {logout} from './sa-v3-session.ts';
import {currentAccess} from './sa-v3-current-access.ts';
import {redeemAccountToken} from './sa-v3-account-redemption.ts';
import {sendAccountTokenEmail} from './sa-v3-account-mail.ts';
import {reserveLoginBudget} from './security/login-throttle.ts';
import {newSessionMaterial} from './security/session-material.ts';
import {hashNewPassword,verifyPassword} from './security/password-kdf.ts';
import {sameOriginPost} from './security/request-origin.ts';
const fail=(status,code)=>json(status,{ok:false,code});
const EMAIL=/^[^\s@\x00-\x1f\x7f]+@[^\s@\x00-\x1f\x7f]+\.[^\s@\x00-\x1f\x7f]+$/;
const HEX=/^[a-f0-9]{64}$/;
const TOKEN=/^[A-Za-z0-9_-]{43}$/;
const originOK=(r,e)=>{const u=new URL(r.url);return u.protocol==='https:'&&u.origin===e.SA_V4_ORIGIN&&!u.search;};
const ownerEmail=e=>typeof e.SA_V4_OWNER_EMAIL==='string'&&e.SA_V4_OWNER_EMAIL.length<=254&&e.SA_V4_OWNER_EMAIL===e.SA_V4_OWNER_EMAIL.trim().toLowerCase()&&EMAIL.test(e.SA_V4_OWNER_EMAIL);
export async function grantOK(r,e,scope){
 if(!['PROVISION','MAIL','PROBE'].includes(scope)||!originOK(r,e)||r.method!=='POST'||r.body!==null||r.headers.has('cookie')||r.headers.has('origin')&&r.headers.get('origin')!==e.SA_V4_ORIGIN)return false;
 const hash=e['SA_V4_'+scope+'_GRANT_HASH'],remaining=Date.parse(e['SA_V4_'+scope+'_GRANT_EXPIRES'])-Date.now(),a=r.headers.get('authorization')||'';
 if(e['SA_V4_'+scope+'_ENABLED']!=='true'||!HEX.test(hash||'')||!Number.isFinite(remaining)||remaining<=0||remaining>900000||!a.startsWith('Bearer ')||!TOKEN.test(a.slice(7)))return false;
 return timingSafeEqual(new TextEncoder().encode(await sha256(a.slice(7))),new TextEncoder().encode(hash));
}
const EMPTY_GUARD=`INSERT INTO sa_organizations(id,name) SELECT CASE WHEN (SELECT count(*) FROM sa_schema_versions)=7 AND (SELECT count(*) FROM sa_schema_versions WHERE version IN ('0001','0002','0003','0004','0005','0006','0007'))=7 AND NOT EXISTS(SELECT 1 FROM sa_organizations) AND NOT EXISTS(SELECT 1 FROM sa_users) AND NOT EXISTS(SELECT 1 FROM sa_memberships) AND NOT EXISTS(SELECT 1 FROM sa_sessions) AND NOT EXISTS(SELECT 1 FROM sa_account_tokens) AND NOT EXISTS(SELECT 1 FROM sa_account_directory) THEN ? ELSE NULL END,?`;
export async function provision(ctx){
 const {request:r,env:e}=ctx;
 if(!e.SA_DB||!ownerEmail(e)||!await grantOK(r,e,'PROVISION'))return fail(403,'PROVISION_DENIED');
 const db=e.SA_DB,org=crypto.randomUUID(),user=crypto.randomUUID(),email=e.SA_V4_OWNER_EMAIL;
 try{
 const statements=[db.prepare(EMPTY_GUARD).bind(org,'Švari aplinka'),db.prepare('INSERT INTO sa_users(id,email,display_name) VALUES(?,?,?)').bind(user,email,'Administratorius'),db.prepare("INSERT INTO sa_memberships(organization_id,user_id,role,active) VALUES(?,?,'admin',1)").bind(org,user),db.prepare('INSERT INTO sa_account_directory(organization_id,user_id,email,display_name,activation_required) VALUES(?,?,?,?,1)').bind(org,user,email,'Administratorius'),db.prepare("INSERT INTO sa_account_lifecycle_events(id,organization_id,subject_user_id,actor_user_id,event_type) VALUES(?,?,?,?,'admin_pending_activation')").bind(crypto.randomUUID(),org,user,user)];
 const out=await db.batch(statements);return out.length===5&&out.every(x=>x.success===true&&x.meta?.changes===1)?json(201,{ok:true,pendingActivation:true}):fail(503,'PROVISION_UNCONFIRMED');
 }catch{return fail(409,'PROVISION_UNCONFIRMED');}
}
const INVITE_SQL=`INSERT INTO sa_account_tokens(id,organization_id,user_id,purpose,token_hash,expires_at) SELECT ?,m.organization_id,m.user_id,'invite',?,? FROM sa_memberships m JOIN sa_users u ON u.id=m.user_id JOIN sa_account_directory d ON d.organization_id=m.organization_id AND d.user_id=m.user_id WHERE m.role='admin' AND m.active=1 AND u.email=? COLLATE NOCASE AND d.email=u.email COLLATE NOCASE AND u.password_hash IS NULL AND u.suspended_at IS NULL AND u.deleted_at IS NULL AND d.suspended_at IS NULL AND d.deleted_at IS NULL AND d.activation_required=1 AND d.activation_completed_at IS NULL AND (SELECT count(*) FROM sa_organizations)=1 AND (SELECT count(*) FROM sa_users)=1 AND (SELECT count(*) FROM sa_memberships)=1 AND NOT EXISTS(SELECT 1 FROM sa_account_tokens WHERE user_id=u.id AND purpose='invite') RETURNING id`;
export async function invite(ctx){
 const {request:r,env:e}=ctx;
 if(!e.SA_DB||!ownerEmail(e)||!await grantOK(r,e,'MAIL'))return fail(403,'MAIL_DENIED');
 if(e.SA_V4_AUTH_ENABLED!=='true'||!HEX.test(e.SA_LOGIN_RATE_SECRET||'')||typeof e.SA_RESEND_API_KEY!=='string'||!e.SA_RESEND_API_KEY.startsWith('re_')||typeof e.SA_RESEND_FROM!=='string'||!EMAIL.test(e.SA_RESEND_FROM)||e.SA_RESEND_FROM!==e.SA_RESEND_VERIFIED_SENDER)return fail(503,'MAIL_NOT_CONFIGURED');
 try{
 const t=await newSessionMaterial(),expires=new Date(Date.now()+86400000).toISOString();
 const row=await e.SA_DB.prepare(INVITE_SQL).bind(t.id,t.tokenHash,expires,e.SA_V4_OWNER_EMAIL).first();
 if(row?.id!==t.id)return fail(409,'INVITE_NOT_ISSUED');
 const result=await sendAccountTokenEmail(e.SA_DB,{enabled:'true',apiKey:e.SA_RESEND_API_KEY,from:e.SA_RESEND_FROM,verifiedSender:e.SA_RESEND_VERIFIED_SENDER,appOrigin:e.SA_V4_ORIGIN,verifiedOrigin:e.SA_V4_ORIGIN},'invite',t.id,t.token);
 return result.ok?json(200,{ok:true,accepted:true}):fail(503,'MAIL_UNCONFIRMED_NO_RETRY');
 }catch{return fail(503,'MAIL_UNCONFIRMED_NO_RETRY');}
}
async function readRedeem(r){
 if(r.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase()!=='application/json'||!r.body)return null;
 const reader=r.body.getReader(),buffer=new Uint8Array(4096);let offset=0;
 try{for(;;){const {done,value}=await reader.read();if(done)break;if(offset+value.length>4096){await reader.cancel();return null;}buffer.set(value,offset);offset+=value.length;}
 const d=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(buffer.subarray(0,offset)));
 return d&&typeof d==='object'&&!Array.isArray(d)&&Object.keys(d).sort().join(',')==='password,token'&&typeof d.token==='string'&&TOKEN.test(d.token)&&typeof d.password==='string'&&Array.from(d.password).length>=15&&new TextEncoder().encode(d.password).length<=1024&&!/[\uD800-\uDFFF]/u.test(d.password)?d:null;
 }catch{return null;}finally{reader.releaseLock();}
}
export async function dispatch(ctx,action){
 const {request:r,env:e}=ctx;
 if(!originOK(r,e))return fail(403,'ORIGIN_DENIED');
 if(action==='provision')return provision(ctx);
 if(action==='invite')return invite(ctx);
 if(action==='probe'){
 if(!await grantOK(r,e,'PROBE'))return fail(403,'PROBE_DENIED');
 try{const p='SA synthetic runtime check 2026',v=await hashNewPassword(p);return await verifyPassword(p,v.algorithm,v.hash)?json(200,{ok:true,kdf:true}):fail(503,'KDF_UNAVAILABLE');}catch{return fail(503,'KDF_UNAVAILABLE');}
 }
 const enabled=e.SA_V4_AUTH_ENABLED==='true'&&!!e.SA_DB&&HEX.test(e.SA_LOGIN_RATE_SECRET||'');
 if(action==='status'&&r.method==='GET')return json(200,{ok:true,enabled});
 if(!enabled)return fail(503,'AUTH_DISABLED');
 if(action==='login')return login({...ctx,env:{...e,SA_LOGIN_ENABLED:'true'}});
 if(action==='access')return currentAccess(ctx);
 if(action==='logout')return logout(ctx);
 if(action!=='redeem')return fail(404,'NOT_FOUND');
 if(!sameOriginPost(r))return fail(403,'ORIGIN_DENIED');
 const input=await readRedeem(r);if(!input)return fail(400,'TOKEN_INVALID');
 try{const budget=await reserveLoginBudget(e.SA_DB,e.SA_LOGIN_RATE_SECRET,r.headers.get('cf-connecting-ip')||'','redeem-'+await sha256(input.token));if(!budget.allowed)return fail(budget.status,'TRY_LATER');
 const result=await redeemAccountToken(e.SA_DB,'true','invite',input.token,input.password);return result.ok?json(200,{ok:true}):fail(result.code==='TOKEN_INVALID'?400:503,'REDEMPTION_UNCONFIRMED');}catch{return fail(503,'REDEMPTION_UNCONFIRMED');}
}
