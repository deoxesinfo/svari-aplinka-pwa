import {dispatch} from "../../server/sa-v4-auth.ts";
import {json,cookieValue,sha256} from "../../server/sa-v3-access.ts";
import {CURRENT_ACCESS_SQL} from "../../server/sa-v3-current-access.ts";
import {sameOriginPost} from "../../server/security/request-origin.ts";
import {RELEASE_ORDINAL} from "../src/lib/release-notice.mjs";
import {readNoticeSQL,acknowledgeNoticeSQL,noticeResponse,validAcknowledge} from "./release-notice-contract.mjs";
export async function releaseNotice(ctx){
 const {request,env}=ctx,post=request.method==="POST";
 if(!post&&request.method!=="GET")return json(405,{ok:false,code:"METHOD_NOT_ALLOWED"});
 if(new URL(request.url).search)return json(400,{ok:false,code:"NOTICE_REQUEST_INVALID"});
 if(post&&!sameOriginPost(request))return json(403,{ok:false,code:"ORIGIN_DENIED"});
 if(post&&!validAcknowledge(request))return json(409,{ok:false,code:"NOTICE_VERSION_CHANGED"});
 const token=cookieValue(request);if(!token)return json(401,{ok:false,code:"LOGIN_REQUIRED"});
 const auth=await dispatch({...ctx,request:new Request(request.url,{headers:{cookie:request.headers.get("cookie")||""}})},"access");
 if(auth.status!==200)return auth;
 const p=await auth.json();
 if(!p.ok||!["admin","worker","manager"].includes(p.role)||!p.organization?.id||!p.user?.id)return json(403,{ok:false,code:"NOTICE_ACCESS_DENIED"});
 try{
  const hash=await sha256(token),db=env.SA_DB;
  if(post){
   const row=await db.prepare(acknowledgeNoticeSQL(CURRENT_ACCESS_SQL)).bind(RELEASE_ORDINAL,hash,p.organization.id,p.user.id).first();
   if(!row||!Number.isSafeInteger(row.last_release)||row.last_release<RELEASE_ORDINAL)return json(409,{ok:false,code:"NOTICE_WRITE_UNCONFIRMED"});
   return json(200,{ok:true,notice:null});
  }
  const row=await db.prepare(readNoticeSQL(CURRENT_ACCESS_SQL)).bind(hash).first();
  return json(200,noticeResponse(row,p));
 }catch{return json(503,{ok:false,code:"NOTICE_UNCONFIRMED"});}
}
