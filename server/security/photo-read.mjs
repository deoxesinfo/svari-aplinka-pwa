import {testPhotoKeys,inspectImage} from './r2-stage.mjs';
const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const actor=`SELECT u.id,m.organization_id,m.role FROM sa_sessions s JOIN sa_users u ON u.id=s.user_id JOIN sa_memberships m ON m.user_id=u.id JOIN sa_account_directory d ON d.organization_id=m.organization_id AND d.user_id=u.id WHERE s.session_token_hash=? AND m.organization_id=? AND m.active=1 AND m.role IN('admin','manager','worker') AND s.revoked_at IS NULL AND s.expires_at>strftime('%Y-%m-%dT%H:%M:%fZ','now') AND u.suspended_at IS NULL AND u.deleted_at IS NULL AND d.suspended_at IS NULL AND d.deleted_at IS NULL AND (d.activation_required=0 OR d.activation_completed_at IS NOT NULL)`;
const admin=`WITH actor AS (${actor})`;
export const READ_PHOTO_SQL=`WITH actor AS (${actor}) SELECT p.id,p.object_key,p.thumbnail_key,i.mime_type,i.thumb_mime_type,i.sha256,i.thumb_sha256,i.byte_size FROM actor a JOIN sa_photo_metadata p ON p.organization_id=a.organization_id JOIN sa_photo_upload_intents i ON i.organization_id=p.organization_id AND i.id=p.id AND i.state='committed' JOIN sa_photo_gps_proofs g ON g.organization_id=p.organization_id AND g.photo_id=p.id AND g.sha256=i.sha256 WHERE p.id=? AND p.trashed_at IS NULL AND p.purged_at IS NULL AND (a.role='admin' OR (EXISTS(SELECT 1 FROM sa_user_permissions perm WHERE perm.organization_id=a.organization_id AND perm.user_id=a.id AND perm.module='photos' AND perm.access IN('view','edit')) AND (a.role='manager' OR (p.uploaded_by=a.id AND EXISTS(SELECT 1 FROM sa_job_account_assignments ja WHERE ja.organization_id=p.organization_id AND ja.job_id=p.job_id AND ja.user_id=a.id)))))`;
export const STORAGE_SUMMARY_SQL=`${admin} SELECT count(p.id) AS records,coalesce(sum(CASE WHEN p.trashed_at IS NULL THEN 1 ELSE 0 END * (p.id IS NOT NULL)),0) AS active,coalesce(sum(CASE WHEN p.trashed_at IS NOT NULL THEN 1 ELSE 0 END),0) AS trashed,coalesce(sum(p.byte_size),0) AS recordedFullBytes FROM actor a LEFT JOIN sa_photo_metadata p ON p.organization_id=a.organization_id AND p.purged_at IS NULL AND p.object_key='sa-v3-test/'||p.organization_id||'/'||p.id||'/full' WHERE a.role='admin' GROUP BY a.id`;
export const TRASH_SQL=`${admin} UPDATE sa_photo_metadata SET trashed_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE organization_id=? AND id=? AND trashed_at IS NULL AND purged_at IS NULL AND object_key='sa-v3-test/'||organization_id||'/'||id||'/full' AND EXISTS(SELECT 1 FROM actor WHERE role='admin') RETURNING id`;
export const RESTORE_SQL=`${admin} UPDATE sa_photo_metadata SET trashed_at=NULL WHERE organization_id=? AND id=? AND trashed_at IS NOT NULL AND purged_at IS NULL AND object_key='sa-v3-test/'||organization_id||'/'||id||'/full' AND EXISTS(SELECT 1 FROM actor WHERE role='admin') RETURNING id`;
const scope=(org,digest)=>typeof org==='string'&&UUID.test(org)&&typeof digest==='string'&&/^[a-f0-9]{64}$/.test(digest);
const fail=(status,code)=>Response.json({ok:false,code},{status,headers:{'cache-control':'no-store'}});
const hash=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');
/** Internal TEST-only service. Caller must authenticate, derive session hash and check origin on writes. */
export async function readTestPhoto(db,bucket,enabled,org,digest,id,kind){
 if(enabled!=='true'||!db||!bucket||typeof bucket.get!=='function')return fail(503,'PHOTO_READ_DISABLED');
 if(!scope(org,digest)||typeof id!=='string'||!UUID.test(id)||!['full','thumb'].includes(kind))return fail(400,'INVALID_INPUT');
 try{
 const lookup=()=>db.prepare(READ_PHOTO_SQL).bind(digest,org,id).first();
 const r=await lookup();if(!r)return fail(404,'PHOTO_UNAVAILABLE');
 const keys=testPhotoKeys(org,id);if(r.object_key!==keys.full||r.thumbnail_key!==keys.thumb)return fail(404,'PHOTO_UNAVAILABLE');
 const object=await bucket.get(keys[kind]),max=kind==='full'?3145728:524288;
 if(!object||object.key!==keys[kind]||!Number.isInteger(object.size)||object.size<20||object.size>max)return fail(404,'PHOTO_UNAVAILABLE');
 const bytes=new Uint8Array(await object.arrayBuffer()),mime=kind==='full'?r.mime_type:r.thumb_mime_type;
 if(bytes.length!==object.size||(kind==='full'&&bytes.length!==r.byte_size)||!inspectImage(bytes,mime,kind==='thumb')||await hash(bytes)!==(kind==='full'?r.sha256:r.thumb_sha256))return fail(409,'PHOTO_INTEGRITY_FAILED');
 // Recheck access and the exact metadata after I/O; no cache or public URL.
 const current=await lookup();if(!current||JSON.stringify(current)!==JSON.stringify(r))return fail(404,'PHOTO_UNAVAILABLE');
 return new Response(bytes,{headers:{'content-type':mime,'content-disposition':'inline','cache-control':'private, no-store','x-content-type-options':'nosniff','content-security-policy':"default-src 'none'; sandbox",'referrer-policy':'no-referrer'}});
 }catch{return fail(503,'PHOTO_READ_UNCONFIRMED')}
}
export async function storageSummary(db,enabled,org,digest){
 if(enabled!=='true'||!db||!scope(org,digest))return fail(503,'STORAGE_UNAVAILABLE');
 try{const row=await db.prepare(STORAGE_SUMMARY_SQL).bind(digest,org).first();return row?Response.json({ok:true,...row,actualR2Bytes:null},{headers:{'cache-control':'no-store'}}):fail(403,'ACCESS_DENIED')}catch{return fail(503,'STORAGE_UNAVAILABLE')}
}
export async function changePhotoTrash(db,enabled,org,digest,id,action,confirmed){
 if(enabled!=='true'||!db||!scope(org,digest))return fail(503,'STORAGE_UNAVAILABLE');
 if(typeof id!=='string'||!UUID.test(id)||!['trash','restore'].includes(action)||(action==='trash'&&confirmed!==true))return fail(400,'INVALID_INPUT');
 try{const row=await db.prepare(action==='trash'?TRASH_SQL:RESTORE_SQL).bind(digest,org,org,id).first();return row?.id===id?Response.json({ok:true,id},{headers:{'cache-control':'no-store'}}):fail(409,'ACTION_NOT_AVAILABLE')}catch{return fail(503,'WRITE_UNCONFIRMED')}
}
