import {staffPreviewOnly} from "../../../workspace-v4/server/staff-preview-guard.ts";
import {completeWorkerJob} from "../../../workspace-v4/server/complete-worker-job.ts";
export const onRequest=staffPreviewOnly(completeWorkerJob);
