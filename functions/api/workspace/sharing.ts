import {staffSharing} from "../../../workspace-v4/server/staff-sharing.ts";
import {previewOnly} from "../../../workspace-v4/server/core-preview-guard.ts";
export const onRequest=previewOnly(staffSharing);
