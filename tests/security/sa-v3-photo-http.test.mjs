import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import {onRequest} from '../../functions/api/v3/photos/read.ts';
import {readV3Photo,readV3StorageSummary} from '../../src/lib/sa-v3-photo-client.ts';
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
const token='A'.repeat(43),adminToken='B'.repeat(43);
for(const [u,t] of [['u',token],['a',adminToken]])db.prepare('UPDATE sa_sessions SET session_token_hash=? WHERE user_id=?').run(createHash('sha256').update(t).digest('hex'),u);
const route=(query='mode=image&id='+id+'&kind=full',headers={},env={})=>onRequest({request:new Request('https://test.pages.dev/api/v3/photos/read?'+query,{headers:{cookie:'__Host-sa_session='+token,'x-organization-id':org,...headers}}),env:{SA_DB:binding,SA_ASSIGNMENT_SCHEMA_READY:'true',SA_TEST_PHOTOS_ENABLED:'true',SA_TEST_R2:bucket,...env}});
return {db,bytes,route,adminToken,read:(t=digest,kind='full')=>readTestPhoto(binding,bucket,'true',org,t,id,kind),summary:t=>storageSummary(binding,'true',org,t),trash:(t,action,confirmed)=>changePhotoTrash(binding,'true',org,t,id,action,confirmed),calls:()=>calls,afterGet(fn){afterGet=fn}}}
test('private image route checks cookie, origin, flags and query',async()=>{const f=fixture();try{assert.equal((await f.route()).status,200);assert.equal((await f.route(undefined,{cookie:''})).status,401);assert.equal((await f.route(undefined,{'sec-fetch-site':'cross-site'})).status,403);assert.equal((await f.route(undefined,{}, {SA_TEST_PHOTOS_ENABLED:'false'})).status,503);assert.equal((await f.route('mode=image&id='+id+'&kind=full&kind=thumb')).status,400);assert.equal(f.calls(),1)}finally{f.db.close()}});
test('summary route is admin-only and never reads R2',async()=>{const f=fixture();try{assert.equal((await f.route('mode=summary')).status,403);const r=await f.route('mode=summary',{cookie:'__Host-sa_session='+f.adminToken});assert.equal(r.status,200);assert.equal((await r.json()).actualR2Bytes,null);assert.equal(f.calls(),0)}finally{f.db.close()}});
test('browser transport reads private image and summary without fallback',async()=>{const f=fixture(),old=globalThis.fetch;try{globalThis.fetch=async(url,init)=>{assert.equal(init.credentials,'same-origin');assert.equal(init.cache,'no-store');assert.equal(init.redirect,'error');assert.ok(url.startsWith('/api/v3/photos/read?'));return f.route(url.split('?')[1],{'x-organization-id':init.headers['x-organization-id'],cookie:'__Host-sa_session='+f.adminToken})};assert.equal((await readV3Photo(org,id,'thumb')).size,24);assert.equal((await readV3StorageSummary(org)).recordedFullBytes,24);await assert.rejects(readV3Photo(org,'../x','full'));globalThis.fetch=async()=>Response.json({ok:true,records:1,active:0,trashed:0,recordedFullBytes:2,actualR2Bytes:2});await assert.rejects(readV3StorageSummary(org));await assert.rejects(readV3Photo(org,id,'full'))}finally{globalThis.fetch=old;f.db.close()}});
