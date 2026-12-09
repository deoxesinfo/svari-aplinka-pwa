import {RELEASE_NOTICE,RELEASE_ORDINAL,releaseOrdinal,knownReleaseVersion,pendingReleaseNotices} from "../src/lib/release-notice.mjs";
const table="sa_release_notice_acknowledgements";
// The session query supplies both tenant and user; no browser-supplied identity is accepted.
export const readNoticeSQL=accessSQL=>"SELECT actor.userId,actor.organizationId,COALESCE(a.last_release,0) AS last_release FROM ("+accessSQL+") actor LEFT JOIN "+table+" a ON a.organization_id=actor.organizationId AND a.user_id=actor.userId";
export const acknowledgeNoticeSQL=accessSQL=>"INSERT INTO "+table+"(organization_id,user_id,last_release) SELECT actor.organizationId,actor.userId,? FROM ("+accessSQL+") actor WHERE actor.organizationId=? AND actor.userId=? ON CONFLICT(organization_id,user_id) DO UPDATE SET last_release=MAX(last_release,excluded.last_release) RETURNING last_release";
export function noticeResponse(row,principal){
 if(!row||row.userId!==principal.user.id||row.organizationId!==principal.organization.id||!Number.isSafeInteger(row.last_release)||row.last_release<0)throw Error("NOTICE_ACCESS_UNCONFIRMED");
 const notices=pendingReleaseNotices(row.last_release);return {ok:true,notice:row.last_release>=RELEASE_ORDINAL?null:RELEASE_NOTICE,notices};
}
// Cloudflare incoming HTTP requests can represent an empty POST as a stream.
// Validate actual bytes, not whether the stream object is null. Accept only the current
// release, with either the legacy empty body or the exact version-only JSON command.
export async function validAcknowledge(request,allowHistory=false){
 const version=request.headers.get("x-sa-release"),mode=request.headers.get("x-sa-release-mode"),all=mode==="all";
 if(mode!==null&&!all)return false;
 if(new URL(request.url).search||!(allowHistory?knownReleaseVersion(version):version===RELEASE_NOTICE.version))return false;
 const length=request.headers.get("content-length");if(length!==null&&(!/^\d+$/.test(length)||Number(length)>128))return false;
 if(request.body===null)return !all;
 const reader=request.body.getReader(),buffer=new Uint8Array(128);let size=0;
 let timer;
 try{
  for(;;){
   const {done,value}=await Promise.race([reader.read(),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error("NOTICE_BODY_TIMEOUT")),3000);})]);clearTimeout(timer);
   if(done)break;
   if(size+value.length>buffer.length){void reader.cancel().catch(()=>{});return false;}
   buffer.set(value,size);size+=value.length;
  }
  if(size===0)return !all;
  if(request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase()!=="application/json")return false;
  const data=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(buffer.subarray(0,size)));
  return data!==null&&typeof data==="object"&&!Array.isArray(data)&&data.version===version&&(all?Object.keys(data).length===2&&data.all===true:Object.keys(data).length===1);
 }catch{void reader.cancel().catch(()=>{});return false;}finally{clearTimeout(timer);try{reader.releaseLock();}catch{}}
}
