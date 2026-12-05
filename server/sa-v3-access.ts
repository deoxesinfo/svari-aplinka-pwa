import { sameOriginPost } from "./security/request-origin.ts";
/**
 * ŠA V3.0 D1/Cloudflare Pages read-only access foundation.
 * Deliberately fail-closed: no signup, bootstrap, authentication bypass, mutation, or fallback.
 * A separate audited login service MUST issue opaque 256-bit sessions before these endpoints can work.
 */
export interface PreparedD1 {
  bind(...args: unknown[]): PreparedD1;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
}
export interface D1Binding {
  prepare(sql: string): PreparedD1;
}
export interface SAEnv { SA_DB?: D1Binding }
export interface SAContext { request: Request; env: SAEnv }
export type Role = "admin" | "manager" | "worker";
export type Module = "addresses" | "jobs" | "people";
export type SessionUser = { id: string; email: string; displayName: string };
export type Access = { user: SessionUser; organizationId: string; role: Role };
type SessionRow = { user_id: string; email: string; display_name: string };
type MembershipRow = { role: string };
type PermissionRow = { access: string };
const UUID = /^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const SESSION = /^[a-zA-Z0-9_-]{43,86}$/;
const COOKIE = "__Host-sa_session";
const PERMISSIONS = new Set(["none", "view", "edit"]);
const PAGE_SIZE = 200;
const MAX_PAGE = 500;
function readPage(request: Request): number | Response {
  const values = new URL(request.url).searchParams.getAll("page");
  if (values.length === 0) return 1;
  const rawPage = values[0];
  if (values.length !== 1 || typeof rawPage !== "string" ||
      !/^[1-9][0-9]{0,2}$/.test(rawPage)) {
    return error(400, "PAGE_INVALID");
  }
  const page = Number(rawPage);
  return page <= MAX_PAGE ? page : error(400, "PAGE_INVALID");
}
function pageResponse<T>(rows: T[], page: number, transform: (row: T) => unknown): Response {
  if (page === MAX_PAGE && rows.length > PAGE_SIZE) return error(413, "PAGE_LIMIT_REACHED");
  const hasMore = rows.length > PAGE_SIZE;
  return json(200, {
    ok: true, items: rows.slice(0, PAGE_SIZE).map(transform),
    page, pageSize: PAGE_SIZE, nextPage: hasMore ? page + 1 : null
  });
}
export function json(status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), { status, headers: {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "x-content-type-options": "nosniff",
    "referrer-policy": "no-referrer",
    "x-frame-options": "DENY",
    "content-security-policy": "default-src 'none'; frame-ancestors 'none'",
  }});
}
const error = (status: number, code: string): Response =>
  json(status, { ok: false, code });
