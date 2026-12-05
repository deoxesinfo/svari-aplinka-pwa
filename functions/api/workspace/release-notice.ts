import {releaseNotice} from "../../../workspace-v4/server/release-notice.ts";
import {previewOnly} from "../../../workspace-v4/server/core-preview-guard.ts";
export const onRequest=previewOnly(releaseNotice);
