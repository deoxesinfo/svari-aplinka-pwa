import {readHistory} from "../../../workspace-v4/server/read-history.ts";
import {previewOnly} from "../../../workspace-v4/server/core-preview-guard.ts";
export const onRequest=previewOnly(readHistory);
