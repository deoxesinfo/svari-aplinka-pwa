import {JOB_PHOTO_READ_LIMIT,isSupportedPhotoWriteLimit} from "./photo-limits.mjs";
import {validPhotoEntrance,validPhotoArea} from "./photo-location-tags.mjs";
// Browser-side response validation. Never trust a returned storage key or external URL.
const id=v=>typeof v==="string"&&/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(v);
const object=v=>!!v&&typeof v==="object"&&!Array.isArray(v);
const integer=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const date=v=>typeof v==="string"&&Number.isFinite(Date.parse(v));
const mime=v=>["image/webp","image/jpeg"].includes(v);
const tag=v=>["pries","po","problema"].includes(v);
const area=v=>["laiptine","teritorija"].includes(v);
function photo(v,jobId,addressId){
 if(!object(v)||!id(v.id)||v.jobId!==jobId||v.addressId!==addressId||!tag(v.tag)||v.area!==undefined&&!area(v.area)||v.entranceNumber!==undefined&&(v.area!=="laiptine"||!validPhotoEntrance(v.entranceNumber))||!mime(v.mimeType)||!mime(v.thumbMimeType)||!integer(v.width,1,2000)||!integer(v.height,1,2000)||!integer(v.byteSize,1,3145728)||!integer(v.thumbByteSize,1,524288)||!date(v.createdAt))throw Error("MEDIA_RESPONSE_INVALID");
 return {id:v.id,jobId,addressId,tag:v.tag,...(v.area===undefined?{}:{area:v.area}),...(v.entranceNumber===undefined?{}:{entranceNumber:v.entranceNumber}),mimeType:v.mimeType,thumbMimeType:v.thumbMimeType,byteSize:v.byteSize,thumbByteSize:v.thumbByteSize,width:v.width,height:v.height,createdAt:v.createdAt};
}
export function parsePhotoList(v,jobId,addressId,role){
 if(!id(jobId)||!id(addressId)||!["admin","manager","worker"].includes(role)||!object(v)||v.ok!==true||v.jobId!==jobId||v.addressId!==addressId||!isSupportedPhotoWriteLimit(v.maxPhotos)||v.canManage!==(role==="admin")||!Array.isArray(v.photos)||v.photos.length>JOB_PHOTO_READ_LIMIT)throw Error("MEDIA_RESPONSE_INVALID");
 const seen=new Set(),photos=v.photos.map(row=>{
  const p=photo(row,jobId,addressId);
  if(seen.has(p.id)||row.trashedAt!==null&&(!date(row.trashedAt)||role!=="admin"))throw Error("MEDIA_RESPONSE_INVALID");
  if(row.purgePending!==undefined&&(![0,1].includes(row.purgePending)||row.purgePending===1&&(!row.trashedAt||role!=="admin")))throw Error("MEDIA_RESPONSE_INVALID");
  seen.add(p.id);return {...p,trashedAt:row.trashedAt,purgePending:row.purgePending===1};
 });
 let capture=null;
 if(v.capture!==null){
  const c=v.capture,a=c?.address,j=c?.job;
  if(!object(c)||!object(a)||!object(j)||a.id!==addressId||j.id!==jobId||j.addressId!==addressId||typeof a.updatedAt!=="string"||typeof j.updatedAt!=="string"||typeof a.gpsProtectionEnabled!=="boolean"||!integer(c.remaining,0,v.maxPhotos)||!["laukia","atlikta"].includes(j.status)||["sustabdytas","nebeaptarnaujamas"].includes(a.status))throw Error("MEDIA_RESPONSE_INVALID");
  const zones=j.zones;
  if(zones!==undefined&&(!object(zones)||!Array.isArray(zones.areas)||zones.areas.length>2||!zones.areas.every(validPhotoArea)||new Set(zones.areas).size!==zones.areas.length||!Array.isArray(zones.entrances)||zones.entrances.length>10000||!zones.entrances.every(validPhotoEntrance)||new Set(zones.entrances).size!==zones.entrances.length))throw Error("MEDIA_RESPONSE_INVALID");
  capture={remaining:c.remaining,address:{id:addressId,status:a.status,updatedAt:a.updatedAt,gpsProtectionEnabled:a.gpsProtectionEnabled,...(a.gpsProtectionEnabled?{street:a.street,city:a.city,latitude:a.latitude,longitude:a.longitude,gpsLocationConfirmed:a.gpsLocationConfirmed,gpsReference:a.gpsReference}:{})},job:{id:jobId,addressId,status:j.status,updatedAt:j.updatedAt,...(["laiptine","teritorija","abu","patikrinimas"].includes(j.type)?{type:j.type}:{}),...(zones?{zones}:{})}};
 }
 if(v.canPurge!==undefined&&(typeof v.canPurge!=="boolean"||v.canPurge&&role!=="admin"))throw Error("MEDIA_RESPONSE_INVALID");
 return {photos,capture,canManage:v.canManage,canPurge:v.canPurge===true,maxPhotos:v.maxPhotos};
}
export function photoListPath(jobId,addressId){
 if(!id(jobId)||!id(addressId))throw Error("MEDIA_ID_INVALID");
 return "/api/workspace/photos/list?"+new URLSearchParams({jobId,addressId});
}
export function photoReadPath(jobId,addressId,photoId,kind,trashView=false){
 if(!id(jobId)||!id(addressId)||!id(photoId)||!["full","thumb"].includes(kind)||typeof trashView!=="boolean")throw Error("MEDIA_ID_INVALID");
 return "/api/workspace/photos/read?"+new URLSearchParams({jobId,addressId,id:photoId,kind,...(trashView?{trash:"1"}:{})});
}
export function uploadForm(input,jobId,addressId){
 const {image,requestId,tag:kind,position}=input;
 if(!id(jobId)||!id(addressId)||!id(requestId)||!tag(kind)||input.area!==undefined&&!area(input.area)||input.entranceNumber!==undefined&&(input.area!=="laiptine"||!validPhotoEntrance(input.entranceNumber))||!(image?.full instanceof Blob)||!(image?.thumb instanceof Blob)||!mime(image.full.type)||!mime(image.thumb.type)||!integer(image.full.size,1,3145728)||!integer(image.thumb.size,1,524288)||!integer(image.width,1,2000)||!integer(image.height,1,2000))throw Error("MEDIA_COMMAND_INVALID");
 const data=new FormData();
 data.set("meta",JSON.stringify({jobId,addressId,requestId,tag:kind,...(input.area===undefined?{}:{area:input.area}),...(input.entranceNumber===undefined?{}:{entranceNumber:input.entranceNumber}),width:image.width,height:image.height,position:position===null?null:{latitude:position?.latitude,longitude:position?.longitude,accuracy:position?.accuracy}}));
 data.set("full",image.full,"photo."+(image.full.type==="image/webp"?"webp":"jpg"));
 data.set("thumb",image.thumb,"thumb."+(image.thumb.type==="image/webp"?"webp":"jpg"));
 return data;
}
export function confirmUpload(v,input,jobId,addressId){
 if(v?.ok!==true||v.photo?.state!=="committed")throw Error("MEDIA_WRITE_UNCONFIRMED");
 const p=photo(v.photo,jobId,addressId),i=input.image;
 if(p.tag!==input.tag||p.area!==input.area||p.entranceNumber!==input.entranceNumber||p.mimeType!==i.full.type||p.thumbMimeType!==i.thumb.type||p.width!==i.width||p.height!==i.height||p.byteSize!==i.full.size||p.thumbByteSize!==i.thumb.size)throw Error("MEDIA_WRITE_UNCONFIRMED");
 return p;
}
export function confirmTrash(v,photoId,action){
 if(!id(photoId)||!["trash","restore"].includes(action)||v?.ok!==true||v.id!==photoId||v.physicalDeletion!==false||(action==="trash"?!date(v.trashedAt):v.trashedAt!==null))throw Error("MEDIA_STORAGE_UNCONFIRMED");
 return v.trashedAt;
}
export function confirmPurge(v,photoId){
 if(!id(photoId)||v?.ok!==true||v.id!==photoId||v.physicalDeletion!==true)throw Error("MEDIA_STORAGE_UNCONFIRMED");
 return true;
}
export function parseStorageSummary(v){
 const s=v?.summary;
 if(v?.ok!==true||v.recordedBytesOnly!==true||typeof v.physicalDeletionEnabled!=="boolean"||!object(s)||!["records","active","trashed","recordedFullBytes","recordedThumbBytes"].every(k=>Number.isSafeInteger(s[k])&&s[k]>=0)||s.active+s.trashed!==s.records)throw Error("MEDIA_RESPONSE_INVALID");
 const u=v.usage,nullable=n=>n===null||Number.isSafeInteger(n)&&n>=0;
 let usage=null;if(u!==undefined){if(!object(u)||![u.d1Bytes,u.r2OrganizationBytes,u.r2OrganizationObjects].every(nullable)||!date(u.measuredAt)||(u.r2OrganizationBytes===null)!==(u.r2OrganizationObjects===null))throw Error("MEDIA_RESPONSE_INVALID");const p=u.purgeStats??null;if(p!==null&&(!object(p)||!Number.isSafeInteger(p.records)||p.records<0||!Number.isSafeInteger(p.recordedBytes)||p.recordedBytes<0))throw Error("MEDIA_RESPONSE_INVALID");usage={d1Bytes:u.d1Bytes,r2OrganizationBytes:u.r2OrganizationBytes,r2OrganizationObjects:u.r2OrganizationObjects,purgeStats:p===null?null:{records:p.records,recordedBytes:p.recordedBytes},measuredAt:u.measuredAt};}
 const trashedBytes=s.trashedBytes===undefined?null:s.trashedBytes;if(!nullable(trashedBytes)||trashedBytes!==null&&trashedBytes>s.recordedFullBytes+s.recordedThumbBytes)throw Error("MEDIA_RESPONSE_INVALID");
 return {records:s.records,active:s.active,trashed:s.trashed,recordedFullBytes:s.recordedFullBytes,recordedThumbBytes:s.recordedThumbBytes,physicalDeletionEnabled:v.physicalDeletionEnabled,usage,trashedBytes};
}

