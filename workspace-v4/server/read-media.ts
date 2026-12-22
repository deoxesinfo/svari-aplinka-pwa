import {JOB_PHOTO_READ_LIMIT,JOB_PHOTO_WRITE_LIMIT} from "../src/lib/photo-limits.mjs";
import {dispatch} from "../../server/sa-v4-auth.ts";
import {json,cookieValue,sha256} from "../../server/sa-v3-access.ts";
import {CURRENT_ACCESS_SQL} from "../../server/sa-v3-current-access.ts";
import {sameOriginPost} from "../../server/security/request-origin.ts";
import {resolveMediaContext,mediaSchemaReady,mediaId,mediaObjectKeys} from "./media-environment.mjs";
import {mediaReadQuery,mediaSummaryQuery,mediaTrashQuery,mediaListQuery,mediaCaptureQuery,allMediaQuery,mediaCountsQuery} from "./media-read-sql.mjs";
import {targetQuery} from "./media-write-sql.mjs";
import {irreversiblePurgeEnabled} from "./media-write-lease.mjs";
import {purgeLockQuery,purgeFinalizeQueries,purgeVerifiedPair} from "./media-purge.mjs";
import {readVerifiedMedia} from "./media-read-r2.mjs";
import {captureZones,verifiedLocationMetadata} from "../src/lib/photo-location-tags.mjs";
import {databaseSize,scopedR2Usage} from "./storage-usage.mjs";
const fail=(status:number,code:string)=>json(status,{ok:false,code});
const hashBytes=async(b:Uint8Array)=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",b))).map(n=>n.toString(16).padStart(2,"0")).join("");
async function authorized(ctx:any,adminOnly=false,permission:"photos"|"storage"="photos"){
 const media=resolveMediaContext(ctx.request,ctx.env);
 if(!media)return fail(403,"MEDIA_DISABLED");
 const token=cookieValue(ctx.request);if(!token)return fail(401,"LOGIN_REQUIRED");
 const access=await dispatch({...ctx,request:new Request(ctx.request.url,{method:"GET",headers:{cookie:ctx.request.headers.get("cookie")||""}})},"access");
 if(access.status!==200)return access;
 const p=await access.json();
 if(p.ok!==true||!mediaId(p.user?.id)||!mediaId(p.organization?.id)||!["admin","worker","manager"].includes(p.role)||
    p.role!=="admin"&&(adminOnly||!media.staffEnabled||!["view","edit"].includes(p.permissions?.[permission])))return fail(403,"MEDIA_ACCESS_DENIED");
 if(!await mediaSchemaReady(media.db))return fail(503,"MEDIA_SCHEMA_NOT_READY");
 return {media,scope:{mediaMode:media.mode,org:p.organization.id,userId:p.user.id,role:p.role,sessionHash:await sha256(token)}};
}
export async function readMedia(ctx:any){
 if(ctx.request.method!=="GET")return fail(405,"METHOD_NOT_ALLOWED");
 const p=new URL(ctx.request.url).searchParams;
 const trashView=p.get("trash")==="1";
 if([...p.keys()].sort().join(",")!==(trashView?"addressId,id,jobId,kind,trash":"addressId,id,jobId,kind")||![p.get("addressId"),p.get("jobId"),p.get("id")].every(mediaId)||!["full","thumb"].includes(p.get("kind")||""))return fail(400,"MEDIA_QUERY_INVALID");
 try{
  const a=await authorized(ctx,trashView);if(a instanceof Response)return a;
  const {media,scope}=a,id=p.get("id")!,kind=p.get("kind")!;
  const q=mediaReadQuery({...scope,addressId:p.get("addressId"),jobId:p.get("jobId"),trashView},id,CURRENT_ACCESS_SQL);
  const object=await readVerifiedMedia({bucket:media.bucket,mode:media.mode,org:scope.org,id,kind,sha:hashBytes,load:()=>media.db.prepare(q.sql).bind(...q.args).first()});
  if(!object)return fail(404,"NOT_FOUND");
  return new Response(object.bytes,{headers:{"content-type":object.mime,"cache-control":"private, no-store","x-content-type-options":"nosniff","cross-origin-resource-policy":"same-origin","referrer-policy":"no-referrer","content-security-policy":"default-src 'none'; frame-ancestors 'none'"}});
 }catch{return fail(503,"MEDIA_READ_UNCONFIRMED");}
}
async function readTrashCommand(request:Request){
 if(request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase()!=="application/json"||!request.body)throw Error("MEDIA_COMMAND_INVALID");
 const reader=request.body.getReader(),buffer=new Uint8Array(1024);let n=0;
 try{for(;;){const {done,value}=await reader.read();if(done)break;if(n+value.length>buffer.length){await reader.cancel();throw Error("MEDIA_COMMAND_INVALID");}buffer.set(value,n);n+=value.length;}}finally{reader.releaseLock();}
 const d=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(buffer.subarray(0,n)));
 if(!d||typeof d!=="object"||Array.isArray(d)||Object.keys(d).sort().join(",")!=="action,confirmed,id"||!mediaId(d.id)||!["trash","restore","purge"].includes(d.action)||d.confirmed!==true)throw Error("MEDIA_COMMAND_INVALID");
 return d;
}
export async function manageMediaStorage(ctx:any){
 const request=ctx.request;
 if(!["GET","POST"].includes(request.method))return fail(405,"METHOD_NOT_ALLOWED");
 if(new URL(request.url).search||request.method==="POST"&&!sameOriginPost(request))return fail(403,"ORIGIN_DENIED");
 try{
  const a=await authorized(ctx,request.method==="POST","storage");if(a instanceof Response)return a;
  const {media,scope}=a;
  if(request.method==="GET"){
   const q=mediaSummaryQuery(scope,CURRENT_ACCESS_SQL),result=await media.db.prepare(q.sql).bind(...q.args).all();
   if(result.success!==true||!Array.isArray(result.results)||result.results.length!==1)return fail(403,"MEDIA_ACCESS_DENIED");
   const row=result.results[0],prefix=(media.mode==="production"?"sa-v3-prod/":"sa-v3-test/")+scope.org+"/";
   const r2=await scopedR2Usage(media.bucket,prefix);
   // Historical deletions were not retained; only verified V4.4 audit events are counted.
   let purgeStats=null;try{if(scope.role==="admin"){const p=await media.db.prepare("SELECT count(*) AS records,coalesce(sum(json_extract(l.details_json,'$.recordedFullBytes')+json_extract(l.details_json,'$.recordedThumbBytes')),0) AS bytes FROM ("+CURRENT_ACCESS_SQL+") a JOIN sa_activity_log l ON l.organization_id=a.organizationId WHERE a.role='admin' AND l.action='photo.purge' AND l.subject_type='photo' AND json_extract(l.details_json,'$.verifiedAbsent')=1").bind(scope.sessionHash).first();if(Number.isSafeInteger(p?.records)&&p.records>=0&&Number.isSafeInteger(p?.bytes)&&p.bytes>=0)purgeStats={records:p.records,recordedBytes:p.bytes};}}catch{/* Unknown, not zero. */}
   return json(200,{ok:true,summary:row,recordedBytesOnly:true,physicalDeletionEnabled:scope.role==="admin"&&await irreversiblePurgeEnabled(media.db,ctx.env,media.bucket),usage:{d1Bytes:databaseSize(result.meta),r2OrganizationBytes:r2?.bytes??null,r2OrganizationObjects:r2?.objects??null,purgeStats,measuredAt:new Date().toISOString()}});
  }
  let command;try{command=await readTrashCommand(request);}catch{return fail(400,"MEDIA_COMMAND_INVALID");}
  if(command.action==="purge"){
   if(!await irreversiblePurgeEnabled(media.db,ctx.env,media.bucket))return fail(503,"MEDIA_PURGE_DISABLED");
   const q=purgeLockQuery(scope,command.id,CURRENT_ACCESS_SQL,true);
   await purgeVerifiedPair({bucket:media.bucket,keys:q.keys,requireAudit:true,lock:()=>media.db.prepare(q.sql).bind(...q.args).first(),finalize:row=>media.db.batch(purgeFinalizeQueries(scope,command.id,CURRENT_ACCESS_SQL,row).map(s=>media.db.prepare(s.sql).bind(...s.args)))});
   return json(200,{ok:true,id:command.id,physicalDeletion:true});
  }
  const q=mediaTrashQuery(scope,command.id,command.action,command.confirmed,CURRENT_ACCESS_SQL);
  const row=await media.db.prepare(q.sql).bind(...q.args).first();
  if(!row||row.id!==command.id)return fail(409,"MEDIA_STATE_CONFLICT");
  return json(200,{ok:true,id:row.id,trashedAt:row.trashed_at,physicalDeletion:false});
 }catch{return fail(503,"MEDIA_STORAGE_UNCONFIRMED");}
}

