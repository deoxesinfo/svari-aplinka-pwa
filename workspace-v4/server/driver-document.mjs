import {mediaId,mediaPrefix} from "./media-environment.mjs";
import {inspectImage,limits} from "../src/lib/photo-format.mjs";
import {DRIVER_CATEGORIES,driverDate} from "../src/lib/driver-document-contract.mjs";
export const MAX_DRIVER_BYTES=9*1024*1024;
const encoder=new TextEncoder(),decoder=new TextDecoder("utf-8",{fatal:true});
const personId=v=>typeof v==="string"&&/^[A-Za-z0-9_-]{1,128}$/.test(v);
const object=v=>!!v&&typeof v==="object"&&!Array.isArray(v);
const exact=(v,keys)=>object(v)&&Object.keys(v).sort().join(",")===[...keys].sort().join(",");
export const documentHash=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes))).map(v=>v.toString(16).padStart(2,"0")).join("");
export function driverDocumentKey(mode,org,id){if(!mediaId(org)||!personId(id))throw Error("DRIVER_ID_INVALID");return mediaPrefix(mode)+org+"/person-driver-document/"+id;}
export function driverDocumentQuery(accessSQL){return "SELECT p.id,a.organizationId AS org,a.userId AS actor FROM ("+accessSQL+") a JOIN sa_people p ON p.organization_id=a.organizationId WHERE a.role='admin' AND p.id=? AND p.deleted_at IS NULL AND json_extract(p.data_json,'$._purgePending') IS NULL AND json_extract(p.data_json,'$.role')<>'kandidatas' LIMIT 1";}
export const emptyDriverDocument=()=>({revision:"",expiresOn:null,categories:[],checkedAt:null,front:null,back:null});
function categories(v){if(!Array.isArray(v)||v.length>DRIVER_CATEGORIES.length||new Set(v).size!==v.length||v.some(x=>!DRIVER_CATEGORIES.includes(x)))throw Error("DRIVER_CATEGORY_INVALID");return DRIVER_CATEGORIES.filter(x=>v.includes(x));}
function validateDate(v){if(v!==null&&!driverDate(v))throw Error("DRIVER_DATE_INVALID");return v;}
export function driverImageBytes(v){if(!exact(v,["mime","base64"])||!["image/jpeg","image/webp"].includes(v.mime)||typeof v.base64!=="string"||v.base64.length>Math.ceil(limits.full/3)*4||v.base64.length%4!==0||!/^[A-Za-z0-9+/]+={0,2}$/.test(v.base64))throw Error("DRIVER_IMAGE_INVALID");let bytes;try{bytes=Uint8Array.from(atob(v.base64),c=>c.charCodeAt(0));}catch{throw Error("DRIVER_IMAGE_INVALID");}inspectImage(bytes,v.mime,"full");return bytes;}
export function validateDriverCommand(v){
 if(!exact(v,["action","revision","expiresOn","categories","checked",...["front","back"].filter(k=>Object.hasOwn(v??{},k))])||v.action!=="save"||!(v.revision===""||mediaId(v.revision))||typeof v.checked!=="boolean")throw Error("DRIVER_COMMAND_INVALID");
 const cat=categories(v.categories),date=validateDate(v.expiresOn);
 if(v.checked&&(!date||!cat.length))throw Error("DRIVER_CHECK_INCOMPLETE");
 for(const k of ["front","back"])if(Object.hasOwn(v,k)&&v[k]!==null)driverImageBytes(v[k]);
 return {...v,categories:cat,expiresOn:date};
}
function stored(v){if(!exact(v,["revision","expiresOn","categories","checkedAt","front","back"])||!mediaId(v.revision)||v.checkedAt!==null&&(!Number.isFinite(Date.parse(v.checkedAt))||!v.expiresOn||!v.categories?.length))throw Error("DRIVER_STORAGE_INVALID");categories(v.categories);validateDate(v.expiresOn);for(const k of ["front","back"])if(v[k]!==null)driverImageBytes(v[k]);return v;}
export const driverSummary=v=>({revision:v.revision,expiresOn:v.expiresOn,categories:v.categories,checkedAt:v.checkedAt,front:!!v.front,back:!!v.back});
export async function readDriverDocument(bucket,key){
 const object=await bucket.get(key);if(!object)return {object:null,value:emptyDriverDocument(),purged:false};
 if(object.size===0&&object.customMetadata?.purged==="true")return {object,value:emptyDriverDocument(),purged:true};
 if(object.httpMetadata?.contentType!=="application/json"||object.size<=0||object.size>MAX_DRIVER_BYTES)throw Error("DRIVER_STORAGE_INVALID");
 const bytes=new Uint8Array(await object.arrayBuffer());if(bytes.length!==object.size||await documentHash(bytes)!==object.customMetadata?.sha256)throw Error("DRIVER_STORAGE_INVALID");
 return {object,value:stored(JSON.parse(decoder.decode(bytes))),purged:false};
}
const conditional=o=>new Headers(o?{"If-Match":o.httpEtag??'"'+o.etag+'"'}:{"If-None-Match":"*"});
export async function saveDriverDocument(bucket,key,command,authorized,now=new Date().toISOString()){
 const c=validateDriverCommand(command),old=await readDriverDocument(bucket,key);
 if(old.purged||old.value.revision!==c.revision)throw Error("DRIVER_CONFLICT");
 const next=stored({revision:crypto.randomUUID(),expiresOn:c.expiresOn,categories:c.categories,checkedAt:c.checked?now:null,front:Object.hasOwn(c,"front")?c.front:old.value.front,back:Object.hasOwn(c,"back")?c.back:old.value.back});
 const bytes=encoder.encode(JSON.stringify(next));if(bytes.length>MAX_DRIVER_BYTES)throw Error("DRIVER_SIZE_INVALID");
 const sha256=await documentHash(bytes);if(!await authorized())throw Error("DRIVER_DENIED");
 const result=await bucket.put(key,bytes,{onlyIf:conditional(old.object),httpMetadata:{contentType:"application/json",cacheControl:"private, no-store"},customMetadata:{sha256,front:String(!!next.front),back:String(!!next.back)},sha256});
 if(!result)throw Error("DRIVER_CONFLICT");const saved=await readDriverDocument(bucket,key);
 if(saved.object?.etag!==result.etag||saved.value.revision!==next.revision||!await authorized())throw Error("DRIVER_UNCONFIRMED");
 return driverSummary(saved.value);
}
export async function purgeDriverDocument(bucket,key,authorized){
 const old=await bucket.get(key);if(!await authorized())throw Error("DRIVER_DENIED");
 if(old?.size===0&&old.customMetadata?.purged==="true")return;
 // A zero-byte conditional tombstone also fences a previously authorized upload.
 const bytes=new Uint8Array(0),sha256=await documentHash(bytes);
 const result=await bucket.put(key,bytes,{onlyIf:conditional(old),httpMetadata:{contentType:"application/octet-stream",cacheControl:"private, no-store"},customMetadata:{purged:"true"},sha256});
 const saved=result&&await bucket.get(key);if(!saved||saved.etag!==result.etag||saved.size!==0||saved.customMetadata?.purged!=="true"||!await authorized())throw Error("DRIVER_PURGE_UNCONFIRMED");
}
export async function readDriverCommand(request){
 if(request.headers.get("content-type")?.split(";")[0].trim()!=="application/json"||!request.body)throw Error("DRIVER_COMMAND_INVALID");
 const declared=request.headers.get("content-length");if(declared!==null&&(!/^\d+$/.test(declared)||Number(declared)>MAX_DRIVER_BYTES))throw Error("DRIVER_SIZE_INVALID");
 const reader=request.body.getReader(),buffer=new Uint8Array(MAX_DRIVER_BYTES);let n=0;
 try{for(;;){const {done,value}=await reader.read();if(done)break;if(n+value.length>buffer.length){await reader.cancel();throw Error("DRIVER_SIZE_INVALID");}buffer.set(value,n);n+=value.length;}return validateDriverCommand(JSON.parse(decoder.decode(buffer.subarray(0,n))));}finally{reader.releaseLock();}
}
