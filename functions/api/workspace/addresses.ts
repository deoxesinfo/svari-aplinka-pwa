import {writeCore} from "../../../workspace-v4/server/write-core.ts";
import {previewOnly} from "../../../workspace-v4/server/core-preview-guard.ts";
export const onRequest=previewOnly(ctx=>writeCore(ctx,"addresses"));
