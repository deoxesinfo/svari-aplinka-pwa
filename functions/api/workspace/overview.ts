import {readOverview} from "../../../workspace-v4/server/read-overview.ts";
export const onRequest=ctx=>readOverview(ctx);
