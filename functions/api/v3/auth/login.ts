import { login, type LoginContext } from "../../../../server/sa-v3-login.ts";
/** Disabled unless the deployment explicitly enables SA_LOGIN_ENABLED. */
export const onRequest = (ctx: LoginContext): Promise<Response> => login(ctx);
