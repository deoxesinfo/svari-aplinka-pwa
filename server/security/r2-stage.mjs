const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const MAX_FULL=3*1024*1024,MAX_THUMB=512*1024;
export function testPhotoKeys(org,id){
 if(typeof org!=="string"||typeof id!=="string"||!UUID.test(org)||!UUID.test(id))throw Error("INVALID_PHOTO_ID");
 const prefix="sa-v3-test/"+org+"/"+id+"/";
 return {full:prefix+"full",thumb:prefix+"thumb"};
}
export function inspectImage(bytes,mime,thumbnail=false){
 if(!(bytes instanceof Uint8Array)||bytes.length<20||bytes.length>(thumbnail?MAX_THUMB:MAX_FULL))return false;
 const jpeg=bytes[0]===255&&bytes[1]===216&&bytes[2]===255&&bytes.at(-2)===255&&bytes.at(-1)===217;
 const webp=String.fromCharCode(...bytes.slice(0,4))==="RIFF"&&String.fromCharCode(...bytes.slice(8,12))==="WEBP"&&new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength).getUint32(4,true)===bytes.length-8&&["VP8 ","VP8L","VP8X"].includes(String.fromCharCode(...bytes.slice(12,16)));
 return mime==="image/jpeg"?jpeg:mime==="image/webp"?webp:false;
}
const hex=bytes=>Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,"0")).join("");
async function write(bucket,key,bytes,mime){
 const digest=await crypto.subtle.digest("SHA-256",bytes);
 const result=await bucket.put(key,bytes,{onlyIf:new Headers({"if-none-match":"*"}),sha256:digest,httpMetadata:{contentType:mime,cacheControl:"private, no-store"}});
 if(!result||result.key!==key||result.size!==bytes.length||!result.checksums?.sha256||hex(result.checksums.sha256)!==hex(digest))throw Error("OBJECT_UNCONFIRMED");
 return hex(digest);
}
/** Internal TEST candidate only. Caller must authenticate and authorize before calling.
 * No delete/list/get, no automatic retries, no success for partial writes.
 * On ambiguity leave only newly generated TEST keys for separate reconciliation.
 * Signature screening is not image decoding or proof of original camera capture.
 */
export async function stageTestPhoto(bucket,enabled,org,id,full,thumb){
 if(enabled!=="true"||!bucket||typeof bucket.put!=="function")throw Error("R2_DISABLED");
 const keys=testPhotoKeys(org,id);
 if(!inspectImage(full?.bytes,full?.mime)||!inspectImage(thumb?.bytes,thumb?.mime,true))throw Error("INVALID_IMAGE");
 // Snapshot both byte arrays before the first await: no caller mutation between hash and write.
 const a=full.bytes.slice(),b=thumb.bytes.slice(),am=full.mime,bm=thumb.mime;
 const fullSha256=await write(bucket,keys.full,a,am);
 const thumbSha256=await write(bucket,keys.thumb,b,bm);
 return {keys,fullSha256,thumbSha256,size:a.length,mime:am,thumbMime:bm};
}
