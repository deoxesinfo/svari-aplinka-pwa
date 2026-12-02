import {accountAdmin} from "../../../workspace-v4/server/account-admin.ts";
import {previewOnly} from "../../../workspace-v4/server/core-preview-guard.ts";
export const onRequest=previewOnly(accountAdmin);
