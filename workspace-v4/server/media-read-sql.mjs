import {JOB_PHOTO_OVERFLOW_LIMIT} from "../src/lib/photo-limits.mjs";
// Fixed, tenant/session-bound media reads and trash/restore. Pending purge stays in trash, never readable.
import {mediaId,mediaObjectKeys,mediaPrefix} from "./media-environment.mjs";
import {PURGE_PENDING} from "./media-purge.mjs";
import {targetQuery} from "./media-write-sql.mjs";
const hash=v=>typeof v==="string"&&/^[a-f0-9]{64}$/.test(v);
function actor(ctx,accessSQL){
 if(!mediaId(ctx.org)||!mediaId(ctx.userId)||!hash(ctx.sessionHash)||!["admin","worker","manager"].includes(ctx.role)||typeof accessSQL!=="string"||!accessSQL)throw Error("MEDIA_ACCESS_INVALID");
 return {sql:"SELECT x.userId,x.organizationId FROM ("+accessSQL+") x WHERE x.userId=? AND x.organizationId=? AND x.role=?",args:[ctx.sessionHash,ctx.userId,ctx.org,ctx.role]};
}
// Read-only gallery access uses current permissions and active personnel; admin trash remains separate.
function photoActor(ctx,accessSQL){
 const a=actor(ctx,accessSQL);
 if(ctx.role==="admin")return a;
 return {sql:"SELECT x.userId,x.organizationId FROM ("+accessSQL+") x JOIN sa_person_accounts pa ON pa.organization_id=x.organizationId AND pa.user_id=x.userId JOIN sa_people p ON p.organization_id=pa.organization_id AND p.id=pa.person_id WHERE x.userId=? AND x.organizationId=? AND x.role=? AND json_extract(x.permissions_json,'$.photos') IN('view','edit') AND p.deleted_at IS NULL AND p.status IN('aktyvus','atostogos') AND json_extract(p.data_json,'$.role')=CASE x.role WHEN 'worker' THEN 'darbuotojas' ELSE 'vadybininkas' END",args:a.args};
}
const join=" JOIN sa_v4_media_uploads i ON i.id=m.id AND i.organization_id=m.organization_id AND i.address_id=m.address_id AND i.job_id=m.job_id AND i.user_id=m.uploaded_by AND i.state='committed' AND i.mime_type=m.mime_type AND i.byte_size=m.byte_size ";
export function mediaReadQuery(ctx,id,accessSQL){
 if(ctx.trashView===true&&ctx.role!=="admin")throw Error("MEDIA_ACCESS_DENIED");
 const a=photoActor(ctx,accessSQL),keys=mediaObjectKeys(ctx.mediaMode,ctx.org,id);
 if(!mediaId(ctx.jobId)||!mediaId(ctx.addressId))throw Error("MEDIA_ID_INVALID");
 const sql="SELECT m.id,m.organization_id,m.address_id,m.job_id,m.uploaded_by,m.object_key,m.thumbnail_key,i.mime_type,i.thumb_mime_type,i.byte_size,i.thumb_byte_size,i.width,i.height,i.thumb_width,i.thumb_height,i.sha256,i.thumb_sha256 FROM sa_photo_metadata m"+join+" WHERE m.organization_id=? AND m.id=? AND m.address_id=? AND m.job_id=? AND m.object_key=? AND m.thumbnail_key=? AND m.trashed_at IS "+(ctx.trashView===true?"NOT NULL":"NULL")+" AND m.purged_at IS NULL AND EXISTS("+a.sql+") LIMIT 1";
 return {sql,args:[ctx.org,id,ctx.addressId,ctx.jobId,keys.full,keys.thumb,...a.args]};
}
export function mediaSummaryQuery(ctx,accessSQL){
 const base=actor(ctx,accessSQL),a=ctx.role==="admin"?base:{sql:"SELECT x.userId,x.organizationId FROM ("+accessSQL+") x JOIN sa_person_accounts pa ON pa.organization_id=x.organizationId AND pa.user_id=x.userId JOIN sa_people p ON p.organization_id=pa.organization_id AND p.id=pa.person_id WHERE x.userId=? AND x.organizationId=? AND x.role=? AND json_extract(x.permissions_json,'$.storage') IN('view','edit') AND p.deleted_at IS NULL AND p.status IN('aktyvus','atostogos') AND json_extract(p.data_json,'$.role')=CASE x.role WHEN 'worker' THEN 'darbuotojas' ELSE 'vadybininkas' END",args:base.args},p=mediaPrefix(ctx.mediaMode);
 return {sql:"SELECT count(m.id) AS records,coalesce(sum(CASE WHEN m.trashed_at IS NULL AND m.id IS NOT NULL THEN 1 ELSE 0 END),0) AS active,coalesce(sum(CASE WHEN m.trashed_at IS NOT NULL THEN 1 ELSE 0 END),0) AS trashed,coalesce(sum(m.byte_size),0) AS recordedFullBytes,coalesce(sum(i.thumb_byte_size),0) AS recordedThumbBytes,coalesce(sum(CASE WHEN m.trashed_at IS NOT NULL THEN m.byte_size+coalesce(i.thumb_byte_size,0) ELSE 0 END),0) AS trashedBytes FROM ("+a.sql+") a LEFT JOIN sa_photo_metadata m ON m.organization_id=a.organizationId AND (m.purged_at IS NULL OR m.purged_at='"+PURGE_PENDING+"') AND m.object_key=?||m.organization_id||'/'||m.id||'/full' AND m.thumbnail_key=?||m.organization_id||'/'||m.id||'/thumb' LEFT JOIN sa_v4_media_uploads i ON i.id=m.id AND i.organization_id=m.organization_id AND i.state='committed' GROUP BY a.userId",args:[...a.args,p,p]};
}
export function mediaTrashQuery(ctx,id,action,confirmed,accessSQL){
 if(ctx.role!=="admin"||confirmed!==true||!["trash","restore"].includes(action))throw Error("MEDIA_ACCESS_DENIED");
 const a=actor(ctx,accessSQL),keys=mediaObjectKeys(ctx.mediaMode,ctx.org,id);
 return {sql:"UPDATE sa_photo_metadata SET trashed_at="+(action==="trash"?"strftime('%Y-%m-%dT%H:%M:%fZ','now')":"NULL")+" WHERE organization_id=? AND id=? AND object_key=? AND thumbnail_key=? AND purged_at IS NULL AND trashed_at IS "+(action==="trash"?"NULL":"NOT NULL")+" AND EXISTS("+a.sql+") AND EXISTS(SELECT 1 FROM sa_v4_media_uploads i WHERE i.id=sa_photo_metadata.id AND i.organization_id=sa_photo_metadata.organization_id AND i.user_id=sa_photo_metadata.uploaded_by AND i.address_id=sa_photo_metadata.address_id AND i.job_id=sa_photo_metadata.job_id AND i.state='committed')"+(action==="restore"?" AND NOT EXISTS(SELECT 1 FROM sa_addresses d WHERE d.organization_id=sa_photo_metadata.organization_id AND d.id=sa_photo_metadata.address_id AND json_extract(d.data_json,'$._addressRemoved')=1)":"")+" RETURNING id,trashed_at",args:[ctx.org,id,keys.full,keys.thumb,...a.args]};
}

