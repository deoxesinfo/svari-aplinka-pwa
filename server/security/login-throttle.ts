/** Staged D1 admission guard; no password verification or route. */
export interface ThrottleDB {
 prepare(sql: string): { bind(...args: unknown[]): { first<T>(): Promise<T | null> } };
}
export const RESERVE_LOGIN_ATTEMPT_SQL = `INSERT INTO sa_login_rate_limits(scope_key,window_start,attempts)
VALUES (?, CAST(strftime('%s','now') AS INTEGER)/600*600, 1)
ON CONFLICT(scope_key) DO UPDATE SET
window_start=excluded.window_start,
attempts=CASE WHEN excluded.window_start>sa_login_rate_limits.window_start THEN 1 ELSE sa_login_rate_limits.attempts+1 END
WHERE excluded.window_start>sa_login_rate_limits.window_start OR
(excluded.window_start=sa_login_rate_limits.window_start AND sa_login_rate_limits.attempts<?)
RETURNING attempts`;
export const LOGIN_WINDOW_SECONDS = 600;
const WINDOW_LIMITS = {global:100,ip:30,email:8} as const;
type Outcome = {allowed:true}|{allowed:false;status:429|503;retryAfter:number};
async function pseudonym(key: CryptoKey, scope: 'ip'|'email', value: string): Promise<string> {
 const bytes = new Uint8Array(await crypto.subtle.sign('HMAC',key,new TextEncoder().encode(scope+'\0'+value)));
 return scope+':'+(new DataView(bytes.buffer).getUint16(0)%8192).toString(16).padStart(4,'0');
}
async function reserve(db: ThrottleDB,key:string,limit:number):Promise<boolean>{
 const row=await db.prepare(RESERVE_LOGIN_ATTEMPT_SQL).bind(key,limit).first<{attempts:number}>();
 if(row===null)return false;
 if(!Number.isInteger(row.attempts)||row.attempts<1||row.attempts>limit)throw Error('THROTTLE_INVALID_RESULT');
 return true;
}
/** Use only Cloudflare-managed ingress IP, never caller JSON or forwarded headers. */
export async function reserveLoginBudget(db:ThrottleDB|undefined,secretHex:string|undefined,trustedIp:string,normalizedEmail:string):Promise<Outcome>{
 const unavailable:Outcome={allowed:false,status:503,retryAfter:60};
 const denied:Outcome={allowed:false,status:429,retryAfter:LOGIN_WINDOW_SECONDS};
 if(!db||typeof secretHex!=='string'||!/^[a-f0-9]{64}$/.test(secretHex)||! /^[0-9a-fA-F:.]{3,45}$/.test(trustedIp)||!normalizedEmail||normalizedEmail.length>254||normalizedEmail!==normalizedEmail.trim().toLowerCase())return unavailable;
 try{
 const raw=Uint8Array.from(secretHex.match(/../g)??[],s=>parseInt(s,16));
 const key=await crypto.subtle.importKey('raw',raw,{name:'HMAC',hash:'SHA-256'},false,['sign']);
 if(!await reserve(db,'global',WINDOW_LIMITS.global))return denied;
 if(!await reserve(db,await pseudonym(key,'ip',trustedIp.toLowerCase()),WINDOW_LIMITS.ip))return denied;
 if(!await reserve(db,await pseudonym(key,'email',normalizedEmail),WINDOW_LIMITS.email))return denied;
 return {allowed:true};
 }catch{return unavailable;}
}
