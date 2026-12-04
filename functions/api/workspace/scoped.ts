import {readScopedCore} from "../../../workspace-v4/server/read-scoped-core.ts";
import {staffPreviewOnly} from "../../../workspace-v4/server/staff-preview-guard.ts";
import {writeScopedCore} from "../../../workspace-v4/server/write-scoped-core.ts";
export const onRequest=staffPreviewOnly(ctx=>ctx.request.method==="POST"?writeScopedCore(ctx):readScopedCore(ctx));
