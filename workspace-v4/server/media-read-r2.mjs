import {mediaObjectKeys} from "./media-environment.mjs";
import {inspectImage,limits} from "../src/lib/photo-format.mjs";
const HASH=/^[a-f0-9]{64}$/;
function fingerprint(row){return JSON.stringify([row.id,row.organization_id,row.address_id,row.job_id,row.uploaded_by,row.object_key,row.thumbnail_key,row.mime_type,row.thumb_mime_type,row.byte_size,row.thumb_byte_size,row.width,row.height,row.thumb_width,row.thumb_height,row.sha256,row.thumb_sha256]);}
export async function readVerifiedMedia({bucket,mode,org,id,kind,load,sha}){
 if(!["full","thumb"].includes(kind))throw Error("MEDIA_KIND_INVALID");
 const row=await load();if(!row)return null;
 const keys=mediaObjectKeys(mode,org,id);
 if(row.id!==id||row.organization_id!==org||row.object_key!==keys.full||row.thumbnail_key!==keys.thumb)throw Error("MEDIA_KEY_MISMATCH");
 const full=kind==="full",size=full?row.byte_size:row.thumb_byte_size,mime=full?row.mime_type:row.thumb_mime_type,digest=full?row.sha256:row.thumb_sha256;
 if(!Number.isSafeInteger(size)||size<20||size>limits[kind]||!["image/jpeg","image/webp"].includes(mime)||typeof digest!=="string"||!HASH.test(digest))throw Error("MEDIA_METADATA_INVALID");
 const o=await bucket.get(keys[kind]);
 if(!o||o.size!==size||o.httpMetadata?.contentType!==mime||typeof o.arrayBuffer!=="function")throw Error("MEDIA_R2_UNCONFIRMED");
 const bytes=new Uint8Array(await o.arrayBuffer());
 if(bytes.length!==size||await sha(bytes)!==digest)throw Error("MEDIA_R2_MISMATCH");
 const dimensions=inspectImage(bytes,mime,kind);
 if(dimensions.width!==(full?row.width:row.thumb_width)||dimensions.height!==(full?row.height:row.thumb_height))throw Error("MEDIA_R2_MISMATCH");
 // Recheck current session, assignment, metadata and trash state after object read.
 const fresh=await load();
 if(!fresh||fingerprint(fresh)!==fingerprint(row))return null;
 return {bytes,mime};
}
