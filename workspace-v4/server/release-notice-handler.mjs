import {RELEASE_NOTICE,RELEASE_ORDINAL,releaseOrdinal,knownReleaseVersion} from "../src/lib/release-notice.mjs";
import {readNoticeSQL,acknowledgeNoticeSQL,noticeResponse,validAcknowledge} from "./release-notice-contract.mjs";
// The actual HTTP handler is exported for request-level tests with a synthetic D1 binding.
export async function handleReleaseNotice(ctx,{dispatch,json,cookieValue,sha256,accessSQL,sameOriginPost}){
 const {request,env}=ctx,post=request.method==="POST",fail=(status,code)=>json(status,{ok:false,code});
 if(!post&&request.method!=="GET")return fail(405,"METHOD_NOT_ALLOWED");
 if(new URL(request.url).search)return fail(400,"NOTICE_REQUEST_INVALID");
 if(post&&!sameOriginPost(request))return fail(403,"ORIGIN_DENIED");
 const version=request.headers.get("x-sa-release");
 if(post&&!knownReleaseVersion(version))return fail(409,"NOTICE_VERSION_CHANGED");
 if(post&&!await validAcknowledge(request,true))return fail(400,"NOTICE_REQUEST_INVALID");
 const token=cookieValue(request);if(!token)return fail(401,"LOGIN_REQUIRED");
 try{
  const auth=await dispatch({...ctx,request:new Request(request.url,{method:"GET",headers:{cookie:request.headers.get("cookie")||""}})},"access");
  if(auth.status!==200)return auth;
  const p=await auth.json();
  if(!p.ok||!["admin","worker","manager"].includes(p.role)||!p.organization?.id||!p.user?.id)return fail(403,"NOTICE_ACCESS_DENIED");
  const hash=await sha256(token),db=env.SA_DB;
  const read=db.prepare(readNoticeSQL(accessSQL)).bind(hash);
  if(!post){const row=await read.first();return json(200,noticeResponse(row,p));}
  // Monotonic account cursor. Legacy clients remain oldest-first; explicit bulk acknowledges only through the displayed version.
  const before=await read.first(),prior=noticeResponse(before,p),ordinal=releaseOrdinal(version);
  if(ordinal<=before.last_release)return json(200,prior);
  const all=request.headers.get("x-sa-release-mode")==="all";
  if(!all&&prior.notices[0]?.version!==version)return fail(409,"NOTICE_CONFIRM_OLDEST_FIRST");
  if(all&&!prior.notices.some(n=>n.version===version))return fail(409,"NOTICE_VERSION_CHANGED");
  const write=db.prepare(acknowledgeNoticeSQL(accessSQL)).bind(ordinal,hash,p.organization.id,p.user.id);
  const results=await db.batch([write,read]);
  const wrote=results?.[0]?.results?.[0],stored=results?.[1]?.results?.[0];
  if(results?.length!==2||results.some(r=>r?.success!==true)||!wrote||!Number.isSafeInteger(wrote.last_release)||wrote.last_release<ordinal||!stored)return fail(409,"NOTICE_WRITE_UNCONFIRMED");
  const result=noticeResponse(stored,p);
  if(result.notices.some(n=>n.version===version))return fail(409,"NOTICE_WRITE_UNCONFIRMED");
  return json(200,result);
 }catch{return fail(503,"NOTICE_DATABASE_UNCONFIRMED");}
}
