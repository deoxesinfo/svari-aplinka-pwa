import {inventory} from "../../../workspace-v4/server/inventory-handler.ts";
import {previewOnly} from "../../../workspace-v4/server/core-preview-guard.ts";
export const onRequest=previewOnly(inventory);
