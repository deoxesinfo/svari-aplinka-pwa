import { cookieValue, sha256, json, type SAContext } from "./sa-v3-access.ts";

/** All browser mutations must use POST and an exact HTTPS Origin.
 * No Referer fallback, no CORS, and no caller-provided identity.
 */
export function sameOriginPost(request: Request): boolean {
  const url = new URL(request.url);
  const site = request.headers.get("sec-fetch-site");
  return request.method === "POST" && url.protocol === "https:" &&
    request.headers.get("origin") === url.origin &&
    (site === null || site === "same-origin");
}

const CLEAR_COOKIE = "__Host-sa_session=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0";
type RevocationStatement = { run(): Promise<{ success: boolean }> };
function loggedOut(): Response {
  const response = json(200, { ok: true });
  response.headers.set("set-cookie", CLEAR_COOKIE);
  return response;
}

/** Revokes only the opaque current session. No account-wide mutation.
 * Idempotent for absent, expired or already revoked cookies.
 */
export async function logout(ctx: SAContext): Promise<Response> {
  if (ctx.request.method !== "POST") return json(405, { ok: false, code: "METHOD_NOT_ALLOWED" });
  if (!sameOriginPost(ctx.request)) return json(403, { ok: false, code: "ORIGIN_DENIED" });
  const token = cookieValue(ctx.request);
  if (!token) return loggedOut();
  if (!ctx.env?.SA_DB) return json(503, { ok: false, code: "D1_BINDING_MISSING" });
  try {
    const stmt = ctx.env.SA_DB.prepare(
      "UPDATE sa_sessions SET revoked_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') " +
      "WHERE session_token_hash=? AND revoked_at IS NULL"
    ).bind(await sha256(token)) as unknown as RevocationStatement;
    const result = await stmt.run();
    if (result?.success !== true) return json(503, { ok: false, code: "SESSION_REVOCATION_FAILED" });
    return loggedOut();
  } catch {
    return json(503, { ok: false, code: "SESSION_REVOCATION_FAILED" });
  }
}
