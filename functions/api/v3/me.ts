import { ownOrganizations, type SAContext } from "../../../server/sa-v3-access";
export const onRequestGet = (ctx: SAContext): Promise<Response> => ownOrganizations(ctx);
