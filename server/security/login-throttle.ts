import type { D1Binding } from "../sa-v3-access.ts";
/** Persistent, atomic fixed-window reservations. Not a password verifier.
 * Run only after request-origin/body validation, before expensive hashing.
 * A dedicated 256-bit server secret is required for pseudonymous counter keys.
 */
export const RESERVE_LOGIN_ATTEMPT_SQL = "INSERT INTO sa_login_rate_limits (scope_key, window_start, attempts)\nVALUES (?, ?, 1)\nON CONFLICT(scope_key) DO UPDATE SET\n window_start=excluded.window_start,\n attempts=CASE WHEN sa_login_rate_limits.window_start=excluded.window_start\n THEN sa_login_rate_limits.attempts+1 ELSE 1 END\nWHERE sa_login_rate_limits.window_start < excluded.window_start\n OR (sa_login_rate_limits.window_start=excluded.window_start\n AND sa_login_rate_limits.attempts < ?)\nRETURNING attempts";
export const LOGIN_WINDOW_SECONDS = 600;
const WINDOW_LIMITS = { global: 300, ip: 30, email: 8 } as const;
type Scope = keyof typeof WINDOW_LIMITS;
type Outcome = { allowed: true } | { allowed: false; status: 429 | 503; retryAfter: number };
async function pseudonym(key: CryptoKey, scope: Scope, value: string): Promise<string> {
 const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(scope+"\u0000"+value)));
 return scope+":"+Array.from(sig, b=>b.toString(16).padStart(2,"0")).join("");
}
async function reserve(db: D1Binding, key: string, window: number, limit: number): Promise<boolean> {
 const row = await db.prepare(RESERVE_LOGIN_ATTEMPT_SQL).bind(key,window,limit).first<{attempts:number}>();
 return row !== null && Number.isInteger(row.attempts) && row.attempts >= 1 && row.attempts <= limit;
}
/** trustedIp MUST be obtained from Cloudflare-managed CF-Connecting-IP at the
 * public edge, never from X-Forwarded-For or request body. For tests inject fixtures.
 * Global budget bounds new keys and expensive work. It also permits a global
 * denial-of-service under sustained abuse; monitor and add provider edge defense.
 */
export async function reserveLoginBudget(db: D1Binding | undefined, secretHex: string | undefined, trustedIp: string, normalizedEmail: string, now = Date.now()): Promise<Outcome> {
 const unavailable: Outcome = {allowed:false,status:503,retryAfter:60};
 if (!db || typeof secretHex !== "string" || !/^[0-9a-f]{64}$/.test(secretHex) ||
     !/^[0-9a-fA-F:.]{3,45}$/.test(trustedIp) || !normalizedEmail || normalizedEmail.length>254 ||
     !Number.isSafeInteger(now) || now<0) return unavailable;
 const seconds=Math.floor(now/1000);
 const start=Math.floor(seconds/LOGIN_WINDOW_SECONDS)*LOGIN_WINDOW_SECONDS;
 const denied: Outcome={allowed:false,status:429,retryAfter:start+LOGIN_WINDOW_SECONDS-seconds};
 try {
  const raw=Uint8Array.from(secretHex.match(/../g)!,x=>parseInt(x,16));
  const key=await crypto.subtle.importKey("raw",raw,{name:"HMAC",hash:"SHA-256"},false,["sign"]);
  // Sequential, atomic reservations per scope. Denials intentionally do not refund.
  if(!await reserve(db,"global",start,WINDOW_LIMITS.global))return denied;
  if(!await reserve(db,await pseudonym(key,"ip",trustedIp.toLowerCase()),start,WINDOW_LIMITS.ip))return denied;
  if(!await reserve(db,await pseudonym(key,"email",normalizedEmail),start,WINDOW_LIMITS.email))return denied;
  return {allowed:true};
 } catch {return unavailable;}
}
/** Bounded maintenance; call only from separately reviewed scheduled maintenance,
 * never an unauthenticated route. No automatic task is enabled by this module.
 */
export const PRUNE_LOGIN_COUNTERS_SQL = "DELETE FROM sa_login_rate_limits WHERE scope_key IN (SELECT scope_key FROM sa_login_rate_limits WHERE window_start < ? ORDER BY window_start LIMIT 1000)";
