import { logout } from "../../../../server/sa-v3-session.ts";
import { json, type SAContext } from "../../../../server/sa-v3-access.ts";
export const onRequest = (ctx: SAContext): Promise<Response> =>
  ctx.request.method === "POST"
    ? logout(ctx)
    : Promise.resolve(json(405, { ok: false, code: "METHOD_NOT_ALLOWED" }));
