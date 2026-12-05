import {dispatch} from "../../server/sa-v4-auth.ts";
import {json,cookieValue,sha256} from "../../server/sa-v3-access.ts";
import {CURRENT_ACCESS_SQL} from "../../server/sa-v3-current-access.ts";
import {sameOriginPost} from "../../server/security/request-origin.ts";
import {handleReleaseNotice} from "./release-notice-handler.mjs";
export function releaseNotice(ctx){
 return handleReleaseNotice(ctx,{dispatch,json,cookieValue,sha256,accessSQL:CURRENT_ACCESS_SQL,sameOriginPost});
}
