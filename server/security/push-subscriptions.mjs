import {safePushEndpoint} from './push-dispatch.mjs';
const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const actor=`SELECT u.id,m.organization_id FROM sa_sessions s JOIN sa_users u ON u.id=s.user_id JOIN sa_memberships m ON m.user_id=u.id JOIN sa_account_directory d ON d.organization_id=m.organization_id AND d.user_id=u.id WHERE s.session_token_hash=? AND m.organization_id=? AND m.active=1 AND m.role IN('admin','manager','worker') AND s.revoked_at IS NULL AND s.expires_at>strftime('%Y-%m-%dT%H:%M:%fZ','now') AND u.suspended_at IS NULL AND u.deleted_at IS NULL AND d.suspended_at IS NULL AND d.deleted_at IS NULL AND (d.activation_required=0 OR d.activation_completed_at IS NOT NULL)`;
const permission=`(EXISTS(SELECT 1 FROM sa_memberships m WHERE m.organization_id=a.organization_id AND m.user_id=a.id AND m.role='admin') OR EXISTS(SELECT 1 FROM sa_user_permissions p WHERE p.organization_id=a.organization_id AND p.user_id=a.id AND p.module='messages' AND p.access IN('view','edit')))`;
export const REGISTER_SQL=`WITH actor AS (${actor}) INSERT INTO sa_push_subscriptions(id,organization_id,user_id,endpoint,p256dh,auth_secret) SELECT ?,a.organization_id,a.id,?,?,? FROM actor a WHERE ${permission} AND NOT EXISTS(SELECT 1 FROM sa_push_subscriptions x WHERE x.endpoint=? AND x.revoked_at IS NULL AND (x.organization_id<>a.organization_id OR x.user_id<>a.id)) AND ((SELECT count(*) FROM sa_push_subscriptions x WHERE x.organization_id=a.organization_id AND x.user_id=a.id AND x.revoked_at IS NULL)<5 OR EXISTS(SELECT 1 FROM sa_push_subscriptions x WHERE x.organization_id=a.organization_id AND x.user_id=a.id AND x.endpoint=? AND x.revoked_at IS NULL)) ON CONFLICT(organization_id,user_id,endpoint) DO UPDATE SET p256dh=excluded.p256dh,auth_secret=excluded.auth_secret,revoked_at=NULL,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') RETURNING id`;
export const REVOKE_SQL=`WITH actor AS (${actor}) UPDATE sa_push_subscriptions SET revoked_at=COALESCE(revoked_at,strftime('%Y-%m-%dT%H:%M:%fZ','now')),updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE endpoint=? AND EXISTS(SELECT 1 FROM actor a WHERE a.organization_id=sa_push_subscriptions.organization_id AND a.id=sa_push_subscriptions.user_id) RETURNING id`;
export const STATUS_SQL=`WITH actor AS (${actor}) SELECT EXISTS(SELECT 1 FROM sa_push_subscriptions x WHERE x.organization_id=a.organization_id AND x.user_id=a.id AND x.endpoint=? AND x.revoked_at IS NULL) AS enabled FROM actor a`;
function decode(value,length){if(typeof value!=='string'||!/^[A-Za-z0-9_-]+$/.test(value))throw Error('KEY');const raw=atob(value.replace(/-/g,'+').replace(/_/g,'/'));if(raw.length!==length||btoa(raw).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')!==value)throw Error('KEY');return Uint8Array.from(raw,c=>c.charCodeAt(0))}
export async function normalizeSubscription(input){
 if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).some(k=>!['endpoint','p256dh','auth'].includes(k))||!safePushEndpoint(input.endpoint))return null;
 try{const endpoint=new URL(input.endpoint).href;const key=decode(input.p256dh,65);decode(input.auth,16);if(key[0]!==4)return null;await crypto.subtle.importKey('raw',key,{name:'ECDH',namedCurve:'P-256'},false,[]);return {endpoint,p256dh:input.p256dh,auth:input.auth}}catch{return null}
}
const fail=(status,code)=>({status,body:{ok:false,code}});
/** Trusted same-origin handler only; no route, no network, no VAPID key. */
export async function manageSubscription(db,enabled,org,digest,action,input){
 if(enabled!=='true'||!db)return fail(503,'PUSH_DISABLED');
 if(typeof org!=='string'||!UUID.test(org)||typeof digest!=='string'||!/^[a-f0-9]{64}$/.test(digest)||!['register','revoke','status'].includes(action))return fail(400,'INVALID_SCOPE');
 try{
 if(action==='register'){
 const s=await normalizeSubscription(input);if(!s)return fail(400,'INVALID_SUBSCRIPTION');
 const r=await db.prepare(REGISTER_SQL).bind(digest,org,crypto.randomUUID(),s.endpoint,s.p256dh,s.auth,s.endpoint,s.endpoint).first();
 return r?{status:200,body:{ok:true,enabled:true}}:fail(409,'SUBSCRIPTION_NOT_AVAILABLE');
 }
 if(!input||typeof input!=='object'||Object.keys(input).length!==1||!safePushEndpoint(input.endpoint))return fail(400,'INVALID_SUBSCRIPTION');
 const r=await db.prepare(action==='status'?STATUS_SQL:REVOKE_SQL).bind(digest,org,new URL(input.endpoint).href).first();
 if(!r)return fail(403,'SUBSCRIPTION_NOT_AVAILABLE');
 return {status:200,body:{ok:true,enabled:action==='status'&&r.enabled===1}};
 }catch{return fail(503,'SUBSCRIPTION_UNCONFIRMED')}
}
