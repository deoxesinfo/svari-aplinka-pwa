import {dcPersonnelGrants} from "../../../workspace-v4/server/dc-personnel-grants.ts";
import {previewOnly} from "../../../workspace-v4/server/core-preview-guard.ts";
export const onRequest=previewOnly(dcPersonnelGrants);
