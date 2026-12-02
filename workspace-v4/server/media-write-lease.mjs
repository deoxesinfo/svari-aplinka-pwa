// Explicit schema gate; physical deletion is disabled on 0008 and older deployments.
import {mediaId} from "./media-environment.mjs";
export async function mediaPurgeReady(db){
 try{const row=await db.prepare("SELECT version FROM sa_schema_versions WHERE version='0009' AND EXISTS(SELECT 1 FROM sqlite_master WHERE type='table' AND name='sa_v4_media_write_leases') AND EXISTS(SELECT 1 FROM sqlite_master WHERE type='trigger' AND name='sa_v4_media_lease_scope' AND tbl_name='sa_v4_media_write_leases') LIMIT 1").first();
 return row?.version==="0009";}catch{return false;}
}
export async function irreversiblePurgeEnabled(db,env,bucket){return env?.SA_V4_MEDIA_PURGE_ENABLED==="true"&&typeof bucket?.delete==="function"&&typeof bucket?.head==="function"&&await mediaPurgeReady(db);}
export function leaseQueries(scope,photoId,leaseId,accessSQL){
 if(![scope.org,scope.userId,photoId,leaseId].every(mediaId)||!(/^[a-f0-9]{64}$/).test(scope.sessionHash)||!["admin","manager","worker"].includes(scope.role)||!accessSQL)throw Error("MEDIA_LEASE_INVALID");
 const a="EXISTS(SELECT 1 FROM ("+accessSQL+") a WHERE a.userId=? AND a.organizationId=? AND a.role=?)";
 return {
  acquire:{sql:"INSERT INTO sa_v4_media_write_leases(organization_id,photo_id,lease_id) SELECT ?,?,? WHERE "+a+" AND EXISTS(SELECT 1 FROM sa_v4_media_uploads i WHERE i.id=? AND i.organization_id=? AND i.user_id=? AND (i.state='pending' OR EXISTS(SELECT 1 FROM sa_photo_metadata m WHERE m.id=i.id AND m.organization_id=i.organization_id AND m.trashed_at IS NULL AND m.purged_at IS NULL))) ON CONFLICT DO NOTHING",args:[scope.org,photoId,leaseId,scope.sessionHash,scope.userId,scope.org,scope.role,photoId,scope.org,scope.userId]},
  release:{sql:"DELETE FROM sa_v4_media_write_leases WHERE organization_id=? AND photo_id=? AND lease_id=?",args:[scope.org,photoId,leaseId]}
 };
}
export async function withMediaWriteLease({db,scope,photoId,leaseId,accessSQL,perform}){
 const {acquire,release}=leaseQueries(scope,photoId,leaseId,accessSQL),run=q=>db.prepare(q.sql).bind(...q.args).run();
 const lock=await run(acquire);if(lock?.success!==true||lock.meta?.changes!==1)throw Error("MEDIA_WRITE_BUSY");
 try{return await perform();}
 finally{const done=await run(release);if(done?.success!==true||done.meta?.changes!==1)throw Error("MEDIA_LEASE_RELEASE_UNCONFIRMED");}
}