export async function listMedia(ctx:any){
 if(ctx.request.method!=="GET")return fail(405,"METHOD_NOT_ALLOWED");
 const p=new URL(ctx.request.url).searchParams;
 if([...p.keys()].sort().join(",")!=="addressId,jobId"||![p.get("addressId"),p.get("jobId")].every(mediaId))return fail(400,"MEDIA_QUERY_INVALID");
 try{
  const a=await authorized(ctx);if(a instanceof Response)return a;
  const {media}=a,scope={...a.scope,addressId:p.get("addressId"),jobId:p.get("jobId")};
  const t=targetQuery(scope,CURRENT_ACCESS_SQL,"read");
  const readTarget=await media.db.prepare(t.sql).bind(...t.args).first();if(!readTarget)return fail(404,"NOT_FOUND");
  const q=mediaListQuery(scope,CURRENT_ACCESS_SQL),out=await media.db.prepare(q.sql).bind(...q.args).all();
  if(out.success!==true||!Array.isArray(out.results)||out.results.length>JOB_PHOTO_READ_LIMIT)return fail(503,"MEDIA_READ_UNCONFIRMED");
  const w=mediaCaptureQuery(scope,CURRENT_ACCESS_SQL),target=await media.db.prepare(w.sql).bind(...w.args).first();
  let capture=null;
  if(target){
   const address=JSON.parse(target.address_json);
   if(!Number.isSafeInteger(target.usedSlots)||target.usedSlots<0)return fail(503,"MEDIA_READ_UNCONFIRMED");
   // Only the assigned object's capture policy, never access codes, notes or device coordinates.
   capture={address:{id:target.address_id,status:target.address_status,updatedAt:target.address_revision,gpsProtectionEnabled:address.gpsProtectionEnabled===true,
    ...(address.gpsProtectionEnabled===true?{street:address.street,city:address.city,latitude:address.latitude,longitude:address.longitude,gpsLocationConfirmed:address.gpsLocationConfirmed===true,gpsReference:address.gpsReference}: {})},
    job:{id:target.job_id,addressId:target.address_id,status:target.job_status,updatedAt:target.job_revision,type:JSON.parse(target.job_json).type,zones:captureZones(address,JSON.parse(target.job_json))},
    remaining:Math.max(0,JOB_PHOTO_WRITE_LIMIT-target.usedSlots)};
  }

  // Bound simultaneous R2 operations. Historical files and labels are never rewritten.
  const photos=[];
  for(let i=0;i<out.results.length;i+=3){photos.push(...await Promise.all(out.results.slice(i,i+3).map(async row=>{if(row.purgePending)return row;const keys=mediaObjectKeys(media.mode,scope.org,row.id);const [full,thumb]=await Promise.all([media.bucket.head(keys.full),media.bucket.head(keys.thumb)]);return {...row,...verifiedLocationMetadata(full,thumb)};})));}
  if(photos.length&&!await media.db.prepare(t.sql).bind(...t.args).first())return fail(404,"NOT_FOUND");
  return json(200,{ok:true,jobId:scope.jobId,addressId:scope.addressId,photos,capture,canManage:scope.role==="admin",canPurge:scope.role==="admin"&&await irreversiblePurgeEnabled(media.db,ctx.env,media.bucket),maxPhotos:JOB_PHOTO_WRITE_LIMIT});
 }catch{return fail(503,"MEDIA_READ_UNCONFIRMED");}
}

