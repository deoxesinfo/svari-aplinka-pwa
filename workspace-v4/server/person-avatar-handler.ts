import {json,cookieValue,sha256} from "../../server/sa-v3-access.ts";
import {CURRENT_ACCESS_SQL} from "../../server/sa-v3-current-access.ts";
import {sameOriginPost} from "../../server/security/request-origin.ts";
import {corePreviewAllowed,coreProductionAllowed} from "./core-preview-guard.ts";
import {avatarKey,avatarContext,avatarQuery,readAvatarBody,verifiedAvatar,writeAvatarObject} from "./person-avatar.mjs";
const fail=(status:number,code:string)=>json(status,{ok:false,code});
const hash=async(bytes:Uint8Array)=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes))).map(v=>v.toString(16).padStart(2,"0")).join("");
export async function personAvatar(ctx:any){
 const request:Request=ctx.request,env=ctx.env;
 if(!["GET","POST"].includes(request.method))return fail(405,"METHOD_NOT_ALLOWED");
 const u=new URL(request.url),site=request.headers.get("sec-fetch-site"),origin=request.headers.get("origin");
 if(site!==null&&site!=="same-origin"||origin!==null&&origin!==u.origin||request.method==="POST"&&!sameOriginPost(request))return fail(403,"ORIGIN_DENIED");
 const personId=u.searchParams.get("personId");
 if([...u.searchParams.keys()].join(",")!=="personId"||!personId||!/^[A-Za-z0-9_-]{1,128}$/.test(personId))return fail(400,"AVATAR_ID_INVALID");
 const media=avatarContext(env,corePreviewAllowed(request,env),coreProductionAllowed(request,env));
 if(!media)return fail(403,"AVATAR_DISABLED");
 const token=cookieValue(request);if(!token)return fail(401,"LOGIN_REQUIRED");
 try{
  const sessionHash=await sha256(token),load=()=>media.db.prepare(avatarQuery(CURRENT_ACCESS_SQL)).bind(sessionHash,personId).first(),person=await load();
  if(!person)return fail(404,"NOT_FOUND");
  const key=avatarKey(media.mode,person.org,person.id),authorized=async()=>{const p=await load();return p?.org===person.org&&p?.id===person.id;};
  if(request.method==="GET"){
   const bytes=await verifiedAvatar(media.bucket,key,hash);if(!bytes||!await authorized())return fail(404,"NOT_FOUND");
   return new Response(bytes,{headers:{"content-type":"image/webp","cache-control":"private, no-store","x-content-type-options":"nosniff","cross-origin-resource-policy":"same-origin","referrer-policy":"no-referrer","content-security-policy":"default-src 'none'; frame-ancestors 'none'"}});
  }
  let input;try{input=await readAvatarBody(request);}catch{return fail(400,"AVATAR_IMAGE_INVALID");}
  const out=await writeAvatarObject({bucket:media.bucket,key,input,hash,authorized});
  return json(200,{ok:true,personId:person.id,removed:out.removed});
 }catch(e){return fail(e instanceof Error&&e.message==="AVATAR_CONFLICT"?409:503,"AVATAR_UNCONFIRMED");}
}
