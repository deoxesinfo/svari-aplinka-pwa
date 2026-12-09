import {privateVehicleGrants} from "../../../workspace-v4/server/private-vehicle-grants.ts";
import {previewOnly} from "../../../workspace-v4/server/core-preview-guard.ts";
export const onRequest=previewOnly(privateVehicleGrants);