export function allPhotoPath(cursor=null){
 if(cursor===null)return "/api/workspace/photos/all";
 if(!object(cursor)||!id(cursor.id)||!date(cursor.createdAt)||cursor.createdAt.length>40)throw Error("MEDIA_QUERY_INVALID");
 return "/api/workspace/photos/all?"+new URLSearchParams({afterId:cursor.id,afterTime:cursor.createdAt});
}
export function parseAllPhotoPage(v){
 if(v?.ok!==true||!Array.isArray(v.photos)||v.photos.length>24)throw Error("MEDIA_RESPONSE_INVALID");
 const seen=new Set(),photos=v.photos.map(row=>{if(!object(row)||!id(row.jobId)||!id(row.addressId)||row.trashedAt!==null||seen.has(row.id))throw Error("MEDIA_RESPONSE_INVALID");const p=photo(row,row.jobId,row.addressId);seen.add(p.id);return {...p,trashedAt:null,purgePending:false};});
 const last=photos.at(-1);
 if(v.next!==null&&(!object(v.next)||photos.length!==24||v.next.id!==last.id||v.next.createdAt!==last.createdAt))throw Error("MEDIA_RESPONSE_INVALID");
 return {photos,next:v.next===null?null:{id:last.id,createdAt:last.createdAt}};
}

