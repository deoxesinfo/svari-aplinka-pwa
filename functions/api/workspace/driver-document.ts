import {driverDocument} from "../../../workspace-v4/server/driver-document-handler.ts";
import {previewOnly} from "../../../workspace-v4/server/core-preview-guard.ts";
export const onRequest=previewOnly(driverDocument);
