import {previewOnly} from "../../../workspace-v4/server/core-preview-guard.ts";
import {reviewBulkImport} from "../../../workspace-v4/server/review-bulk-import.ts";
export const onRequest=previewOnly(reviewBulkImport);