export function mediaCountsPath(cursor=null){if(cursor===null)return "/api/workspace/photos/counts";if(!object(cursor)||!id(cursor.jobId)||!id(cursor.addressId))throw Error("MEDIA_QUERY_INVALID");return "/api/workspace/photos/counts?"+new URLSearchParams({afterJob:cursor.jobId,afterAddress:cursor.addressId});}
export function parseMediaCounts(v){if(v?.ok!==true||!Array.isArray(v.rows)||v.rows.length>200)throw Error("MEDIA_RESPONSE_INVALID");const seen=new Set(),rows=v.rows.map(r=>{const key=r?.jobId+":"+r?.addressId;if(!id(r?.jobId)||!id(r?.addressId)||!integer(r.count,1,Number.MAX_SAFE_INTEGER)||seen.has(key))throw Error("MEDIA_RESPONSE_INVALID");seen.add(key);return {jobId:r.jobId,addressId:r.addressId,count:r.count};});const last=rows.at(-1);if(v.next!==null&&(!object(v.next)||rows.length!==200||v.next.jobId!==last.jobId||v.next.addressId!==last.addressId))throw Error("MEDIA_RESPONSE_INVALID");return {rows,next:v.next===null?null:{jobId:last.jobId,addressId:last.addressId}};}

export function parseGalleryPage(v,opts){
 if(v?.ok!==true||!integer(v.total,0,Number.MAX_SAFE_INTEGER)||!Array.isArray(v.photos)||v.photos.length>opts.size||typeof v.canPurge!=="boolean"||v.canPurge&&!opts.trash)throw Error("MEDIA_RESPONSE_INVALID");const seen=new Set(),photos=v.photos.map(row=>{if(!object(row)||!id(row.jobId)||!id(row.addressId)||opts.addressId&&row.addressId!==opts.addressId||opts.tag&&row.tag!==opts.tag||(opts.trash?!date(row.trashedAt):row.trashedAt!==null)||![0,1].includes(row.purgePending)||row.purgePending===1&&!opts.trash||seen.has(row.id))throw Error("MEDIA_RESPONSE_INVALID");
 const p=photo(row,row.jobId,row.addressId);seen.add(p.id);return {...p,trashedAt:row.trashedAt,purgePending:row.purgePending===1};});return {total:v.total,photos,canPurge:v.canPurge};
}
