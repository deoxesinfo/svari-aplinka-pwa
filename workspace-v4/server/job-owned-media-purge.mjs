import {JOB_PHOTO_OVERFLOW_LIMIT,JOB_PHOTO_READ_LIMIT} from "../src/lib/photo-limits.mjs";
import {corePurgeGuard} from "./core-record-purge.mjs";
import {mediaId,mediaObjectKeys} from "./media-environment.mjs";
import {irreversiblePurgeEnabled} from "./media-write-lease.mjs";
import {PURGE_PENDING,purgeLockQuery,purgeFinalizeQueries,purgeVerifiedPair} from "./media-purge.mjs";
// Only after the explicit job purge command. Archive fence and all photo locks are atomic.
// Existing private R2 object pairs are deleted through the reviewed verifier, never by prefix.
export async function purgeOwnedJobMedia({db,command,org,actor,sessionHash,accessSQL,media,env,today}){
 const fail=code=>({ok:false,code});
 if(!command||Object.keys(command).sort().join(",")!=="action,confirmed,expectedUpdatedAt,id"||command.action!=="purge"||command.confirmed!==true||!mediaId(command.id)||!Number.isFinite(Date.parse(command.expectedUpdatedAt)))return fail("CORE_PURGE_INVALID");
 const id=command.id,auth="EXISTS(SELECT 1 FROM ("+accessSQL+") a WHERE a.organizationId=? AND a.userId=? AND a.role='admin')",authArgs=[sessionHash,org,actor];
 const state="p.organization_id=? AND p.id=? AND p.updated_at=? AND (p.deleted_at IS NOT NULL OR p.archived_at IS NOT NULL) AND json_extract(p.data_json,'$._addressRemoved') IS NULL",args=[org,id,command.expectedUpdatedAt,...authArgs];
 const safe=state+" AND "+auth+" AND "+corePurgeGuard("jobs",today,true)+
 " AND NOT EXISTS(SELECT 1 FROM sa_v4_media_uploads i WHERE i.organization_id=p.organization_id AND i.job_id=p.id AND (i.state<>'committed' OR NOT EXISTS(SELECT 1 FROM sa_photo_metadata m WHERE m.organization_id=i.organization_id AND m.id=i.id AND m.job_id=p.id AND m.address_id=i.address_id AND m.uploaded_by=i.user_id)))"+
 " AND NOT EXISTS(SELECT 1 FROM sa_photo_metadata m WHERE m.organization_id=p.organization_id AND m.job_id=p.id AND (m.address_id<>p.address_id OR (m.purged_at IS NOT NULL AND m.purged_at<>'"+PURGE_PENDING+"') OR NOT EXISTS(SELECT 1 FROM sa_v4_media_uploads i WHERE i.organization_id=m.organization_id AND i.id=m.id AND i.job_id=p.id AND i.address_id=m.address_id AND i.user_id=m.uploaded_by AND i.state='committed') OR EXISTS(SELECT 1 FROM sa_v4_media_write_leases l WHERE l.organization_id=m.organization_id AND l.photo_id=m.id) OR EXISTS(SELECT 1 FROM sa_photo_gps_proofs g WHERE g.organization_id=m.organization_id AND g.photo_id=m.id) OR EXISTS(SELECT 1 FROM sa_addresses d JOIN json_each(d.data_json,'$.planPhotoIds') j WHERE d.organization_id=m.organization_id AND j.value=m.id)))";
 const exists="EXISTS(SELECT 1 FROM sa_jobs p WHERE "+safe+")";
 const row=await db.prepare("SELECT p.id FROM sa_jobs p WHERE "+safe).bind(...args).first();if(row?.id!==id)return fail("CORE_PURGE_LINKED");
 const list=()=>db.prepare("SELECT m.id,m.object_key,m.thumbnail_key FROM sa_photo_metadata m WHERE m.organization_id=? AND m.job_id=? AND "+auth+" LIMIT "+JOB_PHOTO_OVERFLOW_LIMIT).bind(org,id,...authArgs).all();
 const before=await list();if(before.success!==true||!Array.isArray(before.results)||before.results.length>JOB_PHOTO_READ_LIMIT)return fail("CORE_PURGE_MEDIA_UNCONFIRMED");
 if(!before.results.length)return {ok:true};
 if(!media||!await irreversiblePurgeEnabled(db,env,media.bucket))return fail("MEDIA_PURGE_DISABLED");
 for(const m of before.results){if(!mediaId(m.id))return fail("CORE_PURGE_MEDIA_UNCONFIRMED");const k=mediaObjectKeys(media.mode,org,m.id);if(m.object_key!==k.full||m.thumbnail_key!==k.thumb)return fail("CORE_PURGE_MEDIA_UNCONFIRMED");}
 const claim=await db.batch([
 db.prepare("UPDATE sa_jobs AS p SET data_json=json_set(data_json,'$._jobPurgePending',1) WHERE "+safe+" RETURNING id").bind(...args),
 db.prepare("UPDATE sa_photo_metadata SET trashed_at=coalesce(trashed_at,strftime('%Y-%m-%dT%H:%M:%fZ','now')),purged_at=? WHERE organization_id=? AND job_id=? AND "+exists+" AND EXISTS(SELECT 1 FROM sa_jobs p WHERE p.organization_id=? AND p.id=? AND json_extract(p.data_json,'$._jobPurgePending')=1)").bind(PURGE_PENDING,org,id,...args,org,id)
 ]);
 if(claim.length!==2||claim.some(x=>x.success!==true)||claim[0].results?.[0]?.id!==id||claim[1].meta?.changes!==before.results.length)return fail("CORE_PURGE_MEDIA_UNCONFIRMED");
 const scope={org,userId:actor,sessionHash,role:"admin",mediaMode:media.mode};
 const chunk=before.results.slice(0,5);
 for(const m of chunk){
  const q=purgeLockQuery(scope,m.id,accessSQL,true);
  // Recheck the still-archived exact job and all surviving dependencies before each pair.
  await purgeVerifiedPair({bucket:media.bucket,keys:q.keys,requireAudit:true,lock:()=>db.prepare(q.sql.replace(" RETURNING id,"," AND "+exists+" RETURNING id,")).bind(...q.args,...args).first(),finalize:r=>db.batch(purgeFinalizeQueries(scope,m.id,accessSQL,r).map(x=>db.prepare(x.sql).bind(...x.args)))});
 }
 return {ok:true,remaining:before.results.length-chunk.length};
}