export async function listAllMedia(ctx:any){
 if(ctx.request.method!=="GET")return fail(405,"METHOD_NOT_ALLOWED");
 const p=new URL(ctx.request.url).searchParams,k=[...p.keys()].sort().join(",");
 if(k!==""&&k!=="afterId,afterTime")return fail(400,"MEDIA_QUERY_INVALID");
 const cursor=k?{id:p.get("afterId"),createdAt:p.get("afterTime")}:null;
 if(cursor&&(!mediaId(cursor.id)||typeof cursor.createdAt!=="string"||cursor.createdAt.length>40||!Number.isFinite(Date.parse(cursor.createdAt))))return fail(400,"MEDIA_QUERY_INVALID");
 try{const a=await authorized(ctx,true);if(a instanceof Response)return a;
 const q=allMediaQuery(a.scope,CURRENT_ACCESS_SQL,cursor),r=await a.media.db.prepare(q.sql).bind(...q.args).all();
 if(r.success!==true||!Array.isArray(r.results)||r.results.length>25)return fail(503,"MEDIA_READ_UNCONFIRMED");
 const photos=r.results.slice(0,24),last=photos.at(-1);
 return json(200,{ok:true,photos,next:r.results.length===25?{id:last.id,createdAt:last.createdAt}:null});
 }catch{return fail(503,"MEDIA_READ_UNCONFIRMED");}
}

