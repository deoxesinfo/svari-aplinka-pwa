import { timingSafeEqual } from "node:crypto";
import { Buffer } from "node:buffer";
import { hashNewPassword, validNewPassword } from "./security/password-kdf.ts";

type Statement = { bind(...args: unknown[]): Statement };
export interface BootstrapDB {
  prepare(sql: string): Statement;
  batch(statements: Statement[]): Promise<{success: boolean; meta?: {changes?: number}}[]>;
}
export interface BootstrapGrant {
  enabled?: string;
  tokenSha256?: string;
  expiresAt?: string;
  expectedEmail?: string;
}
export type BootstrapInput = { token: string; email: string; password: string; name: string; organizationName: string };
// No public route. Only a trusted, separately approved provisioning caller may supply the grant.
// D1 batch is transactional; a NOT NULL violation rejects nonempty databases, including concurrent attempts.
export const BOOTSTRAP_ORG_SQL = `INSERT INTO sa_organizations(id,name)
SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM sa_organizations)
 AND NOT EXISTS(SELECT 1 FROM sa_users)
 AND NOT EXISTS(SELECT 1 FROM sa_memberships)
 AND NOT EXISTS(SELECT 1 FROM sa_sessions)
 AND NOT EXISTS(SELECT 1 FROM sa_account_directory)
 THEN ? ELSE NULL END, ?`;
const EMAIL = /^[^\s@\x00-\x1f\x7f]+@[^\s@\x00-\x1f\x7f]+\.[^\s@\x00-\x1f\x7f]+$/;
const HEX = /^[a-f0-9]{64}$/;
const TOKEN = /^[A-Za-z0-9_-]{43}$/;
function textField(value: unknown): value is string {
  return typeof value === "string" && value === value.trim() && value.length >= 1 && value.length <= 120 && !/[\x00-\x1f\x7f]/.test(value);
}
async function grantValid(grant: BootstrapGrant, input: BootstrapInput): Promise<boolean> {
  if (grant?.enabled !== "true" || typeof grant.tokenSha256 !== "string" || !HEX.test(grant.tokenSha256) ||
      typeof grant.expiresAt !== "string" || typeof input?.token !== "string" || !TOKEN.test(input.token) ||
      typeof input.email !== "string" || input.email.length > 254 || !EMAIL.test(input.email) ||
      input.email !== input.email.trim().toLowerCase() || grant.expectedEmail !== input.email) return false;
  const remaining = Date.parse(grant.expiresAt) - Date.now();
  if (!Number.isFinite(remaining) || remaining <= 0 || remaining > 15 * 60 * 1000) return false;
  const digest = Buffer.from(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input.token)));
  return timingSafeEqual(digest, Buffer.from(grant.tokenSha256, "hex"));
}
export async function provisionInitialAdmin(db: BootstrapDB | undefined, grant: BootstrapGrant, input: BootstrapInput): Promise<{ok:true;organizationId:string;userId:string}|{ok:false;code:string}> {
  if (!db || !grant || !input) return {ok:false,code:"BOOTSTRAP_UNAVAILABLE"};
  try {
    if (!await grantValid(grant,input)) return {ok:false,code:"BOOTSTRAP_DENIED"};
    if (!textField(input.name) || !textField(input.organizationName) || !validNewPassword(input.password)) return {ok:false,code:"BOOTSTRAP_INPUT_INVALID"};
    const credentials = await hashNewPassword(input.password);
    // Expiration can pass during hashing; recheck before database write.
    if (!await grantValid(grant,input)) return {ok:false,code:"BOOTSTRAP_DENIED"};
    const organizationId = crypto.randomUUID(), userId = crypto.randomUUID();
    const statements = [
      db.prepare(BOOTSTRAP_ORG_SQL).bind(organizationId,input.organizationName),
      db.prepare("INSERT INTO sa_users(id,email,display_name,password_hash,password_algorithm) VALUES(?,?,?,?,?)").bind(userId,input.email,input.name,credentials.hash,credentials.algorithm),
      db.prepare("INSERT INTO sa_memberships(organization_id,user_id,role,active) VALUES(?,?,'admin',1)").bind(organizationId,userId),
      db.prepare("INSERT INTO sa_account_directory(organization_id,user_id,email,display_name,activation_required,activation_completed_at) VALUES(?,?,?,?,0,strftime('%Y-%m-%dT%H:%M:%fZ','now'))").bind(organizationId,userId,input.email,input.name),
    ];
    const result = await db.batch(statements);
    if (result.length !== statements.length || result.some(r=>r.success!==true||r.meta?.changes!==1)) return {ok:false,code:"BOOTSTRAP_UNCONFIRMED"};
    return {ok:true,organizationId,userId};
  } catch {return {ok:false,code:"BOOTSTRAP_UNCONFIRMED"};}
}
