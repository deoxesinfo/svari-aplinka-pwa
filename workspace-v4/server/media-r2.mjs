import {validMediaKey,mediaObjectKeys} from './media-environment.mjs';
import {validPhotoArea,locationMetadata} from "../src/lib/photo-location-tags.mjs";
export {validPhotoArea};
const areaMatch=(o,area,entranceNumber)=>o?.customMetadata?.saWorkArea===area&&o?.customMetadata?.saEntranceNumber===(entranceNumber===undefined?undefined:String(entranceNumber));
export async function persistImmutable(bucket,key,bytes,mime,digest,sha,mode,area,entranceNumber){
 const labels=locationMetadata(area,entranceNumber);
 if(!bucket||typeof bucket.get!=="function"||typeof bucket.put!=="function"||!(bytes instanceof Uint8Array)||!["image/webp","image/jpeg"].includes(mime)||typeof key!=="string"||!validMediaKey(mode,key)||!/^[a-f0-9]{64}$/.test(digest)||await sha(bytes)!==digest)throw Error("MEDIA_OBJECT_INVALID");
 // Conditional create. Never overwrite or delete an object, even on an uncertain retry.
 const existing=await bucket.get(key);
 if(!existing)await bucket.put(key,bytes,{onlyIf:new Headers({"If-None-Match":"*"}),httpMetadata:{contentType:mime,cacheControl:"private, no-store"},sha256:digest,...(Object.keys(labels).length?{customMetadata:labels}:{})});
 const saved=existing??await bucket.get(key);
 if(!saved||saved.size!==bytes.length||saved.httpMetadata?.contentType!==mime||!areaMatch(saved,area,entranceNumber)||typeof saved.arrayBuffer!=="function")throw Error("MEDIA_R2_UNCONFIRMED");
 const readback=new Uint8Array(await saved.arrayBuffer());
 if(readback.length!==bytes.length||await sha(readback)!==digest)throw Error("MEDIA_R2_MISMATCH");
 return {size:saved.size,sha256:digest};
}
export function matchReservation(row,p,ctx){
 if(!row||!["pending","committed"].includes(row.state)||row.organization_id!==ctx.org||row.user_id!==ctx.userId||row.job_id!==ctx.jobId||row.address_id!==ctx.addressId||row.request_id!==p.requestId)throw Error("MEDIA_RESERVATION_UNCONFIRMED");
 const fields={sha256:"sha256",thumbSha256:"thumb_sha256",mimeType:"mime_type",thumbMimeType:"thumb_mime_type",byteSize:"byte_size",thumbByteSize:"thumb_byte_size",width:"width",height:"height",thumbWidth:"thumb_width",thumbHeight:"thumb_height",tag:"tag",addressRevision:"address_revision",jobRevision:"job_revision"};
 for(const [k,v] of Object.entries(fields))if(p[k]!==row[v])throw Error("MEDIA_RESERVATION_MISMATCH");
 return row;
}
export async function storeReservedPair({bucket,ctx,plan,full,thumb,repository,sha,keysFor}){
 // repository.load and commit must reauthorize against current DB session and revisions.
 const reserved=matchReservation(await repository.load(),plan,ctx);
 const keys=keysFor(ctx.org,reserved.id,ctx.mediaMode),expected=mediaObjectKeys(ctx.mediaMode,ctx.org,reserved.id);
 if(keys.full!==expected.full||keys.thumb!==expected.thumb)throw Error("MEDIA_OBJECT_INVALID");
 // Even committed retries verify both object bodies; never return stale success for a missing object.
 if(reserved.state==="committed"){
  for(const [key,bytes,mime,digest] of [[keys.full,full,plan.mimeType,plan.sha256],[keys.thumb,thumb,plan.thumbMimeType,plan.thumbSha256]]){
   const o=await bucket.get(key);
   if(!o||o.size!==bytes.length||o.httpMetadata?.contentType!==mime||!areaMatch(o,plan.area,plan.entranceNumber)||await sha(new Uint8Array(await o.arrayBuffer()))!==digest)throw Error("MEDIA_R2_UNCONFIRMED");
  }
  const confirmed=matchReservation(await repository.load(),plan,ctx);
  if(confirmed.id!==reserved.id||confirmed.state!=="committed")throw Error("MEDIA_COMMIT_UNCONFIRMED");
  return confirmed;
 }
 await persistImmutable(bucket,keys.full,full,plan.mimeType,plan.sha256,sha,ctx.mediaMode,plan.area,plan.entranceNumber);
 const again=matchReservation(await repository.load(),plan,ctx);
 if(again.id!==reserved.id)throw Error("MEDIA_RESERVATION_MISMATCH");
 await persistImmutable(bucket,keys.thumb,thumb,plan.thumbMimeType,plan.thumbSha256,sha,ctx.mediaMode,plan.area,plan.entranceNumber);
 // A failed/uncertain commit leaves reserved private objects, never automatically deletes.
 await repository.commit(reserved.id);
 const confirmed=matchReservation(await repository.load(),plan,ctx);
 if(confirmed.id!==reserved.id||confirmed.state!=="committed")throw Error("MEDIA_COMMIT_UNCONFIRMED");
 return confirmed;
}