export function cookieValue(request: Request): string | null {
  const header = request.headers.get("cookie") || "";
  const matches = header.split(";").map(s => s.trim()).filter(s => s.startsWith(COOKIE + "="));
  if (matches.length !== 1) return null;
  const onlyCookie = matches[0];
  if (typeof onlyCookie !== "string") return null;
  const token = onlyCookie.slice(COOKIE.length + 1);
  return SESSION.test(token) ? token : null;
}
export async function sha256(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value);
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  return Array.from(digest, b => b.toString(16).padStart(2, "0")).join("");
}
export async function sessionUser(ctx: SAContext): Promise<SessionUser | Response> {
  if (!ctx.env?.SA_DB) return error(503, "D1_BINDING_MISSING");
  const token = cookieValue(ctx.request);
  if (!token) return error(401, "LOGIN_REQUIRED");
  try {
    const row = await ctx.env.SA_DB.prepare(
      "SELECT u.id AS user_id,u.email,u.display_name FROM sa_sessions s " +
      "JOIN sa_users u ON u.id=s.user_id WHERE s.session_token_hash=? " +
      "AND s.revoked_at IS NULL AND s.expires_at > strftime('%Y-%m-%dT%H:%M:%fZ','now') " +
      "AND u.suspended_at IS NULL AND u.deleted_at IS NULL LIMIT 1"
    ).bind(await sha256(token)).first<SessionRow>();
    if (!row?.user_id || !row.email) return error(401, "LOGIN_REQUIRED");
    return { id: row.user_id, email: row.email, displayName: row.display_name || "" };
  } catch {
    return error(503, "AUTH_DATABASE_UNAVAILABLE");
  }
}
function isResponse(value: unknown): value is Response {
  return value instanceof Response;
}
export async function requireAccess(ctx: SAContext, module: Module, action: "read"|"write" = "read"): Promise<Access | Response> {
  if (!["addresses","jobs","people"].includes(module) || !["read","write"].includes(action)) return error(403,"ACCESS_DENIED");
  if (action === "write" && !sameOriginPost(ctx.request)) return error(403,"ORIGIN_DENIED");
  const identity = await sessionUser(ctx);
  if (isResponse(identity)) return identity;
  // A client-supplied org is NEVER trusted by itself: check active membership in D1.
  const org = ctx.request.headers.get("x-organization-id")?.trim() || "";
  if (!UUID.test(org)) return error(400, "ORGANIZATION_REQUIRED");
  try {
    const membership = await ctx.env.SA_DB!.prepare(
      "SELECT role FROM sa_memberships WHERE organization_id=? AND user_id=? AND active=1 " +
      "AND EXISTS (SELECT 1 FROM sa_account_directory d " +
      "WHERE d.organization_id=sa_memberships.organization_id " +
      "AND d.user_id=sa_memberships.user_id " +
      "AND d.suspended_at IS NULL AND d.deleted_at IS NULL " +
      "AND (d.activation_required=0 OR d.activation_completed_at IS NOT NULL)) LIMIT 1"
    ).bind(org, identity.id).first<MembershipRow>();
    if (!membership || !["admin", "manager", "worker"].includes(membership.role))
      return error(403, "ACCESS_DENIED");
    const role = membership.role as Role;
    // Staging safeguard: the old worker row-scope is not yet available in D1.
    if (role === "worker") return error(403,"ASSIGNMENT_SCOPE_NOT_READY");
    if (role !== "admin") {
      const row = await ctx.env.SA_DB!.prepare(
        "SELECT access FROM sa_user_permissions WHERE organization_id=? AND user_id=? AND module=? LIMIT 1"
      ).bind(org, identity.id, module).first<PermissionRow>();
      if (!row || !PERMISSIONS.has(row.access) || row.access === "none" || (action === "write" && row.access !== "edit"))
        return error(403, "ACCESS_DENIED");
    }
    return { user: identity, organizationId: org, role };
  } catch {
    return error(503, "ACCESS_DATABASE_UNAVAILABLE");
  }
}
export async function ownOrganizations(ctx: SAContext): Promise<Response> {
  const user = await sessionUser(ctx);
  if (isResponse(user)) return user;
  try {
    const rows = await ctx.env.SA_DB!.prepare(
      "SELECT o.id,o.name,m.role FROM sa_memberships m " +
      "JOIN sa_organizations o ON o.id=m.organization_id " +
      "JOIN sa_account_directory d ON d.organization_id=m.organization_id AND d.user_id=m.user_id " +
      "WHERE m.user_id=? AND m.active=1 AND d.suspended_at IS NULL " +
      "AND d.deleted_at IS NULL AND (d.activation_required=0 OR d.activation_completed_at IS NOT NULL) " +
      "ORDER BY o.name ASC LIMIT 20"
    ).bind(user.id).all<{id:string;name:string;role:Role}>();
    return json(200, { ok:true, user, organizations: rows.results });
  } catch {
    return error(503, "ACCESS_DATABASE_UNAVAILABLE");
  }
}
export async function readOwnedCollection(ctx: SAContext, module: Extract<Module, "addresses" | "jobs">): Promise<Response> {
  const auth = await requireAccess(ctx, module);
  if (isResponse(auth)) return auth;
  const page = readPage(ctx.request);
  if (isResponse(page)) return page;
  // Whitelist the table name before interpolation; all user input is D1-bound.
  const table = module === "addresses" ? "sa_addresses" : "sa_jobs";
  try {
    const rows = await ctx.env.SA_DB!.prepare(
      "SELECT id,data_json,status,updated_at,archived_at FROM " + table +
      " WHERE organization_id=? AND deleted_at IS NULL " +
      "ORDER BY updated_at DESC,id DESC LIMIT ? OFFSET ?"
    ).bind(auth.organizationId,PAGE_SIZE+1,(page-1)*PAGE_SIZE)
     .all<{id:string;data_json:string;status:string;updated_at:string;archived_at:string|null}>();
    return pageResponse(rows.results,page,row => ({
      id: row.id, data: JSON.parse(row.data_json), status: row.status,
      updatedAt: row.updated_at, archivedAt: row.archived_at,
    }));
  } catch {
    return error(503, "DATA_UNAVAILABLE");
  }
}

/** PWA worker/personnel directory – per-company read scope only. */
function privatePersonnelData(raw:string,role:Role){
  const data=JSON.parse(raw);
  if(role!=="admin"&&data&&typeof data==="object"&&!Array.isArray(data))for(const field of ["homeAddress","homeCity","homeCityOther"])delete data[field];
  return data;
}
export async function readOwnedPeople(ctx: SAContext): Promise<Response> {
  const auth = await requireAccess(ctx,"people");
  if (isResponse(auth)) return auth;
  const page = readPage(ctx.request);
  if (isResponse(page)) return page;
  try {
    const rows = await ctx.env.SA_DB!.prepare(
      "SELECT id,data_json,status,updated_at FROM sa_people " +
      "WHERE organization_id=? AND deleted_at IS NULL " +
      "ORDER BY updated_at DESC,id DESC LIMIT ? OFFSET ?"
    ).bind(auth.organizationId,PAGE_SIZE+1,(page-1)*PAGE_SIZE)
     .all<{id:string;data_json:string;status:string;updated_at:string}>();
    return pageResponse(rows.results,page,row=>({
      id:row.id,data:privatePersonnelData(row.data_json,auth.role),status:row.status,updatedAt:row.updated_at,
    }));
  } catch {
    return error(503,"DATA_UNAVAILABLE");
  }
}
/** Recruitment links are ADMIN ONLY, matching the existing LIVE cloud-sync rules. */
export async function readOwnedRecruitmentLinks(ctx: SAContext): Promise<Response> {
  const auth = await requireAccess(ctx,"people");
  if (isResponse(auth)) return auth;
  if (auth.role !== "admin") return error(403,"ACCESS_DENIED");
  const page = readPage(ctx.request);
  if (isResponse(page)) return page;
  try {
    const rows = await ctx.env.SA_DB!.prepare(
      "SELECT id,data_json,created_at FROM sa_recruitment_links " +
      "WHERE organization_id=? ORDER BY created_at DESC,id DESC LIMIT ? OFFSET ?"
    ).bind(auth.organizationId,PAGE_SIZE+1,(page-1)*PAGE_SIZE)
     .all<{id:string;data_json:string;created_at:string}>();
    return pageResponse(rows.results,page,row=>({
      id:row.id,data:JSON.parse(row.data_json),createdAt:row.created_at,
    }));
  } catch {
    return error(503,"DATA_UNAVAILABLE");
  }
}
