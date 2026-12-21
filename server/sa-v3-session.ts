import { cookieValue, sha256, json, type SAContext } from "./sa-v3-access.ts";

import { sameOriginPost } from "./security/request-origin.ts";
export { sameOriginPost } from "./security/request-origin.ts";

const CLEAR_COOKIE = "__Host-sa_session=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0";
type RevocationStatement = { run(): Promise<{ success: boolean }> };
function loggedOut(): Response {
  const response = json(200, { ok: true });
  response.headers.set("set-cookie", CLEAR_COOKIE);
  return response;
}

// Pages may deliver an empty HTTP POST as a non-null ReadableStream.
// Require zero actual bytes; keep a total deadline and reject unexpected payloads.
// Origin and method validation still run before reading the body.
async function emptyLogoutBody(request: Request): Promise<boolean> {
  const length = request.headers.get("content-length");
  if (length !== null && !/^0+$/.test(length)) return false;
  if (request.body === null) return true;
  if (request.body.locked) return false;
  const reader = request.body.getReader();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let exhausted = false;
  try {
    const deadline = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(Error("LOGOUT_BODY_TIMEOUT")), 3000);
    });
    for (let reads = 0; reads < 8; reads++) {
      const { done, value } = await Promise.race([reader.read(), deadline]);
      if (done) { exhausted = true; return true; }
      if (!value || value.byteLength !== 0) return false;
    }
    return false;
  } catch { return false; }
  finally {
    clearTimeout(timer);
    if (!exhausted) void reader.cancel().catch(() => {});
    try { reader.releaseLock(); } catch {}
  }
}

/** Revokes only the opaque current session. No account-wide mutation.
 * Idempotent for absent, expired or already revoked cookies.
 */
export async function logout(ctx: SAContext): Promise<Response> {
  if (ctx.request.method !== "POST") return json(405, { ok: false, code: "METHOD_NOT_ALLOWED" });
  if (!sameOriginPost(ctx.request)) return json(403, { ok: false, code: "ORIGIN_DENIED" });
  if(!await emptyLogoutBody(ctx.request)) return json(400, {ok:false,code:"BODY_NOT_ALLOWED"});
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
