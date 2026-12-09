import {previewOnly} from "../../../workspace-v4/server/core-preview-guard.ts";
import {selfPassword} from "../../../workspace-v4/server/self-password.ts";
export const onRequest=previewOnly(selfPassword);
