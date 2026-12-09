import {mediaId,mediaPrefix} from "./media-environment.mjs";
import {planPayloadsRetainable} from "./object-plan-contract.mjs";
// Terminal application removal, not physical erasure. Keep FK anchors for retained photos.
// No R2 deletion, no cross-address or cross-organization changes. A single D1 batch is atomic.
export async function removeAddressRetainingPhotos({db,command,org,actor,sessionHash,accessSQL,media,auditId,now=new Date().toISOString()}){
 const fail=(status,code)=>({status,body:{ok:false,code}});
 if(!command||Object.keys(command).sort().join(",")!=="action,confirmed,expectedUpdatedAt,id"||command.action!=="purge"||command.confirmed!==true||![org,actor,command.id,auditId].every(mediaId)||!Number.isFinite(Date.parse(command.expectedUpdatedAt))||!Number.isFinite(Date.parse(now)))return fail(400,"CORE_PURGE_INVALID");
 if(!media||!await planPayloadsRetainable(media,org,command.id))return fail(409,"CORE_PURGE_PLAN_LINKED");
 const id=command.id,prefix=mediaPrefix(media.mode);
 const guard="p.organization_id=? AND p.id=? AND p.updated_at=? AND (p.archived_at IS NOT NULL OR p.deleted_at IS NOT NULL) AND json_extract(p.data_json,'$._addressRemoved') IS NULL"+
 " AND EXISTS(SELECT 1 FROM ("+accessSQL+") a WHERE a.organizationId=p.organization_id AND a.userId=? AND a.role='admin')"+
 " AND NOT EXISTS(SELECT 1 FROM sa_photo_upload_intents i WHERE i.organization_id=p.organization_id AND i.address_id=p.id AND i.state='pending')"+
 " AND NOT EXISTS(SELECT 1 FROM sa_v4_media_uploads i WHERE i.organization_id=p.organization_id AND i.address_id=p.id AND (i.state='pending' OR EXISTS(SELECT 1 FROM sa_v4_media_write_leases l WHERE l.organization_id=i.organization_id AND l.photo_id=i.id)))"+
 " AND NOT EXISTS(SELECT 1 FROM sa_jobs j WHERE j.organization_id=p.organization_id AND j.address_id=p.id AND json_extract(j.data_json,'$._jobPurgePending') IS NOT NULL)"+
 " AND NOT EXISTS(SELECT 1 FROM sa_photo_metadata m WHERE m.organization_id=p.organization_id AND m.address_id=p.id AND (m.purged_at IS NOT NULL OR m.object_key<>?||m.organization_id||'/'||m.id||'/full' OR m.thumbnail_key<>?||m.organization_id||'/'||m.id||'/thumb' OR NOT EXISTS(SELECT 1 FROM sa_v4_media_uploads i WHERE i.organization_id=m.organization_id AND i.id=m.id AND i.address_id=m.address_id AND i.job_id=m.job_id AND i.user_id=m.uploaded_by AND i.state='committed' AND i.mime_type=m.mime_type AND i.byte_size=m.byte_size) OR EXISTS(SELECT 1 FROM sa_addresses d JOIN json_each(d.data_json,'$.planPhotoIds') q WHERE d.organization_id=m.organization_id AND d.id<>p.id AND q.value=m.id)))";
 const args=[org,id,command.expectedUpdatedAt,sessionHash,actor,prefix,prefix];
 const audit="EXISTS(SELECT 1 FROM sa_activity_log l WHERE l.id=? AND l.organization_id=? AND l.actor_id=? AND l.subject_type='address' AND l.subject_id=? AND l.action='address.removeRetainingPhotos')",aa=[auditId,org,actor,id];
 const stamp=new Date(Math.max(Date.parse(now),Date.parse(command.expectedUpdatedAt)+1)).toISOString();
 const statements=[
 ["INSERT INTO sa_activity_log(id,organization_id,actor_id,subject_type,subject_id,action,details_json) SELECT ?,?,?,'address',?,'address.removeRetainingPhotos','{}' WHERE EXISTS(SELECT 1 FROM sa_addresses p WHERE "+guard+")",[...aa,...args]],
 ["UPDATE sa_photo_metadata SET trashed_at=coalesce(trashed_at,?) WHERE organization_id=? AND address_id=? AND "+audit,[stamp,org,id,...aa]],
 ["UPDATE sa_schedule_rules SET active=0,updated_at=CASE WHEN updated_at>=? THEN strftime('%Y-%m-%dT%H:%M:%fZ',updated_at,'+0.001 seconds') ELSE ? END WHERE organization_id=? AND address_id=? AND "+audit,[stamp,stamp,org,id,...aa]],
 ["DELETE FROM sa_address_assignments WHERE organization_id=? AND address_id=? AND "+audit,[org,id,...aa]],
 ["DELETE FROM sa_address_account_access WHERE organization_id=? AND address_id=? AND "+audit,[org,id,...aa]],
 ["UPDATE sa_jobs SET deleted_at=coalesce(deleted_at,?),archived_at=coalesce(archived_at,?),updated_at=CASE WHEN updated_at>=? THEN strftime('%Y-%m-%dT%H:%M:%fZ',updated_at,'+0.001 seconds') ELSE ? END,data_json=json_set(data_json,'$._addressRemoved',1,'$.tabelisRetainedPersonId',(SELECT a.person_id FROM sa_job_account_assignments a WHERE a.organization_id=sa_jobs.organization_id AND a.job_id=sa_jobs.id)) WHERE organization_id=? AND address_id=? AND "+audit,[stamp,stamp,stamp,stamp,org,id,...aa]],
 ["DELETE FROM sa_job_account_assignments WHERE organization_id=? AND job_id IN(SELECT id FROM sa_jobs WHERE organization_id=? AND address_id=?) AND "+audit,[org,org,id,...aa]],
 ["UPDATE sa_addresses SET status='sustabdytas',deleted_at=coalesce(deleted_at,?),updated_at=?,data_json=json_set(json_remove(data_json,'$.planPhotoIds'),'$._addressRemoved',1) WHERE organization_id=? AND id=? AND updated_at=? AND "+audit+" RETURNING id",[stamp,stamp,org,id,command.expectedUpdatedAt,...aa]]
 ];
 if(statements.some(([s,a])=>(s.match(/\?/g)||[]).length!==a.length))throw Error("CORE_PURGE_UNCONFIRMED");
 const out=await db.batch(statements.map(([s,a])=>db.prepare(s).bind(...a)));
 if(!Array.isArray(out)||out.length!==statements.length||out.some(r=>r?.success!==true))throw Error("CORE_PURGE_UNCONFIRMED");
 if(out[0].meta?.changes===0&&out.slice(1).every(r=>r.meta?.changes===0))return fail(409,"CORE_PURGE_LINKED");
 if(out[0].meta?.changes!==1||out.at(-1).results?.[0]?.id!==id)throw Error("CORE_PURGE_UNCONFIRMED");
 return {status:200,body:{ok:true,id,removed:true,retainedForPhotos:true,photosInTrash:out[1].meta?.changes??0}};
}
