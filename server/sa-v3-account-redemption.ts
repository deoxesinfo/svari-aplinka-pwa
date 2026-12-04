import { sha256 } from "./sa-v3-access.ts";
import { hashNewPassword, validNewPassword } from "./security/password-kdf.ts";
import { newSessionMaterial } from "./security/session-material.ts";
import type { TokenPurpose } from "./sa-v3-account-tokens.ts";

type Statement = {bind(...args:unknown[]):Statement;first<T>():Promise<T|null>};
export interface RedemptionDB {prepare(sql:string):Statement;batch(statements:Statement[]):Promise<{success:boolean;meta?:{changes?:number}}[]>}
type Eligible = {id:string;organization_id:string;user_id:string;email:string;password_hash:string|null;password_algorithm:string|null};
export const ELIGIBLE_TOKEN_SQL="SELECT t.id,t.organization_id,t.user_id,u.email,u.password_hash,u.password_algorithm\nFROM sa_account_tokens t\nJOIN sa_users u ON u.id=t.user_id\nJOIN sa_memberships m ON m.organization_id=t.organization_id AND m.user_id=t.user_id\nJOIN sa_account_directory d ON d.organization_id=t.organization_id AND d.user_id=t.user_id\nWHERE t.token_hash=? AND t.purpose=? AND t.used_at IS NULL\nAND t.expires_at>strftime('%Y-%m-%dT%H:%M:%fZ','now')\nAND m.active=1 AND u.suspended_at IS NULL AND u.deleted_at IS NULL\nAND d.suspended_at IS NULL AND d.deleted_at IS NULL AND d.email=u.email COLLATE NOCASE\nAND (SELECT count(*) FROM sa_memberships WHERE user_id=u.id)=1\nAND ((t.purpose='invite' AND d.activation_required=1 AND d.activation_completed_at IS NULL AND u.password_hash IS NULL)\n OR (t.purpose='reset_password' AND (d.activation_required=0 OR d.activation_completed_at IS NOT NULL) AND u.password_hash IS NOT NULL))";
export const REDEEM_GUARD_SQL="INSERT INTO sa_account_lifecycle_events(id,organization_id,subject_user_id,actor_user_id,event_type)\nSELECT CASE WHEN EXISTS(SELECT 1 FROM (SELECT t.id,t.organization_id,t.user_id,u.email,u.password_hash,u.password_algorithm\nFROM sa_account_tokens t\nJOIN sa_users u ON u.id=t.user_id\nJOIN sa_memberships m ON m.organization_id=t.organization_id AND m.user_id=t.user_id\nJOIN sa_account_directory d ON d.organization_id=t.organization_id AND d.user_id=t.user_id\nWHERE t.token_hash=? AND t.purpose=? AND t.used_at IS NULL\nAND t.expires_at>strftime('%Y-%m-%dT%H:%M:%fZ','now')\nAND m.active=1 AND u.suspended_at IS NULL AND u.deleted_at IS NULL\nAND d.suspended_at IS NULL AND d.deleted_at IS NULL AND d.email=u.email COLLATE NOCASE\nAND (SELECT count(*) FROM sa_memberships WHERE user_id=u.id)=1\nAND ((t.purpose='invite' AND d.activation_required=1 AND d.activation_completed_at IS NULL AND u.password_hash IS NULL)\n OR (t.purpose='reset_password' AND (d.activation_required=0 OR d.activation_completed_at IS NOT NULL) AND u.password_hash IS NOT NULL))) q WHERE q.id=? AND q.organization_id=? AND q.user_id=? AND q.email=? AND q.password_hash IS ? AND q.password_algorithm IS ?) THEN ? ELSE NULL END,?,?,?,?";
export const REDEEM_PASSWORD_SQL="UPDATE sa_users SET password_hash=?,password_algorithm=? WHERE id=?";
export const REDEEM_ACTIVATE_SQL="UPDATE sa_account_directory SET activation_completed_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE organization_id=? AND user_id=?";
export const REDEEM_REVOKE_SQL="UPDATE sa_sessions SET revoked_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE user_id=? AND revoked_at IS NULL";
export const REDEEM_CONSUME_SQL="UPDATE sa_account_tokens SET used_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE user_id=? AND purpose IN ('invite','reset_password') AND used_at IS NULL";
const DENIED={ok:false,code:"TOKEN_INVALID"} as const;
/** Internal candidate only, no route. Trusted caller MUST apply origin,
 * bounded body and abuse guards before calling. D1 batch is transactional.
 * NOT NULL audit ID guard aborts the entire batch if token state has changed.
 * Single membership required because credentials and sessions are user-global.
 */
export async function redeemAccountToken(db:RedemptionDB|undefined,enabled:string|undefined,purpose:TokenPurpose,token:string,password:string,issueSession=false):Promise<{ok:true;sessionToken?:string;email?:string}|{ok:false;code:string}>{
 if(!db||enabled!=="true")return {ok:false,code:"REDEMPTION_UNAVAILABLE"};
 if(!["invite","reset_password"].includes(purpose)||typeof token!=="string"||!/^[A-Za-z0-9_-]{43}$/.test(token)||!validNewPassword(password))return DENIED;
 try{
  const digest=await sha256(token);
  const target=await db.prepare(ELIGIBLE_TOKEN_SQL).bind(digest,purpose).first<Eligible>();
  if(!target)return DENIED;
  let credential:Awaited<ReturnType<typeof hashNewPassword>>;
  try{credential=await hashNewPassword(password);}catch{return {ok:false,code:"REDEMPTION_KDF_UNAVAILABLE"};}
  const eventId=crypto.randomUUID(),session=issueSession?await newSessionMaterial():null;
  const statements=[
   db.prepare(REDEEM_GUARD_SQL).bind(digest,purpose,target.id,target.organization_id,target.user_id,target.email,target.password_hash,target.password_algorithm,eventId,target.organization_id,target.user_id,target.user_id,purpose==="invite"?"invite_redeemed":"password_reset_redeemed"),
   db.prepare(REDEEM_PASSWORD_SQL).bind(credential.hash,credential.algorithm,target.user_id),
   ...(purpose==="invite"?[db.prepare(REDEEM_ACTIVATE_SQL).bind(target.organization_id,target.user_id)]:[]),
   db.prepare(REDEEM_REVOKE_SQL).bind(target.user_id),
   db.prepare(REDEEM_CONSUME_SQL).bind(target.user_id),
   ...(session?[db.prepare("INSERT INTO sa_sessions(id,user_id,session_token_hash,expires_at) VALUES(?,?,?,?)").bind(session.id,target.user_id,session.tokenHash,session.expiresAt)]:[]),
  ];
  let result:Awaited<ReturnType<RedemptionDB["batch"]>>;
  try{result=await db.batch(statements);}catch{return {ok:false,code:"REDEMPTION_D1_UNCONFIRMED"};}
  if(result.length!==statements.length||result.some(r=>r.success!==true)||result[0]?.meta?.changes!==1||result[1]?.meta?.changes!==1||(purpose==="invite"&&result[2]?.meta?.changes!==1)||(result.at(session?-2:-1)?.meta?.changes??0)<1||session&&result.at(-1)?.meta?.changes!==1)return {ok:false,code:"REDEMPTION_UNCONFIRMED"};
  return session?{ok:true,sessionToken:session.token,email:target.email}:{ok:true};
 }catch{return {ok:false,code:"REDEMPTION_UNCONFIRMED"};}
}
