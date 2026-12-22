import {JOB_PHOTO_WRITE_LIMIT} from "../src/lib/photo-limits.mjs";
// Candidate D1 reservation/commit SQL. No DB operation performed here.
import {mediaObjectKeys,mediaPrefix} from './media-environment.mjs';
function id(v){return typeof v==="string"&&/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(v);}
function hash(v){return typeof v==="string"&&/^[0-9a-f]{64}$/.test(v);}
export function objectKeys(org,photoId,mode){return mediaObjectKeys(mode,org,photoId);}
export function targetQuery(ctx,accessSQL,mode="write"){
 const {role,userId,org,sessionHash,jobId,addressId}=ctx;
 if(![userId,org,jobId,addressId].every(id)||!hash(sessionHash)||!["admin","worker","manager"].includes(role)||!["read","write"].includes(mode)||!accessSQL)throw Error("MEDIA_ID_INVALID");
 const perm=mode==="write"?"='edit'":" IN('view','edit')";
 const actor="WITH actor AS (SELECT x.userId AS user_id,x.organizationId AS org,pa.person_id FROM ("+accessSQL+") x LEFT JOIN sa_person_accounts pa ON pa.organization_id=x.organizationId AND pa.user_id=x.userId LEFT JOIN sa_people p ON p.organization_id=pa.organization_id AND p.id=pa.person_id WHERE x.userId=? AND x.organizationId=? AND x.role=? AND (x.role='admin' OR (json_extract(x.permissions_json,'$.photos')"+perm+(mode==="write"?" AND json_extract(x.permissions_json,'$.jobs')"+perm:"")+" AND p.deleted_at IS NULL AND p.status IN('aktyvus','atostogos') AND json_extract(p.data_json,'$.role')=CASE x.role WHEN 'worker' THEN 'darbuotojas' ELSE 'vadybininkas' END))) ";
 const assignment=role==="worker"?"a.person_id=actor.person_id AND (a.user_id IS NULL OR a.user_id=actor.user_id)":"json_extract(j.data_json,'$.managerId')=actor.person_id AND (a.manager_user_id IS NULL OR a.manager_user_id=actor.user_id)";
 const scope=role==="admin"||mode==="read"?"1=1":"EXISTS(SELECT 1 FROM sa_job_account_assignments a WHERE a.organization_id=j.organization_id AND a.job_id=j.id AND "+assignment+")";
 return {sql:actor+"SELECT j.id AS job_id,j.data_json AS job_json,j.updated_at AS job_revision,j.status AS job_status,j.scheduled_date AS job_date,d.id AS address_id,d.data_json AS address_json,d.updated_at AS address_revision,d.status AS address_status FROM actor JOIN sa_jobs j ON j.organization_id=actor.org JOIN sa_addresses d ON d.organization_id=j.organization_id AND d.id=j.address_id WHERE j.id=? AND d.id=? AND j.deleted_at IS NULL AND j.archived_at IS NULL AND d.deleted_at IS NULL AND d.archived_at IS NULL AND d.status NOT IN('sustabdytas','nebeaptarnaujamas') AND "+scope+" LIMIT 1",args:[sessionHash,userId,org,role,jobId,addressId]};
}
export function reserveQuery(ctx,p,accessSQL){
 const t=targetQuery(ctx,accessSQL),keys=objectKeys(ctx.org,p.id,ctx.mediaMode);
 if(!id(p.requestId)||!hash(p.sha256)||!hash(p.thumbSha256)||!["pries","po","problema"].includes(p.tag)||typeof p.addressRevision!=="string"||typeof p.jobRevision!=="string"||!Number.isFinite(Date.parse(p.now)))throw Error("MEDIA_PLAN_INVALID");
 const fields=[p.id,ctx.org,p.requestId,ctx.addressId,ctx.jobId,ctx.userId,p.addressRevision,p.jobRevision,p.sha256,p.thumbSha256,p.mimeType,p.thumbMimeType,p.byteSize,p.thumbByteSize,p.width,p.height,p.thumbWidth,p.thumbHeight,p.tag,JSON.stringify(p.proof),p.now];
 if(fields.some(v=>v===undefined))throw Error("MEDIA_PLAN_INVALID");
 const quota="(SELECT count(*) FROM sa_photo_metadata WHERE organization_id=? AND job_id=? AND (purged_at IS NULL OR purged_at='P7_DELETE_PENDING'))+(SELECT count(*) FROM sa_v4_media_uploads WHERE organization_id=? AND job_id=? AND state='pending')+(SELECT count(*) FROM sa_photo_upload_intents WHERE organization_id=? AND job_id=? AND state='pending')<"+JOB_PHOTO_WRITE_LIMIT;
 const sql="INSERT INTO sa_v4_media_uploads(id,organization_id,request_id,address_id,job_id,user_id,address_revision,job_revision,sha256,thumb_sha256,mime_type,thumb_mime_type,byte_size,thumb_byte_size,width,height,thumb_width,thumb_height,tag,proof_json,created_at) SELECT "+fields.map(()=>"?").join(",")+" WHERE EXISTS(SELECT 1 FROM ("+t.sql+") target WHERE target.address_revision=? AND target.job_revision=?) AND "+quota+" ON CONFLICT DO NOTHING";
 return {sql,args:[...fields,...t.args,p.addressRevision,p.jobRevision,ctx.org,ctx.jobId,ctx.org,ctx.jobId,ctx.org,ctx.jobId],keys};
}
export function receiptQuery(ctx,requestId,accessSQL){
 if(!id(requestId))throw Error("MEDIA_ID_INVALID");
 const t=targetQuery(ctx,accessSQL);
 return {sql:"SELECT i.* FROM sa_v4_media_uploads i WHERE i.organization_id=? AND i.user_id=? AND i.request_id=? AND i.job_id=? AND i.address_id=? AND EXISTS(SELECT 1 FROM ("+t.sql+") t WHERE t.job_revision=i.job_revision AND t.address_revision=i.address_revision) AND (i.state='pending' OR EXISTS(SELECT 1 FROM sa_photo_metadata m WHERE m.id=i.id AND m.organization_id=i.organization_id AND m.trashed_at IS NULL AND m.purged_at IS NULL AND m.object_key=?||i.organization_id||'/'||i.id||'/full' AND m.thumbnail_key=?||i.organization_id||'/'||i.id||'/thumb')) LIMIT 1",args:[ctx.org,ctx.userId,requestId,ctx.jobId,ctx.addressId,...t.args,mediaPrefix(ctx.mediaMode),mediaPrefix(ctx.mediaMode)]};
}
export function commitBatch(ctx,p,accessSQL){
 const t=targetQuery(ctx,accessSQL),keys=objectKeys(ctx.org,p.id,ctx.mediaMode);
 const guard="EXISTS(SELECT 1 FROM ("+t.sql+") target WHERE target.address_revision=i.address_revision AND target.job_revision=i.job_revision)";
 const identity="i.id=? AND i.organization_id=? AND i.user_id=? AND i.request_id=? AND i.job_id=? AND i.address_id=? AND i.state='pending'";
 const args=[p.id,ctx.org,ctx.userId,p.requestId,ctx.jobId,ctx.addressId];
 const b=[
 {kind:"metadata",sql:"INSERT INTO sa_photo_metadata(id,organization_id,address_id,job_id,uploaded_by,object_key,thumbnail_key,mime_type,byte_size,created_at) SELECT i.id,i.organization_id,i.address_id,i.job_id,i.user_id,?,?,i.mime_type,i.byte_size,i.created_at FROM sa_v4_media_uploads i WHERE "+identity+" AND "+guard,args:[keys.full,keys.thumb,...args,...t.args]},
 {kind:"receipt",sql:"UPDATE sa_v4_media_uploads AS i SET state='committed' WHERE "+identity+" AND EXISTS(SELECT 1 FROM sa_photo_metadata m WHERE m.id=i.id AND m.organization_id=i.organization_id AND m.uploaded_by=i.user_id AND m.object_key=? AND m.thumbnail_key=?)",args:[...args,keys.full,keys.thumb]},
 {kind:"readback",sql:"SELECT i.id,i.state,i.request_id,i.byte_size,i.thumb_byte_size,i.mime_type,i.thumb_mime_type,i.width,i.height,i.tag,i.created_at FROM sa_v4_media_uploads i JOIN sa_photo_metadata m ON m.id=i.id AND m.organization_id=i.organization_id WHERE i.id=? AND i.organization_id=? AND i.user_id=? AND i.request_id=? AND i.state='committed'",args:[p.id,ctx.org,ctx.userId,p.requestId]}
 ];
 if(b.some(x=>x.args.length!==(x.sql.match(/\?/g)||[]).length))throw Error("MEDIA_BATCH_INVALID");return b;
}
export function confirmCommit(results){
 if(!Array.isArray(results)||results.length!==3||results.some(r=>r?.success!==true))throw Error("MEDIA_COMMIT_UNCONFIRMED");
 const a=results[0].meta?.changes,b=results[1].meta?.changes,rows=results[2].results;
 if(a===0&&b===0&&Array.isArray(rows)&&!rows.length)return {conflict:true};
 if(a!==1||b!==1||!Array.isArray(rows)||rows.length!==1||rows[0].state!=="committed")throw Error("MEDIA_COMMIT_UNCONFIRMED");
 return {conflict:false,receipt:rows[0]};
}
