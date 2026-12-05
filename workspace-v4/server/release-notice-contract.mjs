import {RELEASE_NOTICE,RELEASE_ORDINAL} from "../src/lib/release-notice.mjs";
const table="sa_release_notice_acknowledgements";
// The session query supplies both tenant and user; no browser-supplied identity is accepted.
export const readNoticeSQL=accessSQL=>"SELECT actor.userId,actor.organizationId,COALESCE(a.last_release,0) AS last_release FROM ("+accessSQL+") actor LEFT JOIN "+table+" a ON a.organization_id=actor.organizationId AND a.user_id=actor.userId";
export const acknowledgeNoticeSQL=accessSQL=>"INSERT INTO "+table+"(organization_id,user_id,last_release) SELECT actor.organizationId,actor.userId,? FROM ("+accessSQL+") actor WHERE actor.organizationId=? AND actor.userId=? ON CONFLICT(organization_id,user_id) DO UPDATE SET last_release=MAX(last_release,excluded.last_release) RETURNING last_release";
export function noticeResponse(row,principal){
 if(!row||row.userId!==principal.user.id||row.organizationId!==principal.organization.id||!Number.isSafeInteger(row.last_release)||row.last_release<0)throw Error("NOTICE_ACCESS_UNCONFIRMED");
 return {ok:true,notice:row.last_release>=RELEASE_ORDINAL?null:RELEASE_NOTICE};
}
export function validAcknowledge(request){
 return request.body===null&&!new URL(request.url).search&&request.headers.get("x-sa-release")===RELEASE_NOTICE.version;
}
