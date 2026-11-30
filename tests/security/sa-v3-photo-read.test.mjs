import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import {readTestPhoto,storageSummary,changePhotoTrash} from '../../server/security/photo-read.mjs';
const org='11111111-2222-4333-8444-555555555555',id='22222222-3333-4444-8555-666666666666',digest='a'.repeat(64),other='b'.repeat(64),admin='c'.repeat(64),key='sa-v3-test/'+org+'/'+id;
function fixture(){const db=new DatabaseSync(':memory:');db.exec(`CREATE TABLE sa_users(id TEXT,suspended_at TEXT,deleted_at TEXT);
CREATE TABLE sa_sessions(session_token_hash TEXT,user_id TEXT,revoked_at TEXT,expires_at TEXT);
CREATE TABLE sa_memberships(organization_id TEXT,user_id TEXT,role TEXT,active INT);
CREATE TABLE sa_account_directory(organization_id TEXT,user_id TEXT,suspended_at TEXT,deleted_at TEXT,activation_required INT,activation_completed_at TEXT);
CREATE TABLE sa_user_permissions(organization_id TEXT,user_id TEXT,module TEXT,access TEXT);
CREATE TABLE sa_job_account_assignments(organization_id TEXT,job_id TEXT,user_id TEXT);
CREATE TABLE sa_photo_metadata(id TEXT,organization_id TEXT,job_id TEXT,uploaded_by TEXT,object_key TEXT,thumbnail_key TEXT,byte_size INT,trashed_at TEXT,purged_at TEXT);
CREATE TABLE sa_photo_upload_intents(id TEXT,organization_id TEXT,state TEXT,mime_type TEXT,thumb_mime_type TEXT,sha256 TEXT,thumb_sha256 TEXT,byte_size INT);
CREATE TABLE sa_photo_gps_proofs(organization_id TEXT,photo_id TEXT,sha256 TEXT);`);
for(const [u,role,t] of [['u','worker',digest],['v','worker',other],['a','admin',admin]]){db.prepare('INSERT INTO sa_users VALUES(?,NULL,NULL)').run(u);db.prepare('INSERT INTO sa_sessions VALUES(?,?,NULL,?)').run(t,u,'2099-01-01');db.prepare('INSERT INTO sa_memberships VALUES(?,?,?,1)').run(org,u,role);db.prepare('INSERT INTO sa_account_directory VALUES(?,?,NULL,NULL,0,NULL)').run(org,u);db.prepare("INSERT INTO sa_user_permissions VALUES(?,?,'photos','view')").run(org,u)}
const bytes=new Uint8Array(24);bytes.set([255,216,255]);bytes.set([255,217],22);const hash=createHash('sha256').update(bytes).digest('hex');
db.prepare('INSERT INTO sa_job_account_assignments VALUES(?,?,?)').run(org,'j','u');db.prepare('INSERT INTO sa_photo_metadata VALUES(?,?,?,?,?,?,24,NULL,NULL)').run(id,org,'j','u',key+'/full',key+'/thumb');db.prepare("INSERT INTO sa_photo_upload_intents VALUES(?,?,'committed','image/jpeg','image/jpeg',?,?,24)").run(id,org,hash,hash);db.prepare('INSERT INTO sa_photo_gps_proofs VALUES(?,?,?)').run(org,id,hash);
const binding={prepare(sql){return {bind(...args){return {first:async()=>db.prepare(sql).get(...args)??null}}}}};let calls=0,afterGet=()=>{};const bucket={async get(k){calls++;afterGet();return {key:k,size:bytes.length,arrayBuffer:async()=>bytes.slice().buffer}}};
return {db,bytes,read:(t=digest,kind='full')=>readTestPhoto(binding,bucket,'true',org,t,id,kind),summary:t=>storageSummary(binding,'true',org,t),trash:(t,action,confirmed)=>changePhotoTrash(binding,'true',org,t,id,action,confirmed),calls:()=>calls,afterGet(fn){afterGet=fn}}}
test('private authorized full and thumbnail, no foreign R2 request',async()=>{const f=fixture();try{assert.equal((await f.read(other)).status,404);assert.equal(f.calls(),0);const r=await f.read();assert.equal(r.status,200);assert.equal(r.headers.get('cache-control'),'private, no-store');assert.deepEqual(new Uint8Array(await r.arrayBuffer()),f.bytes);assert.equal((await f.read(admin,'thumb')).status,200)}finally{f.db.close()}});
test('checksum mismatch and access changed during I/O deny response',async()=>{const f=fixture();try{f.bytes[4]=1;assert.equal((await f.read()).status,409);f.bytes[4]=0;f.afterGet(()=>f.db.exec("UPDATE sa_sessions SET revoked_at='now'"));assert.equal((await f.read()).status,404)}finally{f.db.close()}});
test('legacy object key never read',async()=>{const f=fixture();try{f.db.exec("UPDATE sa_photo_metadata SET object_key='sa/old/photo'");assert.equal((await f.read(admin)).status,404);assert.equal(f.calls(),0)}finally{f.db.close()}});
test('admin metadata summary and confirmed reversible trash only',async()=>{const f=fixture();try{assert.equal((await f.summary(digest)).status,403);assert.deepEqual(await (await f.summary(admin)).json(),{ok:true,records:1,active:1,trashed:0,recordedFullBytes:24,actualR2Bytes:null});assert.equal((await f.trash(digest,'trash',true)).status,409);assert.equal((await f.trash(admin,'trash',false)).status,400);assert.equal((await f.trash(admin,'trash',true)).status,200);assert.equal((await f.read(admin)).status,404);assert.equal((await (await f.summary(admin)).json()).trashed,1);assert.equal((await f.trash(admin,'restore',false)).status,200);assert.equal((await f.read()).status,200)}finally{f.db.close()}});
