// Explicit, retryable two-phase purge. No provider write until the exact trashed record is locked.
import {mediaObjectKeys,mediaId} from "./media-environment.mjs";
export const PURGE_PENDING="P7_DELETE_PENDING";
function actor(scope,accessSQL){
 if(scope.role!=="admin"||![scope.org,scope.userId].every(mediaId)||!(/^[a-f0-9]{64}$/).test(scope.sessionHash)||!accessSQL)throw Error("MEDIA_ACCESS_DENIED");
 return {sql:"EXISTS(SELECT 1 FROM ("+accessSQL+") a WHERE a.userId=? AND a.organizationId=? AND a.role='admin')",args:[scope.sessionHash,scope.userId,scope.org]};
}
function guard(scope,id,accessSQL){
 const a=actor(scope,accessSQL),keys=mediaObjectKeys(scope.mediaMode,scope.org,id);
 return {where:"organization_id=? AND id=? AND object_key=? AND thumbnail_key=? AND trashed_at IS NOT NULL AND "+a.sql,args:[scope.org,id,keys.full,keys.thumb,...a.args],keys};
}
export function purgeLockQuery(scope,id,accessSQL){
 const g=guard(scope,id,accessSQL);
 return {sql:"UPDATE sa_photo_metadata SET purged_at=? WHERE "+g.where+" AND (purged_at IS NULL OR purged_at=?) AND NOT EXISTS(SELECT 1 FROM sa_v4_media_write_leases l WHERE l.organization_id=sa_photo_metadata.organization_id AND l.photo_id=sa_photo_metadata.id) AND EXISTS(SELECT 1 FROM sa_v4_media_uploads i WHERE i.id=sa_photo_metadata.id AND i.organization_id=sa_photo_metadata.organization_id AND i.user_id=sa_photo_metadata.uploaded_by AND i.job_id=sa_photo_metadata.job_id AND i.address_id=sa_photo_metadata.address_id AND i.state='committed') RETURNING id,object_key,thumbnail_key",args:[PURGE_PENDING,...g.args,PURGE_PENDING],keys:g.keys};
}
export function purgeFinalizeQueries(scope,id,accessSQL){
 const g=guard(scope,id,accessSQL),locked="SELECT 1 FROM sa_photo_metadata WHERE "+g.where+" AND purged_at=?";
 return [
  {sql:"DELETE FROM sa_v4_media_uploads WHERE organization_id=? AND id=? AND state='committed' AND EXISTS("+locked+")",args:[scope.org,id,...g.args,PURGE_PENDING]},
  {sql:"DELETE FROM sa_photo_metadata WHERE "+g.where+" AND purged_at=? AND NOT EXISTS(SELECT 1 FROM sa_v4_media_uploads i WHERE i.organization_id=sa_photo_metadata.organization_id AND i.id=sa_photo_metadata.id)",args:[...g.args,PURGE_PENDING]},
  {sql:"SELECT (SELECT count(*) FROM sa_photo_metadata WHERE organization_id=? AND id=?) AS metadata,(SELECT count(*) FROM sa_v4_media_uploads WHERE organization_id=? AND id=?) AS receipt",args:[scope.org,id,scope.org,id]}
 ];
}
export async function purgeVerifiedPair({bucket,keys,lock,finalize}){
 if(!bucket||typeof bucket.delete!=="function"||typeof bucket.head!=="function")throw Error("MEDIA_PURGE_UNAVAILABLE");
 const row=await lock();
 if(!row||row.object_key!==keys.full||row.thumbnail_key!==keys.thumb)throw Error("MEDIA_STATE_CONFLICT");
 // Individual idempotent deletes; no other keys or prefixes are accepted.
 await bucket.delete(keys.full);
 await bucket.delete(keys.thumb);
 if(await bucket.head(keys.full)!==null||await bucket.head(keys.thumb)!==null)throw Error("MEDIA_PURGE_UNCONFIRMED");
 const result=await finalize();
 if(!Array.isArray(result)||result.length!==3||result.some(r=>r?.success!==true)||result[0].meta?.changes!==1||result[1].meta?.changes!==1||result[2].results?.length!==1||result[2].results[0].metadata!==0||result[2].results[0].receipt!==0)throw Error("MEDIA_PURGE_UNCONFIRMED");
 return true;
}
