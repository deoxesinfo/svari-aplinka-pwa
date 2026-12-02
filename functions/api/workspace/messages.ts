import {messages} from "../../../workspace-v4/server/messages.ts";
import {previewOnly} from "../../../workspace-v4/server/core-preview-guard.ts";
export const onRequest=previewOnly(messages);
