import {json,cookieValue,sha256} from "../../server/sa-v3-access.ts";
import {CURRENT_ACCESS_SQL} from "../../server/sa-v3-current-access.ts";
import {sameOriginPost} from "../../server/security/request-origin.ts";
import {corePreviewAllowed,coreProductionAllowed} from "./core-preview-guard.ts";
import {mediaPrefix,mediaId} from "./media-environment.mjs";
import {avatarKey,avatarContext,avatarQuery,readAvatarBody,verifiedAvatar,writeAvatarObject} from "./person-avatar.mjs";
const fail=(status:number,code:string)=>json(status,{ok:false,code});
const hash=async(bytes:Uint8Array)=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes))).map(v=>v.toString(16).padStart(2,"0")).join("");
export async function personAvatar(ctx:any){
 const request:Request=ctx.request,env=ctx.env;
 if(!["GET","POST"].includes(request.method))return fail(405,"METHOD_NOT_ALLOWED");
 const u=new URL(request.url),site=request.headers.get("sec-fetch-site"),origin=request.headers.get("origin");
 if(site!==null&&site!=="same-origin"||origin!==null&&origin!==u.origin||request.method==="POST"&&!sameOriginPost(request))return fail(403,"ORIGIN_DENIED");
 const personId=u.searchParams.get("personId");
 const shape=[...u.searchParams.keys()].sort().join(","),trash=u.searchParams.get("trash")==="1",list=request.method==="GET"&&shape==="trash"&&trash;
 if(!list&&(!(shape==="personId"||shape==="personId,trash"&&trash)||!personId||!/^[A-Za-z0-9_-]{1,128}$/.test(personId)))return fail(400,"AVATAR_ID_INVALID");
 const media=avatarContext(env,corePreviewAllowed(request,env),coreProductionAllowed(request,env));
 if(!media)return fail(403,"AVATAR_DISABLED");
 const token=cookieValue(request);if(!token)return fail(401,"LOGIN_REQUIRED");
 try{
  const sessionHash=await sha256(token);
  if(list){
   const current=()=>media.db.prepare(CURRENT_ACCESS_SQL).bind(sessionHash).first(),actor=await current();if(actor?.role!=="admin"||!mediaId(actor.organizationId)||!mediaId(actor.userId))return fail(403,"AVATAR_ACCESS_DENIED");
   const prefix=mediaPrefix(media.mode)+actor.organizationId+"/person-avatar/",items:any[]=[],seen=new Set<string>();let cursor:string|undefined;
   for(let page=0;;page++){
    if(page>=10)throw Error("AVATAR_LIST_LIMIT");
    const q=await media.bucket.list({prefix,limit:500,include:["customMetadata"],...(cursor?{cursor}:{})});
    if(!Array.isArray(q.objects)||typeof q.truncated!=="boolean")throw Error("AVATAR_LIST_UNCONFIRMED");
    for(const o of q.objects){const id=o.key.slice(prefix.length);if(!o.key.startsWith(prefix)||!/^[A-Za-z0-9_-]{1,128}$/.test(id)||seen.has(id))throw Error("AVATAR_LIST_UNCONFIRMED");seen.add(id);if(o.customMetadata?.trashedAt&&o.size>0)items.push({id,trashedAt:o.customMetadata.trashedAt});}
    if(!q.truncated)break;if(!q.cursor||q.cursor===cursor)throw Error("AVATAR_LIST_UNCONFIRMED");cursor=q.cursor;
   }
   const fresh=await current();if(fresh?.role!=="admin"||fresh.organizationId!==actor.organizationId||fresh.userId!==actor.userId)return fail(403,"AVATAR_ACCESS_DENIED");return json(200,{ok:true,organizationId:actor.organizationId,items});
  }
  const query=trash?"SELECT p.id,a.organizationId AS org FROM ("+CURRENT_ACCESS_SQL+") a JOIN sa_people p ON p.organization_id=a.organizationId WHERE a.role='admin' AND p.id=? AND (p.deleted_at IS NULL OR json_type(p.data_json,'$._trashAt')='text') AND json_extract(p.data_json,'$._purgePending') IS NULL LIMIT 1":avatarQuery(CURRENT_ACCESS_SQL);
  const load=()=>media.db.prepare(query).bind(sessionHash,personId).first(),person=await load();
  if(!person)return fail(404,"NOT_FOUND");
  const key=avatarKey(media.mode,person.org,person.id),authorized=async()=>{const p=await load();return p?.org===person.org&&p?.id===person.id;};
  if(request.method==="GET"){
   const bytes=await verifiedAvatar(media.bucket,key,hash,trash);if(!bytes||!await authorized())return fail(404,"NOT_FOUND");
   return new Response(bytes,{headers:{"content-type":"image/webp","cache-control":"private, no-store","x-content-type-options":"nosniff","cross-origin-resource-policy":"same-origin","referrer-policy":"no-referrer","content-security-policy":"default-src 'none'; frame-ancestors 'none'"}});
  }
  let input;try{input=await readAvatarBody(request);}catch{return fail(400,"AVATAR_IMAGE_INVALID");}
  if(trash!==Boolean(input.action))return fail(400,"AVATAR_IMAGE_INVALID");
  const out=await writeAvatarObject({bucket:media.bucket,key,input,hash,authorized});
  return json(200,{ok:true,personId:person.id,removed:out.removed});
 }catch(e){return fail(e instanceof Error&&["AVATAR_CONFLICT","AVATAR_TRASH_FIRST"].includes(e.message)?409:503,e instanceof Error&&e.message==="AVATAR_TRASH_FIRST"?"AVATAR_TRASH_FIRST":"AVATAR_UNCONFIRMED");}
}