export async function countMedia(ctx:any){
 if(ctx.request.method!=="GET")return fail(405,"METHOD_NOT_ALLOWED");const p=new URL(ctx.request.url).searchParams,k=[...p.keys()].sort().join(",");
 if(k!==""&&k!=="afterAddress,afterJob")return fail(400,"MEDIA_QUERY_INVALID");
 const cursor=k?{jobId:p.get("afterJob"),addressId:p.get("afterAddress")}:null;if(cursor&&(!mediaId(cursor.jobId)||!mediaId(cursor.addressId)))return fail(400,"MEDIA_QUERY_INVALID");
 try{const a=await authorized(ctx);if(a instanceof Response)return a;const q=mediaCountsQuery(a.scope,CURRENT_ACCESS_SQL,cursor),r=await a.media.db.prepare(q.sql).bind(...q.args).all();
 if(r.success!==true||!Array.isArray(r.results)||r.results.length>201)return fail(503,"MEDIA_READ_UNCONFIRMED");
 const rows=r.results.slice(0,200),last=rows.at(-1);return json(200,{ok:true,rows,next:r.results.length===201?{jobId:last.jobId,addressId:last.addressId}:null});
 }catch{return fail(503,"MEDIA_READ_UNCONFIRMED");}
}

import {readGalleryOptions} from "../src/lib/gallery-page-contract.mjs";
import {galleryPageQueries} from "./media-read-sql.mjs";
export async function listGalleryPage(ctx:any){
 if(ctx.request.method!=="GET")return fail(405,"METHOD_NOT_ALLOWED");
 let opts;try{opts=readGalleryOptions(new URL(ctx.request.url).searchParams)}catch{return fail(400,"MEDIA_QUERY_INVALID")}
 try{const a=await authorized(ctx,opts.trash||opts.planOnly===true);if(a instanceof Response)return a;
 const q=galleryPageQueries(a.scope,CURRENT_ACCESS_SQL,opts);
 const [count,page]=await a.media.db.batch([q.count,q.page].map(s=>a.media.db.prepare(s.sql).bind(...s.args)));
 const total=count?.results?.[0]?.total;
 if(count?.success!==true||page?.success!==true||!Number.isSafeInteger(total)||total<0||!Array.isArray(page.results)||page.results.length>opts.size)return fail(503,"MEDIA_READ_UNCONFIRMED");
 return json(200,{ok:true,total,photos:page.results,canPurge:opts.trash&&await irreversiblePurgeEnabled(a.media.db,ctx.env,a.media.bucket)});
 }catch{return fail(503,"MEDIA_READ_UNCONFIRMED")}
}
