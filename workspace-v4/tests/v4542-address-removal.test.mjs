import test from "node:test";import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {removeAddressRetainingPhotos} from "../server/address-retained-removal.mjs";
import {mediaTrashQuery} from "../server/media-read-sql.mjs";
import {mediaObjectKeys} from "../server/media-environment.mjs";
const id=n=>"10000000-0000-4000-8000-"+String(n).padStart(12,"0"),org=id(1),foreign=id(2),address=id(3),job=id(4),photo=id(5),actor=id(6),now="2026-12-08T12:00:00.000Z",sessionHash="a".repeat(64),accessSQL="SELECT organizationId,userId,role FROM actors WHERE session=?";
function fixture(){
 const sql=new DatabaseSync(":memory:");sql.exec("PRAGMA foreign_keys=ON;CREATE TABLE actors(session,organizationId,userId,role);CREATE TABLE sa_addresses(organization_id,id,updated_at,archived_at,deleted_at,status,data_json,PRIMARY KEY(organization_id,id));CREATE TABLE sa_jobs(organization_id,id,address_id,updated_at,archived_at,deleted_at,data_json,PRIMARY KEY(organization_id,id),FOREIGN KEY(organization_id,address_id) REFERENCES sa_addresses(organization_id,id));CREATE TABLE sa_photo_metadata(organization_id,id,address_id,job_id,uploaded_by,mime_type,byte_size,object_key,thumbnail_key,trashed_at,purged_at,PRIMARY KEY(organization_id,id),FOREIGN KEY(organization_id,address_id) REFERENCES sa_addresses(organization_id,id),FOREIGN KEY(organization_id,job_id) REFERENCES sa_jobs(organization_id,id));CREATE TABLE sa_v4_media_uploads(organization_id,id,address_id,job_id,user_id,state,mime_type,byte_size);CREATE TABLE sa_photo_upload_intents(organization_id,address_id,state);CREATE TABLE sa_v4_media_write_leases(organization_id,photo_id);CREATE TABLE sa_schedule_rules(organization_id,address_id,active,updated_at);CREATE TABLE sa_address_assignments(organization_id,address_id);CREATE TABLE sa_address_account_access(organization_id,address_id);CREATE TABLE sa_job_account_assignments(organization_id,job_id,person_id);CREATE TABLE sa_activity_log(id PRIMARY KEY,organization_id,actor_id,subject_type,subject_id,action,details_json);");
 sql.prepare("INSERT INTO actors VALUES(?,?,?,'admin')").run(sessionHash,org,actor);
 for(const o of [org,foreign]){
  const keys=mediaObjectKeys("test",o,photo);
  sql.prepare("INSERT INTO sa_addresses VALUES(?,?,?,?,NULL,'sustabdytas',?)").run(o,address,now,now,JSON.stringify({planPhotoIds:[photo]}));
  sql.prepare("INSERT INTO sa_jobs VALUES(?,?,?,?,NULL,NULL,'{}')").run(o,job,address,now);
  sql.prepare("INSERT INTO sa_photo_metadata VALUES(?,?,?,?,?,'image/jpeg',1,?,?,NULL,NULL)").run(o,photo,address,job,actor,keys.full,keys.thumb);
  sql.prepare("INSERT INTO sa_v4_media_uploads VALUES(?,?,?,?,?,'committed','image/jpeg',1)").run(o,photo,address,job,actor);
  sql.prepare("INSERT INTO sa_schedule_rules VALUES(?,?,1,?)").run(o,address,now);
  for(const t of ["sa_address_assignments","sa_address_account_access"])sql.prepare("INSERT INTO "+t+" VALUES(?,?)").run(o,address);
  sql.prepare("INSERT INTO sa_job_account_assignments VALUES(?,?,?)").run(o,job,id(10));
 }
 const db={prepare(q){return{bind(...args){const s=sql.prepare(q);return{first:async()=>s.get(...args),run(){const results=s.all(...args),changes=sql.prepare("SELECT changes() n").get().n;return{success:true,results,meta:{changes}}}}}}},async batch(stmts){sql.exec("BEGIN");try{const result=stmts.map(s=>s.run());sql.exec("COMMIT");return result;}catch(e){sql.exec("ROLLBACK");throw e;}}};
 const input={db,org,actor,sessionHash,accessSQL,media:{mode:"test",bucket:{list:async()=>({objects:[],truncated:false})}},auditId:id(7),now,command:{action:"purge",confirmed:true,id:address,expectedUpdatedAt:now}};
 return{sql,input};
}
test("retained removal is tenant-scoped, atomic and keeps original photo keys and foreign keys",async()=>{const {sql,input}=fixture();try{
 const before=sql.prepare("SELECT object_key,thumbnail_key FROM sa_photo_metadata WHERE organization_id=?").get(org);
 const result=await removeAddressRetainingPhotos(input);assert.equal(result.status,200);assert.equal(result.body.retainedForPhotos,true);
 const local=sql.prepare("SELECT deleted_at,json_extract(data_json,'$._addressRemoved') marker FROM sa_addresses WHERE organization_id=?").get(org);assert.ok(local.deleted_at);assert.equal(local.marker,1);
 assert.equal(sql.prepare("SELECT active FROM sa_schedule_rules WHERE organization_id=?").get(org).active,0);
 assert.equal(sql.prepare("SELECT count(*) n FROM sa_job_account_assignments WHERE organization_id=?").get(org).n,0);
 assert.equal(sql.prepare("SELECT count(*) n FROM sa_addresses WHERE organization_id=? AND deleted_at IS NULL").get(foreign).n,1);
 const after=sql.prepare("SELECT object_key,thumbnail_key,trashed_at,purged_at FROM sa_photo_metadata WHERE organization_id=?").get(org);assert.equal(after.object_key,before.object_key);assert.equal(after.thumbnail_key,before.thumbnail_key);assert.ok(after.trashed_at);assert.equal(after.purged_at,null);assert.equal(sql.prepare("SELECT trashed_at FROM sa_photo_metadata WHERE organization_id=?").get(foreign).trashed_at,null);assert.deepEqual(sql.prepare("PRAGMA foreign_key_check").all(),[]);
 const q=mediaTrashQuery({org,userId:actor,sessionHash,role:"admin",mediaMode:"test"},photo,"restore",true,accessSQL);assert.equal(sql.prepare(q.sql).all(...q.args).length,0);
 assert.equal((await removeAddressRetainingPhotos({...input,auditId:id(8)})).status,409);
 }finally{sql.close();}});
