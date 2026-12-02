import {writeSchedule} from "../../../workspace-v4/server/write-schedule.ts";
import {previewOnly} from "../../../workspace-v4/server/core-preview-guard.ts";
export const onRequest=previewOnly(ctx=>writeSchedule(ctx));
