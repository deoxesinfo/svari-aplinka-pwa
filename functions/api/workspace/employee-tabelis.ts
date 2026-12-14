import {employeeTabelisHandler} from "../../../workspace-v4/server/employee-tabelis-handler.ts";
import {previewOnly} from "../../../workspace-v4/server/core-preview-guard.ts";
export const onRequest=previewOnly(employeeTabelisHandler);
