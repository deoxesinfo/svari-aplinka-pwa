import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {DatabaseSync} from "node:sqlite";
import {MEDIA_TEST_ORIGIN,MEDIA_PRODUCTION_ORIGIN,resolveMediaContext,mediaObjectKeys,validMediaKey,mediaSchemaReady} from "../server/media-environment.mjs";
import {mediaReadQuery,mediaSummaryQuery,mediaTrashQuery} from "../server/media-read-sql.mjs";
import {readVerifiedMedia} from "../server/media-read-r2.mjs";
const id=n=>"10000000-0000-4000-8000-"+String(n).padStart(12,"0");
const org=id(1),user=id(2),job=id(3),address=id(4),photo=id(5),other=id(6),person=id(7);
const digest="a".repeat(64),sha=async b=>createHash("sha256").update(b).digest("hex");
const bucket=()=>({get:async()=>null,put:async()=>{throw Error("unexpected object write");}});
function environment(mode){
 const test=mode==="test",origin=test?MEDIA_TEST_ORIGIN:MEDIA_PRODUCTION_ORIGIN;
 return {request:new Request(origin+"/api/workspace/photos/read"),env:{SA_V4_AUTH_ENABLED:"true",SA_V4_MEDIA_SCHEMA_READY:"true",SA_V4_ORIGIN:origin,SA_DB:{},[test?"SA_V4_MEDIA_PREVIEW_ENABLED":"SA_V4_MEDIA_PRODUCTION_ENABLED"]:"true",[test?"SA_TEST_R2":"SA_PHOTOS"]:bucket()}};
}
test("exact origin selects only the approved environment binding",()=>{
 for(const mode of ["test","production"]){const {request,env}=environment(mode),m=resolveMediaContext(request,env);assert.equal(m.mode,mode);assert.equal(m.bucket,env[mode==="test"?"SA_TEST_R2":"SA_PHOTOS"]);assert.equal(m.staffEnabled,false);}
});
test("no cross-environment alias, ambiguous flags, wrong origin, or legacy bucket fallback",()=>{
 for(const mode of ["test","production"]){const {request,env}=environment(mode),opposite=mode==="test"?"SA_PHOTOS":"SA_TEST_R2",flag=mode==="test"?"SA_V4_MEDIA_PRODUCTION_ENABLED":"SA_V4_MEDIA_PREVIEW_ENABLED";
  for(const delta of [{[opposite]:bucket()},{[flag]:"true"},{SA_MEDIA:bucket()},{SA_V4_MEDIA_SCHEMA_READY:"false"},{SA_V4_AUTH_ENABLED:"false"},{SA_V4_ORIGIN:"https://other.invalid"}])assert.equal(resolveMediaContext(request,{...env,...delta}),null);
  assert.equal(resolveMediaContext(new Request(request.url,{headers:{"sec-fetch-site":"cross-site"}}),env),null);
  assert.equal(resolveMediaContext(new Request("https://unknown.svari-aplinka-pwa.pages.dev/api/workspace/photos/read"),env),null);
 }
});
test("media prefixes are distinct, legacy and traversal keys rejected",()=>{
 const p=mediaObjectKeys("production",org,photo),t=mediaObjectKeys("test",org,photo);
 assert.equal(p.full,"sa-v3-prod/"+org+"/"+photo+"/full");assert.equal(t.thumb,"sa-v3-test/"+org+"/"+photo+"/thumb");
 assert.equal(validMediaKey("production",t.full),false);assert.equal(validMediaKey("test",p.full),false);assert.equal(validMediaKey("production","sa-v4/"+org+"/"+photo+"/full"),false);
 assert.throws(()=>mediaObjectKeys("production",org,"../old"));assert.throws(()=>mediaObjectKeys(undefined,org,photo));
});
test("schema marker and table must both exist",async()=>{
 const db=new DatabaseSync(":memory:"),d1={prepare:sql=>({first:async()=>db.prepare(sql).get()})};
 try{db.exec("CREATE TABLE sa_schema_versions(version TEXT PRIMARY KEY)");assert.equal(await mediaSchemaReady(d1),false);db.exec("INSERT INTO sa_schema_versions VALUES('0008')");assert.equal(await mediaSchemaReady(d1),false);db.exec("CREATE TABLE sa_v4_media_uploads(id TEXT)");assert.equal(await mediaSchemaReady(d1),true);}finally{db.close();}
});
const access="SELECT userId,organizationId,role,permissions_json FROM test_access WHERE session_hash=? AND active=1";
function fixture(role="admin",mode="production"){
 const db=new DatabaseSync(":memory:"),ctx={org,userId:user,jobId:job,addressId:address,role,sessionHash:digest,mediaMode:mode};
 db.exec("CREATE TABLE test_access(session_hash TEXT,userId TEXT,organizationId TEXT,role TEXT,permissions_json TEXT,active INTEGER); CREATE TABLE sa_person_accounts(organization_id TEXT,user_id TEXT,person_id TEXT); CREATE TABLE sa_people(organization_id TEXT,id TEXT,deleted_at TEXT,status TEXT,data_json TEXT); CREATE TABLE sa_jobs(organization_id TEXT,id TEXT,address_id TEXT,data_json TEXT,updated_at TEXT,status TEXT,deleted_at TEXT,archived_at TEXT); CREATE TABLE sa_addresses(organization_id TEXT,id TEXT,data_json TEXT,updated_at TEXT,status TEXT,deleted_at TEXT,archived_at TEXT); CREATE TABLE sa_job_account_assignments(organization_id TEXT,job_id TEXT,person_id TEXT,user_id TEXT,manager_user_id TEXT); CREATE TABLE sa_photo_metadata(id TEXT,organization_id TEXT,address_id TEXT,job_id TEXT,uploaded_by TEXT,object_key TEXT,thumbnail_key TEXT,mime_type TEXT,byte_size INTEGER,trashed_at TEXT,purged_at TEXT); CREATE TABLE sa_v4_media_uploads(id TEXT,organization_id TEXT,address_id TEXT,job_id TEXT,user_id TEXT,state TEXT,mime_type TEXT,thumb_mime_type TEXT,byte_size INTEGER,thumb_byte_size INTEGER,width INTEGER,height INTEGER,thumb_width INTEGER,thumb_height INTEGER,sha256 TEXT,thumb_sha256 TEXT)");
 db.prepare("INSERT INTO test_access VALUES(?,?,?,?,?,1)").run(digest,user,org,role,JSON.stringify({jobs:"view",photos:"view"}));
 db.prepare("INSERT INTO sa_person_accounts VALUES(?,?,?)").run(org,user,person);
 db.prepare("INSERT INTO sa_people VALUES(?,?,NULL,'aktyvus',?)").run(org,person,JSON.stringify({role:role==="worker"?"darbuotojas":"vadybininkas"}));
 db.prepare("INSERT INTO sa_jobs VALUES(?,?,?,?,?,'laukia',NULL,NULL)").run(org,job,address,JSON.stringify({managerId:person}),"j-rev");
 db.prepare("INSERT INTO sa_addresses VALUES(?,?,?,?,'aktyvus',NULL,NULL)").run(org,address,"{}","a-rev");
 db.prepare("INSERT INTO sa_job_account_assignments VALUES(?,?,?,?,?)").run(org,job,person,user,user);
 const keys=mediaObjectKeys(mode,org,photo);
 db.prepare("INSERT INTO sa_photo_metadata VALUES(?,?,?,?,?,?,?,'image/webp',30,NULL,NULL)").run(photo,org,address,job,user,keys.full,keys.thumb);
 db.prepare("INSERT INTO sa_v4_media_uploads VALUES(?,?,?,?,?,'committed','image/webp','image/webp',30,30,10,10,10,10,?,?)").run(photo,org,address,job,user,digest,digest);
 return {db,ctx,get:q=>db.prepare(q.sql).get(...q.args)};
}
test("admin scoped read rejects wrong tenant, legacy namespace, revoked session",()=>{
 const f=fixture();try{assert.equal(f.get(mediaReadQuery(f.ctx,photo,access)).id,photo);assert.equal(f.get(mediaReadQuery({...f.ctx,org:other},photo,access)),undefined);assert.equal(f.get(mediaReadQuery({...f.ctx,mediaMode:"test"},photo,access)),undefined);f.db.exec("UPDATE test_access SET active=0");assert.equal(f.get(mediaReadQuery(f.ctx,photo,access)),undefined);}finally{f.db.close();}
});
test("worker photo read is company-wide; permission, tenant, active personnel and receipt integrity remain required",()=>{
 const f=fixture("worker");try{const read=()=>f.get(mediaReadQuery(f.ctx,photo,access));assert.equal(read().id,photo);f.db.prepare("UPDATE sa_photo_metadata SET uploaded_by=?").run(other);assert.equal(read(),undefined);f.db.prepare("UPDATE sa_v4_media_uploads SET user_id=?").run(other);assert.equal(read().uploaded_by,other);f.db.exec("DELETE FROM sa_job_account_assignments");assert.equal(read().id,photo);f.db.prepare("UPDATE test_access SET permissions_json=?").run(JSON.stringify({jobs:"none",photos:"view"}));assert.equal(read().id,photo);assert.equal(f.get(mediaReadQuery({...f.ctx,org:other},photo,access)),undefined);f.db.exec("UPDATE sa_people SET status='nebedirba'");assert.equal(read(),undefined);f.db.exec("UPDATE sa_people SET status='aktyvus'");f.db.prepare("UPDATE test_access SET permissions_json=?").run(JSON.stringify({jobs:"view",photos:"none"}));assert.equal(read(),undefined);f.db.prepare("UPDATE test_access SET permissions_json=?").run(JSON.stringify({photos:"view"}));f.db.exec("UPDATE test_access SET active=0");assert.equal(read(),undefined);}finally{f.db.close();}
});
test("confirmed admin trash and restore are metadata-only, scope and state guarded",()=>{
 const f=fixture();try{const read=()=>f.get(mediaReadQuery(f.ctx,photo,access));assert.equal(f.get(mediaSummaryQuery(f.ctx,access)).active,1);assert.throws(()=>mediaTrashQuery(f.ctx,photo,"trash",false,access));assert.throws(()=>mediaTrashQuery({...f.ctx,role:"worker"},photo,"trash",true,access));assert.equal(f.get(mediaTrashQuery({...f.ctx,mediaMode:"test"},photo,"trash",true,access)),undefined);assert.equal(f.get(mediaTrashQuery(f.ctx,photo,"trash",true,access)).id,photo);assert.equal(read(),undefined);assert.equal(f.get(mediaSummaryQuery(f.ctx,access)).trashed,1);assert.equal(f.get(mediaTrashQuery(f.ctx,photo,"trash",true,access)),undefined);assert.equal(f.get(mediaTrashQuery(f.ctx,photo,"restore",true,access)).trashed_at,null);assert.equal(read().id,photo);assert.equal(f.db.prepare("SELECT count(*) n FROM sa_v4_media_uploads").get().n,1);}finally{f.db.close();}
});
function image(){const b=new Uint8Array(30),v=new DataView(b.buffer);for(const [i,s] of [[0,"RIFF"],[8,"WEBP"],[12,"VP8L"]])for(let n=0;n<s.length;n++)b[i+n]=s.charCodeAt(n);v.setUint32(4,22,true);v.setUint32(16,10,true);b[20]=47;v.setUint32(21,9|(9<<14),true);return b;}
test("private read verifies bytes, exact namespace and reauthorization after object access",async()=>{
 const f=fixture(),bytes=image(),hash=await sha(bytes);try{f.db.prepare("UPDATE sa_v4_media_uploads SET sha256=?,thumb_sha256=?").run(hash,hash);const q=mediaReadQuery(f.ctx,photo,access),calls=[];const b={get:async key=>{calls.push(key);return {size:bytes.length,httpMetadata:{contentType:"image/webp"},arrayBuffer:async()=>bytes.buffer};}};const options={bucket:b,mode:"production",org,id:photo,kind:"full",load:async()=>f.get(q),sha};assert.equal((await readVerifiedMedia(options)).mime,"image/webp");assert.deepEqual(calls,[mediaObjectKeys("production",org,photo).full]);await assert.rejects(readVerifiedMedia({...options,mode:"test"}),/MEDIA_KEY_MISMATCH/);assert.equal(calls.length,1);let n=0;assert.equal(await readVerifiedMedia({...options,load:async()=>++n===1?f.get(q):null}),null);await assert.rejects(readVerifiedMedia({...options,bucket:{get:async()=>({size:30,httpMetadata:{contentType:"image/webp"},arrayBuffer:async()=>new Uint8Array(30).buffer})}}),/MEDIA_R2_MISMATCH/);}finally{f.db.close();}
});

test("trash preview is explicit, admin-only, tenant-scoped and excludes pending purge",()=>{
 const f=fixture();try{
  const read=ctx=>f.get(mediaReadQuery(ctx,photo,access)),trash={...f.ctx,trashView:true};
  assert.equal(read(trash),undefined);assert.equal(read(f.ctx).id,photo);
  f.get(mediaTrashQuery(f.ctx,photo,"trash",true,access));
  assert.equal(read(f.ctx),undefined);assert.equal(read(trash).id,photo);
  assert.throws(()=>read({...trash,role:"worker"}));assert.throws(()=>read({...trash,role:"manager"}));
  assert.equal(read({...trash,org:other}),undefined);assert.equal(read({...trash,mediaMode:"test"}),undefined);
  f.db.exec("UPDATE sa_photo_metadata SET purged_at='P7_DELETE_PENDING'");
  assert.equal(read(trash),undefined);
  f.db.exec("UPDATE sa_photo_metadata SET purged_at=NULL; UPDATE test_access SET active=0");
  assert.equal(read(trash),undefined);
 }finally{f.db.close();}
});
