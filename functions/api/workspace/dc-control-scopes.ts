import {dcControlScopes} from "../../../workspace-v4/server/dc-control-scopes.ts";
import {previewOnly} from "../../../workspace-v4/server/core-preview-guard.ts";
export const onRequest=previewOnly(dcControlScopes);