// Job gallery: same current session, module rights, active address and job assignment as binary reads.
// No storage keys, uploader identifiers, raw GPS or pending uploads leave the query.
export function mediaListQuery(ctx,accessSQL){
 const t=targetQuery(ctx,accessSQL,"read"),p=mediaPrefix(ctx.mediaMode);
 return {sql:"SELECT m.id,m.address_id AS addressId,m.job_id AS jobId,i.tag,i.mime_type AS mimeType,i.thumb_mime_type AS thumbMimeType,i.byte_size AS byteSize,i.thumb_byte_size AS thumbByteSize,i.width,i.height,m.created_at AS createdAt,m.trashed_at AS trashedAt,CASE WHEN m.purged_at='"+PURGE_PENDING+"' THEN 1 ELSE 0 END AS purgePending FROM ("+t.sql+") t JOIN sa_photo_metadata m ON m.organization_id=? AND m.job_id=t.job_id AND m.address_id=t.address_id"+join+" WHERE (m.purged_at IS NULL"+(ctx.role==="admin"?" OR m.purged_at='"+PURGE_PENDING+"'":"")+") AND m.object_key=?||m.organization_id||'/'||m.id||'/full' AND m.thumbnail_key=?||m.organization_id||'/'||m.id||'/thumb'"+(ctx.role==="admin"?"":" AND m.trashed_at IS NULL")+" ORDER BY m.created_at DESC,m.id DESC LIMIT "+JOB_PHOTO_OVERFLOW_LIMIT,args:[...t.args,ctx.org,p,p]};
}
// Reuse the exact reservation quota (including trashed, legacy and pending rows).
// A write-authorized scoped target is required before exposing the minimal capture policy.
export function mediaCaptureQuery(ctx,accessSQL){
 const t=targetQuery(ctx,accessSQL,"write");
 return {sql:"SELECT t.*, (SELECT count(*) FROM sa_photo_metadata WHERE organization_id=? AND job_id=t.job_id AND (purged_at IS NULL OR purged_at='"+PURGE_PENDING+"'))+(SELECT count(*) FROM sa_v4_media_uploads WHERE organization_id=? AND job_id=t.job_id AND state='pending')+(SELECT count(*) FROM sa_photo_upload_intents WHERE organization_id=? AND job_id=t.job_id AND state='pending') AS usedSlots FROM ("+t.sql+") t",args:[ctx.org,ctx.org,ctx.org,...t.args]};
}

