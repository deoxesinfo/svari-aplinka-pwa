import {writeRecruitment} from "../../../workspace-v4/server/write-recruitment.ts";
import {previewOnly} from "../../../workspace-v4/server/core-preview-guard.ts";
export const onRequest=previewOnly(ctx=>writeRecruitment(ctx));
