import {webJobManagement} from "../../../workspace-v4/server/web-job-management.ts";
import {previewOnly} from "../../../workspace-v4/server/core-preview-guard.ts";
export const onRequest=previewOnly(webJobManagement);
