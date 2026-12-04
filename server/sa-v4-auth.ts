import {json,sha256} from './sa-v3-access.ts';
import {sessionCookie} from './security/session-material.ts';
import {originDiagnostic} from './security/origin-diagnostic.ts';
import {login} from './sa-v3-login.ts';
import {logout} from './sa-v3-session.ts';
import {currentAccess} from './sa-v3-current-access.ts';
import {redeemAccountToken,ELIGIBLE_TOKEN_SQL} from './sa-v3-account-redemption.ts';
import {reserveLoginBudget} from './security/login-throttle.ts';
import {sameOriginPost,configuredAuthOrigin} from './security/request-origin.ts';
import {bootstrap,bootstrapAvailable,authValidated} from './sa-v4-bootstrap.ts';
import {envAdminMode,envAdminConfigured,envAdminExists,envAdminLogin,adminConfigIssue} from './sa-v4-env-admin.ts';
const fail=(status,code)=>json(status,{ok:false,code});
const TOKEN=/^[A-Za-z0-9_-]{43}$/;
// Query parameters are ignored for normal authentication; invitation/bootstrap stays strict.
const originOK=(r,e,action)=>configuredAuthOrigin(r,e.SA_V4_ORIGIN)&&(!['bootstrap','redeem','reset','invite-info','reset-info'].includes(action)||!new URL(r.url).search);
async function readRedeem(r,info=false){
 if(r.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase()!=='application/json'||!r.body)return null;
 const reader=r.body.getReader(),buffer=new Uint8Array(4096);let offset=0;
 try{for(;;){const {done,value}=await reader.read();if(done)break;if(offset+value.length>4096){await reader.cancel();return null;}buffer.set(value,offset);offset+=value.length;}
 const d=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(buffer.subarray(0,offset)));
 return d&&typeof d==='object'&&!Array.isArray(d)&&Object.keys(d).sort().join(',')===(info?'token':'password,token')&&typeof d.token==='string'&&TOKEN.test(d.token)&&(info||typeof d.password==='string'&&Array.from(d.password).length>=12&&new TextEncoder().encode(d.password).length<=1024&&!/[\uD800-\uDFFF]/u.test(d.password))?d:null;
 }catch{return null;}finally{reader.releaseLock();}
}
export async function dispatch(ctx,action){
 const {request:r,env:e}=ctx;
 if(!originOK(r,e,action))return action==='status'&&r.method==='GET'?json(403,{ok:false,code:'ORIGIN_DENIED',originDiagnostic:originDiagnostic(r,e)}):fail(403,'ORIGIN_DENIED');
 if(!['bootstrap','status','login','admin-login','access','logout','redeem','reset','invite-info','reset-info'].includes(action))return fail(404,'NOT_FOUND');
 const envMode=envAdminMode(e);
 if(action==='admin-login')return envMode?envAdminLogin(ctx):fail(404,'NOT_FOUND');
 if(action==='bootstrap')return envMode?fail(503,'BOOTSTRAP_DISABLED'):bootstrap(ctx);
 let enabled=false;
 try{
  enabled=envMode?envAdminConfigured(e):await authValidated(e);
  if(action==='status'&&r.method==='GET')return json(200,{ok:true,enabled,bootstrapAvailable:envMode?false:await bootstrapAvailable(e),...(envMode&&!enabled?{code:adminConfigIssue(e)||'ADMIN_CONFIG_INVALID'}:{})});
  if(envMode&&enabled&&['login','redeem','reset','invite-info','reset-info'].includes(action)&&!await envAdminExists(e)&&!await authValidated(e))return fail(503,'AUTH_DISABLED');
 }catch{return fail(503,'AUTH_STATUS_UNCONFIRMED');}
 if(!enabled)return fail(503,'AUTH_DISABLED');
 if(action==='status')return fail(405,'METHOD_NOT_ALLOWED');
 if(action==='login')return login({...ctx,env:{...e,SA_LOGIN_ENABLED:'true'}});
 if(action==='access')return currentAccess(ctx);
 if(action==='logout')return logout(ctx);
 if(!sameOriginPost(r))return fail(403,'ORIGIN_DENIED');
 const info=action==='invite-info'||action==='reset-info';
 const input=await readRedeem(r,info);if(!input)return fail(400,'TOKEN_INVALID');
 try{
  const digest=await sha256(input.token),budget=await reserveLoginBudget(e.SA_DB,e.SA_LOGIN_RATE_SECRET,r.headers.get('cf-connecting-ip')||'',(info?'token-info-':'redeem-')+digest);
  if(!budget.allowed)return fail(budget.status,'TRY_LATER');
  const purpose=action==='reset'||action==='reset-info'?'reset_password':'invite';
  if(info){
   const sql=ELIGIBLE_TOKEN_SQL.replace('u.email,u.password_hash,u.password_algorithm','u.email,u.display_name');
   const target=await e.SA_DB.prepare(sql).bind(digest,purpose).first();
   if(!target||typeof target.email!=='string'||typeof target.display_name!=='string')return fail(400,'TOKEN_INVALID');
   return json(200,{ok:true,email:target.email,displayName:target.display_name});
  }
  const result=await redeemAccountToken(e.SA_DB,'true',purpose,input.token,input.password,true);
  if(!result.ok)return fail(result.code==='TOKEN_INVALID'?400:503,['TOKEN_INVALID','REDEMPTION_KDF_UNAVAILABLE','REDEMPTION_D1_UNCONFIRMED'].includes(result.code)?result.code:'REDEMPTION_UNCONFIRMED');
  if(!result.sessionToken||!result.email)return fail(503,'REDEMPTION_UNCONFIRMED');
  const response=json(200,{ok:true,email:result.email});response.headers.set('set-cookie',sessionCookie(result.sessionToken));return response;
 }catch{return fail(503,'REDEMPTION_UNCONFIRMED');}
}
