import { cookieValue, sha256, type SAContext } from "./sa-v3-access.ts";
import { sameOriginPost } from "./security/request-origin.ts";
import { newSessionMaterial } from "./security/session-material.ts";

// Internal candidate: no public route, delivery, or activation is registered.
export type TokenPurpose = "invite" | "reset_password";
export const ISSUE_ACCOUNT_TOKEN_SQL = "INSERT INTO sa_account_tokens(id,organization_id,user_id,purpose,token_hash,expires_at)\nSELECT ?,m.organization_id,m.user_id,?,?,?\nFROM sa_memberships m\nJOIN sa_users u ON u.id=m.user_id\nJOIN sa_account_directory d ON d.organization_id=m.organization_id AND d.user_id=m.user_id\nWHERE m.organization_id=? AND m.user_id=?\nAND m.role IN ('manager','worker') AND m.active=1 AND u.deleted_at IS NULL AND u.suspended_at IS NULL\nAND d.deleted_at IS NULL AND d.suspended_at IS NULL AND d.email=u.email COLLATE NOCASE\nAND (SELECT count(*) FROM sa_memberships WHERE user_id=u.id)=1\nAND ((?='invite' AND d.activation_required=1 AND d.activation_completed_at IS NULL AND u.password_hash IS NULL)\n OR (?='reset_password' AND (d.activation_required=0 OR d.activation_completed_at IS NOT NULL) AND u.password_hash IS NOT NULL))\nAND NOT EXISTS (SELECT 1 FROM sa_account_tokens t WHERE t.user_id=m.user_id\n AND t.purpose=? AND t.used_at IS NULL AND t.expires_at>strftime('%Y-%m-%dT%H:%M:%fZ','now'))\nAND EXISTS (SELECT 1 FROM sa_sessions s\n JOIN sa_users a ON a.id=s.user_id\n JOIN sa_memberships am ON am.user_id=a.id AND am.organization_id=m.organization_id\n JOIN sa_account_directory ad ON ad.user_id=a.id AND ad.organization_id=am.organization_id\n WHERE s.session_token_hash=? AND s.revoked_at IS NULL AND s.expires_at>strftime('%Y-%m-%dT%H:%M:%fZ','now')\n AND a.suspended_at IS NULL AND a.deleted_at IS NULL AND am.active=1 AND am.role='admin'\n AND ad.suspended_at IS NULL AND ad.deleted_at IS NULL\n AND (ad.activation_required=0 OR ad.activation_completed_at IS NOT NULL))\nRETURNING id";
const UUID = /^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
type Result = {ok:true;token:string;expiresAt:string;tokenId:string}|{ok:false;code:string};
export type TokenContext = SAContext & {env:SAContext["env"] & {SA_ACCOUNT_TOKEN_ISSUE_ENABLED?:string}};
/** Server-only. The recipient address must be read from D1 by a future
 * delivery adapter; never send raw tokens in an API response or logs.
 * Only existing same-organization administrators may issue a token.
 * Existing pending accounts must be created by a separately reviewed flow.
 */
export async function issueAccountToken(ctx:TokenContext, organizationId:string, userId:string, purpose:TokenPurpose):Promise<Result>{
 const denied:Result={ok:false,code:"TOKEN_NOT_ISSUED"};
 if(!ctx.env?.SA_DB||ctx.env.SA_ACCOUNT_TOKEN_ISSUE_ENABLED!=="true"||!sameOriginPost(ctx.request))return denied;
 if(!UUID.test(organizationId)||!UUID.test(userId)||!["invite","reset_password"].includes(purpose))return denied;
 const adminSession=cookieValue(ctx.request);
 if(!adminSession)return denied;
 try{
  const material=await newSessionMaterial();
  const expiresAt=new Date(Date.now()+(purpose==="invite"?24*60:30)*60*1000).toISOString();
  const result=await ctx.env.SA_DB.prepare(ISSUE_ACCOUNT_TOKEN_SQL).bind(
   material.id,purpose,material.tokenHash,expiresAt,organizationId,userId,purpose,purpose,purpose,await sha256(adminSession)
  ).first<{id:string}>();
  if(result?.id!==material.id)return denied;
  return {ok:true,token:material.token,expiresAt,tokenId:material.id};
 }catch{return {ok:false,code:"TOKEN_ISSUE_UNCONFIRMED"};}
}

// Explicit administrator-only manual handoff; old non-rotating issuance remains unchanged.
// Insert and invalidate previous links atomically. No token plaintext is persisted.
export async function issueManualAccountToken(ctx:any,organizationId:string,userId:string,purpose:TokenPurpose,revision:string):Promise<Result>{
 const denied:Result={ok:false,code:"TOKEN_NOT_ISSUED"};
 if(!ctx.env?.SA_DB||ctx.env.SA_ACCOUNT_TOKEN_ISSUE_ENABLED!=="true"||!sameOriginPost(ctx.request)||!UUID.test(organizationId)||!UUID.test(userId)||!UUID.test(revision)||!["invite","reset_password"].includes(purpose))return denied;
 const adminSession=cookieValue(ctx.request);if(!adminSession)return denied;
 try{
  const material=await newSessionMaterial(),expiresAt=new Date(Date.now()+(purpose==="invite"?1440:30)*60000).toISOString();
  const sql=ISSUE_ACCOUNT_TOKEN_SQL.replace("AND NOT EXISTS (SELECT 1 FROM sa_account_tokens t WHERE t.user_id=m.user_id\n AND t.purpose=? AND t.used_at IS NULL AND t.expires_at>strftime('%Y-%m-%dT%H:%M:%fZ','now'))","AND EXISTS (SELECT 1 FROM sa_person_accounts pa JOIN sa_people p ON p.organization_id=pa.organization_id AND p.id=pa.person_id WHERE pa.organization_id=m.organization_id AND pa.user_id=m.user_id AND p.deleted_at IS NULL AND p.status IN ('aktyvus','atostogos') AND json_extract(p.data_json,'$.role')=CASE m.role WHEN 'manager' THEN 'vadybininkas' ELSE 'darbuotojas' END) AND COALESCE((SELECT e.id FROM sa_account_lifecycle_events e WHERE e.organization_id=m.organization_id AND e.subject_user_id=m.user_id ORDER BY e.rowid DESC LIMIT 1),'')=?");
  if(sql===ISSUE_ACCOUNT_TOKEN_SQL)return denied;
  const db=ctx.env.SA_DB,now=new Date().toISOString();
  const out=await db.batch([
   db.prepare(sql).bind(material.id,purpose,material.tokenHash,expiresAt,organizationId,userId,purpose,purpose,revision,await sha256(adminSession)),
   db.prepare("UPDATE sa_account_tokens SET used_at=? WHERE organization_id=? AND user_id=? AND purpose=? AND id<>? AND used_at IS NULL AND EXISTS (SELECT 1 FROM sa_account_tokens fresh WHERE fresh.id=? AND fresh.organization_id=? AND fresh.user_id=? AND fresh.purpose=? AND fresh.token_hash=? AND fresh.used_at IS NULL)").bind(now,organizationId,userId,purpose,material.id,material.id,organizationId,userId,purpose,material.tokenHash)
  ]);
  if(!Array.isArray(out)||out.length!==2||out.some(r=>r?.success!==true)||out[0]?.meta?.changes!==1||out[0]?.results?.[0]?.id!==material.id)return denied;
  return {ok:true,token:material.token,expiresAt,tokenId:material.id};
 }catch{return {ok:false,code:"TOKEN_ISSUE_UNCONFIRMED"};}
}
