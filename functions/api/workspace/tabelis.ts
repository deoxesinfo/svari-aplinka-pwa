import {tabelisHandler} from "../../../workspace-v4/server/tabelis-handler.ts";
import {previewOnly} from "../../../workspace-v4/server/core-preview-guard.ts";
export const onRequest=previewOnly(tabelisHandler);
