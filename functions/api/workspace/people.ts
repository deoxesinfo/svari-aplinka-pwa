import {writePerson} from "../../../workspace-v4/server/write-person.ts";
import {previewOnly} from "../../../workspace-v4/server/core-preview-guard.ts";
export const onRequest=previewOnly(ctx=>writePerson(ctx));
