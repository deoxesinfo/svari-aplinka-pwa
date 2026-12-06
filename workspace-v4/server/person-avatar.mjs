import {mediaId,mediaPrefix} from "./media-environment.mjs";
import {inspectImage,limits} from "../src/lib/photo-format.mjs";
// One bounded private raster per personnel record. No public object URL, no job photo rows or new schema.
export function avatarKey(mode,org,personId){
 if(!mediaId(org)||typeof personId!=="string"||!/^[A-Za-z0-9_-]{1,128}$/.test(personId))throw Error("AVATAR_ID_INVALID");
 return mediaPrefix(mode)+org+"/person-avatar/"+personId;
}
export function avatarContext(env,preview,production){
 if(!env?.SA_DB||env.SA_MEDIA||preview===production)return null;
 const bucket=preview&&!env.SA_PHOTOS?env.SA_TEST_R2:production&&!env.SA_TEST_R2?env.SA_PHOTOS:null;
 if(!bucket||typeof bucket.get!=="function"||typeof bucket.put!=="function")return null;
 return {bucket,mode:preview?"test":"production",db:env.SA_DB};
}
export function avatarQuery(accessSQL){return "SELECT p.id,a.organizationId AS org FROM ("+accessSQL+") a JOIN sa_people p ON p.organization_id=a.organizationId WHERE a.role='admin' AND p.id=? AND p.deleted_at IS NULL LIMIT 1";}
export async function readAvatarBody(request){
 const mime=request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase();
 const remove=mime==="application/json";
 if(!remove&&mime!=="image/webp")throw Error("AVATAR_FORMAT_INVALID");
 const max=remove?64:limits.thumb,declared=request.headers.get("content-length");
 if(declared!==null&&(!/^\d+$/.test(declared)||Number(declared)>max))throw Error("AVATAR_SIZE_INVALID");
 if(!request.body)throw Error("AVATAR_FORMAT_INVALID");
 const r=request.body.getReader(),buffer=new Uint8Array(max);let n=0;
 try{for(;;){const {done,value}=await r.read();if(done)break;if(n+value.length>max){await r.cancel();throw Error("AVATAR_SIZE_INVALID");}buffer.set(value,n);n+=value.length;}}finally{r.releaseLock();}
 const bytes=buffer.slice(0,n);
 if(remove){const raw=new TextDecoder().decode(bytes);if(raw==='{"action":"remove"}')return {remove:true,bytes:new Uint8Array(0)};if(raw==='{"action":"restore","confirmed":true}')return {action:"restore",bytes:new Uint8Array(0)};if(raw==='{"action":"purge","confirmed":true}')return {action:"purge",bytes:new Uint8Array(0)};throw Error("AVATAR_FORMAT_INVALID");}
 inspectImage(bytes,"image/webp","thumb");return {remove:false,bytes};
}
export async function verifiedAvatar(bucket,key,hash,trash=false){
 const object=await bucket.get(key);
 if(!object)return null;
 if(object.size===0&&object.customMetadata?.removed==="true")return null;
 if(Boolean(object.customMetadata?.trashedAt)!==trash)return null;
 if(object.httpMetadata?.contentType!=="image/webp"||object.size<20||object.size>limits.thumb||typeof object.arrayBuffer!=="function")throw Error("AVATAR_STORAGE_INVALID");
 const bytes=new Uint8Array(await object.arrayBuffer());
 if(bytes.length!==object.size||await hash(bytes)!==object.customMetadata?.sha256)throw Error("AVATAR_STORAGE_INVALID");
 inspectImage(bytes,"image/webp","thumb");return bytes;
}
// Every explicit deletion is recoverable; only purge erases bytes. A zero-byte
// immutable-key fence prevents an already-running conditional upload from resurrecting them.
export async function writeAvatarObject({bucket,key,input,hash,authorized}){
 const previous=await bucket.get(key),action=input.action??(input.remove?"trash":"upload");
 const trashed=Boolean(previous?.customMetadata?.trashedAt),absent=!previous||previous.size===0&&previous.customMetadata?.removed==="true";
 if(!await authorized())throw Error("AVATAR_ACCESS_DENIED");
 if(action==="trash"&&(absent||trashed))return {removed:true};
 if(action==="upload"&&trashed)throw Error("AVATAR_TRASH_FIRST");
 if(action==="restore"&&!trashed||action==="purge"&&!trashed)throw Error("AVATAR_CONFLICT");
 let bytes=input.bytes,metadata;
 if(action==="trash"||action==="restore"){
  bytes=await verifiedAvatar(bucket,key,hash,action==="restore");
  if(!bytes||!previous||bytes.length!==previous.size||await hash(bytes)!==previous.customMetadata?.sha256)throw Error("AVATAR_CONFLICT");
  metadata={sha256:await hash(bytes),...(action==="trash"?{trashedAt:new Date().toISOString()}:{})};
 }else if(action==="purge"||action==="purgePerson"){bytes=new Uint8Array(0);metadata={removed:"true"};}
 else if(action==="upload")metadata={sha256:await hash(bytes)};
 else throw Error("AVATAR_CONFLICT");
 const digest=await hash(bytes),erased=metadata.removed==="true";
 if(!await authorized())throw Error("AVATAR_ACCESS_DENIED");
 const onlyIf=new Headers(previous?{"If-Match":previous.httpEtag??'"'+previous.etag+'"'}:{"If-None-Match":"*"});
 const result=await bucket.put(key,bytes,{onlyIf,httpMetadata:{contentType:erased?"application/octet-stream":"image/webp",cacheControl:"private, no-store"},customMetadata:metadata,sha256:digest});
 if(!result)throw Error("AVATAR_CONFLICT");
 const saved=await bucket.get(key);
 if(!saved||saved.etag!==result.etag||saved.size!==bytes.length||!await authorized())throw Error("AVATAR_WRITE_UNCONFIRMED");
 if(erased){if(saved.customMetadata?.removed!=="true"||saved.size!==0)throw Error("AVATAR_WRITE_UNCONFIRMED");}
 else {const b=await verifiedAvatar(bucket,key,hash,action==="trash");if(!b||await hash(b)!==digest)throw Error("AVATAR_WRITE_UNCONFIRMED");}
 return {removed:action==="trash"||erased};
}
