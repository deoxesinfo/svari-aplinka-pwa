import {readCorePage} from "../../../workspace-v4/server/read-core-page.ts";
import {previewOnly} from "../../../workspace-v4/server/core-preview-guard.ts";
export const onRequest=previewOnly(ctx=>readCorePage(ctx));
