import {inventoryMedia} from "../../../workspace-v4/server/inventory-media.ts";
import {previewOnly} from "../../../workspace-v4/server/core-preview-guard.ts";
export const onRequest=previewOnly(inventoryMedia);
