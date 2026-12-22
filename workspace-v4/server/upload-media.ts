import {dispatch} from "../../server/sa-v4-auth.ts";
import {json,cookieValue,sha256} from "../../server/sa-v3-access.ts";
import {CURRENT_ACCESS_SQL} from "../../server/sa-v3-current-access.ts";
import {sameOriginPost} from "../../server/security/request-origin.ts";
import {resolveMediaContext,mediaSchemaReady} from "./media-environment.mjs";
import {verifyImagePair,limits} from "../src/lib/photo-format.mjs";
import {checkPosition} from "./photo-gps-contract.mjs";
import {objectKeys,targetQuery,reserveQuery,receiptQuery,commitBatch,confirmCommit} from "./media-write-sql.mjs";
import {mediaPurgeReady,withMediaWriteLease} from "./media-write-lease.mjs";
import {storeReservedPair,validPhotoArea} from "./media-r2.mjs";
import {validCaptureLocation,validPhotoEntrance} from "../src/lib/photo-location-tags.mjs";
const MAX_BODY=limits.full+limits.thumb+65536;
const uuid=(v:unknown)=>typeof v==="string"&&/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(v);
const hashBytes=async(b:Uint8Array)=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",b))).map(n=>n.toString(16).padStart(2,"0")).join("");
async function readUpload(request:Request){
 const type=request.headers.get("content-type")||"";
 if(!/^multipart\/form-data;\s*boundary=/i.test(type)||!request.body)throw Error("MEDIA_COMMAND_INVALID");
 const declared=request.headers.get("content-length");
 if(declared!==null&&(!/^\d+$/.test(declared)||Number(declared)>MAX_BODY))throw Error("MEDIA_SIZE_INVALID");
 const reader=request.body.getReader(),buffer=new Uint8Array(MAX_BODY);let n=0;
 try{for(;;){const {done,value}=await reader.read();if(done)break;if(n+value.length>buffer.length){await reader.cancel();throw Error("MEDIA_SIZE_INVALID");}buffer.set(value,n);n+=value.length;}}finally{reader.releaseLock();}
 const form=await new Response(buffer.subarray(0,n),{headers:{"content-type":type}}).formData();
 if([...form.keys()].sort().join(",")!=="full,meta,thumb")throw Error("MEDIA_COMMAND_INVALID");
 const f=form.get("full"),t=form.get("thumb"),raw=form.get("meta");
 if(!(f instanceof Blob)||!(t instanceof Blob)||f.type!=="image/webp"||t.type!=="image/webp"||typeof raw!=="string"||raw.length>4096||f.size>limits.full||t.size>limits.thumb)throw Error("MEDIA_COMMAND_INVALID");
 const meta=JSON.parse(raw);
 if(!meta||typeof meta!=="object"||Array.isArray(meta)||Object.keys(meta).some(k=>!["requestId","addressId","jobId","tag","width","height","position","area","entranceNumber"].includes(k))||![meta.requestId,meta.addressId,meta.jobId].every(uuid)||!["pries","po","problema"].includes(meta.tag)||meta.area!==undefined&&!validPhotoArea(meta.area)||meta.entranceNumber!==undefined&&(!validPhotoEntrance(meta.entranceNumber)||meta.area!=="laiptine"))throw Error("MEDIA_COMMAND_INVALID");
 const full=new Uint8Array(await f.arrayBuffer()),thumb=new Uint8Array(await t.arrayBuffer());
 const pair=verifyImagePair({bytes:full,type:f.type},{bytes:thumb,type:t.type},meta);
 return {meta,full,thumb,pair};
}
function receipt(row:any){
 return {id:row.id,addressId:row.address_id,jobId:row.job_id,tag:row.tag,mimeType:row.mime_type,thumbMimeType:row.thumb_mime_type,byteSize:row.byte_size,thumbByteSize:row.thumb_byte_size,width:row.width,height:row.height,createdAt:row.created_at,state:"committed"};
}
// Disabled unless separately approved environment, exact origin, private binding and migration marker are ready.
export async function uploadMedia(ctx:any){
 const request=ctx.request,env=ctx.env;
 if(request.method!=="POST")return json(405,{ok:false,code:"METHOD_NOT_ALLOWED"});
 const media=resolveMediaContext(request,env);
 if(!media)return json(403,{ok:false,code:"MEDIA_DISABLED"});
 if(!sameOriginPost(request)||new URL(request.url).search)return json(403,{ok:false,code:"ORIGIN_DENIED"});
 const token=cookieValue(request);if(!token)return json(401,{ok:false,code:"LOGIN_REQUIRED"});
 const access=await dispatch({...ctx,request:new Request(request.url,{method:"GET",headers:{cookie:request.headers.get("cookie")||""}})},"access");
 if(access.status!==200)return access;
 const principal=await access.json();
 if(principal.ok!==true||!["admin","worker","manager"].includes(principal.role)||!uuid(principal.user?.id)||!uuid(principal.organization?.id)||principal.role!=="admin"&&(!media.staffEnabled||principal.permissions?.jobs!=="edit"||principal.permissions?.photos!=="edit"))return json(403,{ok:false,code:"MEDIA_ACCESS_DENIED"});
 if(!await mediaSchemaReady(media.db)||!await mediaPurgeReady(media.db))return json(503,{ok:false,code:"MEDIA_SCHEMA_NOT_READY"});
 let input;try{input=await readUpload(request);}catch{return json(400,{ok:false,code:"MEDIA_COMMAND_INVALID"});}
 const {meta,full,thumb,pair}=input,db=media.db;
 const scope={mediaMode:media.mode,org:principal.organization.id,userId:principal.user.id,role:principal.role,sessionHash:await sha256(token),addressId:meta.addressId,jobId:meta.jobId};
 try{
  const q=targetQuery(scope,CURRENT_ACCESS_SQL),target=await db.prepare(q.sql).bind(...q.args).first();
  if(!target)return json(404,{ok:false,code:"NOT_FOUND"});
  // D1 columns override all JSON identity/state claims.
  const address={...JSON.parse(target.address_json),id:target.address_id,status:target.address_status,updatedAt:target.address_revision,archivedAt:null,deletedAt:null};
  const job={...JSON.parse(target.job_json),id:target.job_id,addressId:target.address_id,status:target.job_status,updatedAt:target.job_revision,archivedAt:null,deletedAt:null};
  if(!validCaptureLocation(address,job,meta.area,meta.entranceNumber))return json(400,{ok:false,code:"MEDIA_AREA_INVALID"});
  const now=new Date().toISOString();
  let proof;try{proof=checkPosition(address,job,scope.role,meta.position,undefined,now,"upload");}catch(e){const code=e instanceof Error?e.message:"GPS_POSITION_INVALID";return json(409,{ok:false,code:/^(GPS_|PHOTO_)[A-Z_]+$/.test(code)?code:"MEDIA_COMMAND_INVALID"});}
  const plan={...pair,id:crypto.randomUUID(),requestId:meta.requestId,tag:meta.tag,...(meta.area===undefined?{}:{area:meta.area}),...(meta.entranceNumber===undefined?{}:{entranceNumber:meta.entranceNumber}),addressRevision:address.updatedAt,jobRevision:job.updatedAt,now,proof,sha256:await hashBytes(full),thumbSha256:await hashBytes(thumb)};
  const read=receiptQuery(scope,plan.requestId,CURRENT_ACCESS_SQL),load=()=>db.prepare(read.sql).bind(...read.args).first();
  let reserved=await load();
  if(!reserved){const reserve=reserveQuery(scope,plan,CURRENT_ACCESS_SQL),r=await db.prepare(reserve.sql).bind(...reserve.args).run();if(r.success!==true||![0,1].includes(r.meta?.changes))throw Error("MEDIA_RESERVATION_UNCONFIRMED");reserved=await load();}
  if(!reserved)return json(409,{ok:false,code:"MEDIA_RESERVATION_CONFLICT"});
  const perform=()=>storeReservedPair({bucket:media.bucket,ctx:scope,plan,full,thumb,sha:hashBytes,keysFor:objectKeys,repository:{load,commit:async(id:string)=>{
    const statements=commitBatch(scope,{...plan,id},CURRENT_ACCESS_SQL);
    const out=await db.batch(statements.map(s=>db.prepare(s.sql).bind(...s.args)));
    const confirmed=confirmCommit(out);
    if(confirmed.conflict)throw Error("MEDIA_COMMIT_UNCONFIRMED");
  }}});
  const result=await withMediaWriteLease({db,scope,photoId:reserved.id,leaseId:crypto.randomUUID(),accessSQL:CURRENT_ACCESS_SQL,perform});
  return json(200,{ok:true,photo:{...receipt(result),...(plan.area===undefined?{}:{area:plan.area}),...(plan.entranceNumber===undefined?{}:{entranceNumber:plan.entranceNumber})}});
 }catch{return json(503,{ok:false,code:"MEDIA_WRITE_UNCONFIRMED"});}
}
