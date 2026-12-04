import { json, type SAContext } from "./sa-v3-access.ts";
import { sameOriginPost } from "./security/request-origin.ts";
import { readLoginInput } from "./security/login-input.ts";
import { reserveLoginBudget } from "./security/login-throttle.ts";
import { verifyPassword, PASSWORD_ALGORITHM, supportedPasswordAlgorithm } from "./security/password-kdf.ts";
import { newSessionMaterial, sessionCookie } from "./security/session-material.ts";

// Pages route is staged. Default disabled; activate only after runtime validation.
export type LoginContext = SAContext & { env: SAContext["env"] & {
  SA_LOGIN_ENABLED?: string; SA_LOGIN_RATE_SECRET?: string;
} };
type Credential = { id: string; password_hash: string | null; password_algorithm: string | null };
const ACTIVE = "u.suspended_at IS NULL AND u.deleted_at IS NULL AND (SELECT count(*) FROM sa_memberships WHERE user_id=u.id)=1 AND EXISTS (SELECT 1 FROM sa_memberships m JOIN sa_account_directory d ON d.organization_id=m.organization_id AND d.user_id=m.user_id WHERE m.user_id=u.id AND m.active=1 AND m.role IN ('admin','manager','worker') AND d.suspended_at IS NULL AND d.deleted_at IS NULL AND (d.activation_required=0 OR d.activation_completed_at IS NOT NULL))";
const CREDENTIAL_SQL = "SELECT u.id,u.password_hash,u.password_algorithm FROM sa_users u WHERE u.email=? COLLATE NOCASE AND u.email<>'cloudflare-admin@sa.invalid' COLLATE NOCASE AND " + ACTIVE + " LIMIT 1";
// Recheck the exact verified credential and current membership atomically with insertion.
const SESSION_SQL = "INSERT INTO sa_sessions(id,user_id,session_token_hash,expires_at) SELECT ?,u.id,?,? FROM sa_users u WHERE u.id=? AND u.password_hash=? AND u.password_algorithm=? AND " + ACTIVE + " RETURNING id";
const DUMMY = "0".repeat(64)+":"+"0".repeat(64);
const RECORD = /^[a-f0-9]{64}:[a-f0-9]{64}$/;
const fail = (status: number, code: string) => json(status,{ok:false,code});
export async function login(ctx: LoginContext): Promise<Response> {
  if(ctx.request.method!=="POST")return fail(405,"METHOD_NOT_ALLOWED");
  if(!sameOriginPost(ctx.request))return fail(403,"ORIGIN_DENIED");
  if(ctx.env?.SA_LOGIN_ENABLED!=="true"||!ctx.env.SA_DB)return fail(503,"LOGIN_UNAVAILABLE");
  const input=await readLoginInput(ctx.request);
  if(!input||/[\uD800-\uDFFF]/u.test(input.password))return fail(400,"INVALID_LOGIN_INPUT");
  const db=ctx.env.SA_DB;
  const budget=await reserveLoginBudget(db,ctx.env.SA_LOGIN_RATE_SECRET,ctx.request.headers.get("cf-connecting-ip")||"",input.email);
  if(!budget.allowed){
    const response=fail(budget.status,budget.status===429?"LOGIN_RATE_LIMITED":"LOGIN_UNAVAILABLE");
    response.headers.set("retry-after",String(budget.retryAfter));return response;
  }
  try {
    const user=await db.prepare(CREDENTIAL_SQL).bind(input.email).first<Credential>();
    const record=supportedPasswordAlgorithm(user?.password_algorithm) && typeof user.password_hash==="string" && RECORD.test(user.password_hash) ? user.password_hash : null;
    const algorithm=record&&user?.password_algorithm?user.password_algorithm:PASSWORD_ALGORITHM;
    let matches=false;
    try{matches=await verifyPassword(input.password,algorithm,record??DUMMY);}catch{return fail(503,"LOGIN_KDF_UNAVAILABLE");}
    if(!user||!record||!matches)return fail(401,"INVALID_CREDENTIALS");
    const session=await newSessionMaterial();
    const inserted=await db.prepare(SESSION_SQL).bind(session.id,session.tokenHash,session.expiresAt,user.id,record,algorithm).first<{id:string}>();
    if(!inserted||inserted.id!==session.id)return fail(401,"INVALID_CREDENTIALS");
    const response=json(200,{ok:true});
    response.headers.set("set-cookie",sessionCookie(session.token));
    return response;
  }catch{return fail(503,"LOGIN_UNAVAILABLE");}
}
