import {readScopedCore} from "../../../workspace-v4/server/read-scoped-core.ts";
import {staffPreviewOnly} from "../../../workspace-v4/server/staff-preview-guard.ts";
export const onRequest=staffPreviewOnly(readScopedCore);
