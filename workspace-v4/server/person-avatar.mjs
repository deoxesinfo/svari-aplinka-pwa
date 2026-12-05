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
 if(remove){if(new TextDecoder().decode(bytes)!=='{"action":"remove"}')throw Error("AVATAR_FORMAT_INVALID");return {remove:true,bytes:new Uint8Array(0)};}
 inspectImage(bytes,"image/webp","thumb");return {remove:false,bytes};
}
export async function verifiedAvatar(bucket,key,hash){
 const object=await bucket.get(key);
 if(!object)return null;
 if(object.size===0&&object.customMetadata?.removed==="true")return null;
 if(object.httpMetadata?.contentType!=="image/webp"||object.size<20||object.size>limits.thumb||typeof object.arrayBuffer!=="function")throw Error("AVATAR_STORAGE_INVALID");
 const bytes=new Uint8Array(await object.arrayBuffer());
 if(bytes.length!==object.size||await hash(bytes)!==object.customMetadata?.sha256)throw Error("AVATAR_STORAGE_INVALID");
 inspectImage(bytes,"image/webp","thumb");return bytes;
}
export async function writeAvatarObject({bucket,key,input,hash,authorized}){
 // Conditional replacement retains only one image. Removal overwrites it with a zero-byte private tombstone.
 const previous=await bucket.get(key);
 const digest=await hash(input.bytes);
 if(!await authorized())throw Error("AVATAR_ACCESS_DENIED");
 const onlyIf=new Headers(previous?{"If-Match":previous.httpEtag??'"'+previous.etag+'"'}:{"If-None-Match":"*"});
 const result=await bucket.put(key,input.bytes,{onlyIf,httpMetadata:{contentType:input.remove?"application/octet-stream":"image/webp",cacheControl:"private, no-store"},customMetadata:input.remove?{removed:"true"}:{sha256:digest},sha256:digest});
 if(!result)throw Error("AVATAR_CONFLICT");
 const saved=await bucket.get(key);
 if(!saved||saved.etag!==result.etag||saved.size!==input.bytes.length||!await authorized())throw Error("AVATAR_WRITE_UNCONFIRMED");
 if(input.remove){if(saved.customMetadata?.removed!=="true"||saved.size!==0)throw Error("AVATAR_WRITE_UNCONFIRMED");}
 else {const bytes=await verifiedAvatar(bucket,key,hash);if(!bytes||await hash(bytes)!==digest)throw Error("AVATAR_WRITE_UNCONFIRMED");}
 return {removed:input.remove};
}