// All non-trashed committed media for the current administrator's organization.
// Admin binary read already permits retained photos of archived jobs. Never list uncommitted objects or keys.
export function allMediaQuery(ctx,accessSQL,cursor=null){
 if(ctx.role!=="admin")throw Error("MEDIA_ACCESS_DENIED");
 const a=actor(ctx,accessSQL),p=mediaPrefix(ctx.mediaMode);
 if(cursor!==null&&(!mediaId(cursor.id)||typeof cursor.createdAt!=="string"||cursor.createdAt.length>40||!Number.isFinite(Date.parse(cursor.createdAt))))throw Error("MEDIA_QUERY_INVALID");
 const fields="m.id,m.address_id AS addressId,m.job_id AS jobId,i.tag,i.mime_type AS mimeType,i.thumb_mime_type AS thumbMimeType,i.byte_size AS byteSize,i.thumb_byte_size AS thumbByteSize,i.width,i.height,m.created_at AS createdAt,m.trashed_at AS trashedAt";
 return {sql:"SELECT "+fields+" FROM ("+a.sql+") a JOIN sa_photo_metadata m ON m.organization_id=a.organizationId"+join+" WHERE m.trashed_at IS NULL AND m.purged_at IS NULL AND m.object_key=?||m.organization_id||'/'||m.id||'/full' AND m.thumbnail_key=?||m.organization_id||'/'||m.id||'/thumb'"+(cursor?" AND (m.created_at<? OR (m.created_at=? AND m.id<?))":"")+" ORDER BY m.created_at DESC,m.id DESC LIMIT 25",args:[...a.args,p,p,...(cursor?[cursor.createdAt,cursor.createdAt,cursor.id]:[])]};
}

// Aggregate only committed, active and tenant-key-matching records. Page by job/address to avoid one request per card.
export function mediaCountsQuery(ctx,accessSQL,cursor=null){
 const a=photoActor(ctx,accessSQL),p=mediaPrefix(ctx.mediaMode);
 if(cursor!==null&&(!mediaId(cursor.jobId)||!mediaId(cursor.addressId)))throw Error("MEDIA_QUERY_INVALID");
 return {sql:"SELECT m.job_id AS jobId,m.address_id AS addressId,count(*) AS count FROM ("+a.sql+") a JOIN sa_photo_metadata m ON m.organization_id=a.organizationId"+join+" WHERE m.trashed_at IS NULL AND m.purged_at IS NULL AND m.object_key=?||m.organization_id||'/'||m.id||'/full' AND m.thumbnail_key=?||m.organization_id||'/'||m.id||'/thumb'"+(cursor?" AND (m.job_id,m.address_id)>(?,?)":"")+" GROUP BY m.job_id,m.address_id ORDER BY m.job_id,m.address_id LIMIT 201",args:[...a.args,p,p,...(cursor?[cursor.jobId,cursor.addressId]:[])]};
}

import {galleryOptions} from "../src/lib/gallery-page-contract.mjs";
export function galleryPageQueries(ctx,accessSQL,input,now=Date.now()){
 const x=galleryOptions(input);if(ctx.role!=="admin"&&(x.trash||x.planOnly))throw Error("MEDIA_ACCESS_DENIED");const a=photoActor(ctx,accessSQL),p=mediaPrefix(ctx.mediaMode);
 const args=[...a.args,p,p];let where=" FROM ("+a.sql+") a JOIN sa_photo_metadata m ON m.organization_id=a.organizationId"+join+" WHERE m.object_key=?||m.organization_id||'/'||m.id||'/full' AND m.thumbnail_key=?||m.organization_id||'/'||m.id||'/thumb' AND "+(x.trash?"m.trashed_at IS NOT NULL AND (m.purged_at IS NULL OR m.purged_at='"+PURGE_PENDING+"')":"m.trashed_at IS NULL AND m.purged_at IS NULL");
 if(x.addressId){where+=" AND m.address_id=?";args.push(x.addressId);}if(x.planOnly)where+=" AND EXISTS(SELECT 1 FROM sa_addresses d JOIN json_each(d.data_json,'$.planPhotoIds') j WHERE d.organization_id=m.organization_id AND d.id=m.address_id AND d.deleted_at IS NULL AND j.value=m.id)";if(x.tag){where+=" AND i.tag=?";args.push(x.tag);}if(x.from){where+=" AND substr(m.created_at,1,10)>=?";args.push(x.from);}if(x.to){where+=" AND substr(m.created_at,1,10)<=?";args.push(x.to);}if(x.age){where+=" AND m.trashed_at<=?";args.push(new Date(now-x.age*86400000).toISOString());}
 const fields="m.id,m.address_id AS addressId,m.job_id AS jobId,i.tag,i.mime_type AS mimeType,i.thumb_mime_type AS thumbMimeType,i.byte_size AS byteSize,i.thumb_byte_size AS thumbByteSize,i.width,i.height,m.created_at AS createdAt,m.trashed_at AS trashedAt,CASE WHEN m.purged_at='"+PURGE_PENDING+"' THEN 1 ELSE 0 END AS purgePending";
 return {count:{sql:"SELECT count(*) AS total"+where,args:[...args]},page:{sql:"SELECT "+fields+where+" ORDER BY "+(x.trash?"m.trashed_at":"m.created_at")+" DESC,m.id DESC LIMIT ? OFFSET ?",args:[...args,x.size,(x.page-1)*x.size]}};
}
