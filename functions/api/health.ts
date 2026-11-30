/**
 * ŠA V3.0 Cloudflare Pages infrastructure-only probe.
 * This route never creates data or authenticates users. 200 means ONLY
 * that the D1 binding and initial empty schema are reachable.
 * It does NOT mean the application or its access controls are ready.
 */
interface DbResult {
  first(): Promise<unknown>;
}
interface DbBinding {
  prepare(sql: string): DbResult;
}
interface Env {
  SA_DB?: DbBinding;
  SA_PHOTOS?: unknown;
}
interface PagesContext {
  env: Env;
}
function json(status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
    },
  });
}
export async function onRequestGet({ env }: PagesContext): Promise<Response> {
  if (!env?.SA_DB) return json(503, { ok: false, stage: "foundation", code: "D1_BINDING_MISSING" });
  try {
    const row = await env.SA_DB.prepare(
      "SELECT version FROM sa_schema_versions WHERE version = '0001'"
    ).first();
    if (!row) return json(503, { ok: false, stage: "foundation", code: "SCHEMA_NOT_APPLIED" });
    return json(200, {
      ok: true,
      stage: "foundation",
      schema: "0001",
      photoBindingPresent: Boolean(env.SA_PHOTOS),
    });
  } catch {
    // No DB internals, SQL text, provider response, or credentials in HTTP errors.
    return json(503, { ok: false, stage: "foundation", code: "DATABASE_NOT_READY" });
  }
}