test("pending uploads, stale revision, wrong scope and unconfirmed commands leave records unchanged",async()=>{const {sql,input}=fixture();try{
 sql.prepare("INSERT INTO sa_photo_upload_intents VALUES(?,?,'pending')").run(org,address);
 assert.equal((await removeAddressRetainingPhotos(input)).status,409);
 sql.prepare("DELETE FROM sa_photo_upload_intents").run();
 assert.equal((await removeAddressRetainingPhotos({...input,command:{...input.command,expectedUpdatedAt:"2026-12-07T12:00:00Z"}})).status,409);
 assert.equal((await removeAddressRetainingPhotos({...input,org:foreign})).status,409);
 assert.equal((await removeAddressRetainingPhotos({...input,command:{...input.command,confirmed:false}})).status,400);
 assert.equal(sql.prepare("SELECT count(*) n FROM sa_activity_log").get().n,0);assert.equal(sql.prepare("SELECT count(*) n FROM sa_photo_metadata WHERE trashed_at IS NOT NULL").get().n,0);
 }finally{sql.close();}});

import {planKeys,planMeta,planPayloadsRetainable,retainedPlanTrash} from "../server/object-plan-contract.mjs";
test("archived object plans retain bytes and enter virtual trash only after removed marker",async()=>{
 const k=planKeys("test",org,address,photo),row={id:photo,state:"active",createdAt:now,width:1,height:1,byteSize:1,thumbByteSize:1,fullHash:"a".repeat(64),thumbHash:"b".repeat(64)};
 const media={mode:"test",bucket:{list:async()=>({objects:[{key:k.meta,customMetadata:planMeta(row)},{key:k.full},{key:k.thumb}],truncated:false})}};
 assert.equal(await planPayloadsRetainable(media,org,address),true);
 assert.equal(retainedPlanTrash(row,null).state,"active");const trash=retainedPlanTrash(row,now);assert.equal(trash.state,"trash");assert.equal(trash.trashedAt,now);assert.equal(row.state,"active");
 assert.equal(await planPayloadsRetainable({mode:"test",bucket:{list:async()=>({objects:[{key:k.meta,customMetadata:planMeta(row,"pending")},{key:k.full}],truncated:false})}},org,address),false);
 assert.equal(await planPayloadsRetainable({mode:"test",bucket:{list:async()=>({objects:[{key:k.meta,customMetadata:planMeta(row)},{key:k.full}],truncated:false})}},org,address),false);
});
