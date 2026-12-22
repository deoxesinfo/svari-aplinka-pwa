import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {reserveQuery,receiptQuery,commitBatch,confirmCommit} from '../server/media-write-sql.mjs';
import {mediaReadQuery,mediaTrashQuery,mediaListQuery,mediaCaptureQuery} from '../server/media-read-sql.mjs';
import {mediaSchemaReady} from '../server/media-environment.mjs';
const dir=new URL('../../db/migrations/',import.meta.url);
const files=readdirSync(dir).filter(x=>/^000[1-8]_.*\.sql$/.test(x)).sort();
const access=JSON.parse(readFileSync(new URL('../../server/sa-v3-current-access.ts',import.meta.url),'utf8').match(/export const CURRENT_ACCESS_SQL=("(?:\\.|[^"\\])*");/)[1]);
const uid=n=>'10000000-0000-4000-8000-'+String(n).padStart(12,'0');
const org=uid(1),user=uid(2),person=uid(3),address=uid(4),job=uid(5),otherAddress=uid(6),otherOrg=uid(7),photo=uid(8),request=uid(9),admin=uid(10),sessionHash='a'.repeat(64),now='2026-12-02T10:00:00Z';
const ctx={mediaMode:'test',org,userId:user,jobId:job,addressId:address,role:'worker',sessionHash};
const plan={id:photo,requestId:request,sha256:'b'.repeat(64),thumbSha256:'c'.repeat(64),mimeType:'image/webp',thumbMimeType:'image/jpeg',byteSize:1000,thumbByteSize:100,width:1600,height:1200,thumbWidth:400,thumbHeight:300,tag:'po',addressRevision:now,jobRevision:now,now,proof:{mode:'gps_live',radius:50,distanceMeters:1,accuracyMeters:10,verifiedAt:now}};
const migrate=(db,i)=>db.exec(readFileSync(new URL(files[i-1],dir),'utf8'));
const schema=db=>db.prepare("SELECT type,name,tbl_name,sql FROM sqlite_master WHERE type IN ('table','index','trigger') AND name NOT LIKE 'sqlite_%' AND name <> '_cf_KV' ORDER BY type,name").all().map(r=>[r.type,r.name,r.tbl_name,r.sql]);
const digest=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const rows=(db,t)=>db.prepare('SELECT * FROM '+t+' ORDER BY rowid').all();
function fixture(populated=true,apply=true){
 assert.equal(files.length,8);
 const db=new DatabaseSync(':memory:');db.exec('PRAGMA foreign_keys=ON');for(let i=1;i<=7;i++)migrate(db,i);
 if(populated){
 db.prepare('INSERT INTO sa_organizations(id,name) VALUES(?,?)').run(org,'Synthetic');db.prepare('INSERT INTO sa_organizations(id,name) VALUES(?,?)').run(otherOrg,'Other synthetic');
 for(const [id,role] of [[user,'worker'],[admin,'admin']]){
  const email=id+'@example.invalid';db.prepare('INSERT INTO sa_users(id,email) VALUES(?,?)').run(id,email);db.prepare('INSERT INTO sa_memberships(organization_id,user_id,role,active) VALUES(?,?,?,1)').run(org,id,role);db.prepare('INSERT INTO sa_account_directory(organization_id,user_id,email,activation_required) VALUES(?,?,?,0)').run(org,id,email);
 }
 db.prepare('INSERT INTO sa_sessions(id,user_id,session_token_hash,expires_at) VALUES(?,?,?,?)').run(uid(11),user,sessionHash,'2099-01-01T00:00:00Z');
 db.prepare('INSERT INTO sa_sessions(id,user_id,session_token_hash,expires_at) VALUES(?,?,?,?)').run(uid(12),admin,'d'.repeat(64),'2099-01-01T00:00:00Z');
 for(const m of ['photos','jobs'])db.prepare("INSERT INTO sa_user_permissions(organization_id,user_id,module,access) VALUES(?,?,?,'edit')").run(org,user,m);
 db.prepare('INSERT INTO sa_people(id,organization_id,data_json) VALUES(?,?,?)').run(person,org,JSON.stringify({role:'darbuotojas'}));db.prepare('INSERT INTO sa_person_accounts VALUES(?,?,?)').run(org,person,user);
 for(const id of [address,otherAddress])db.prepare("INSERT INTO sa_addresses(id,organization_id,data_json,status,updated_at) VALUES(?,?,?,'aktyvus',?)").run(id,org,'{}',now);
 db.prepare('INSERT INTO sa_jobs(id,organization_id,address_id,data_json,updated_at) VALUES(?,?,?,?,?)').run(job,org,address,'{}',now);db.prepare('INSERT INTO sa_job_account_assignments(organization_id,job_id,person_id,user_id) VALUES(?,?,?,?)').run(org,job,person,user);
 db.prepare('INSERT INTO sa_photo_metadata(id,organization_id,address_id,job_id,uploaded_by,object_key,mime_type,byte_size) VALUES(?,?,?,?,?,?,?,?)').run(uid(13),org,address,job,user,'legacy/photo.jpg','image/jpeg',99);
 }
 if(apply)migrate(db,8);return db;
}
const withDb=(f,opts=[])=>{const db=fixture(...opts);try{return f(db);}finally{db.close();}};
const run=(db,q)=>db.prepare(q.sql).run(...q.args);
const get=(db,q)=>db.prepare(q.sql).get(...q.args);
function reserve(db,p=plan,c=ctx){return run(db,reserveQuery(c,p,access));}
function commit(db,p=plan,c=ctx){
 db.exec('BEGIN');try{const result=commitBatch(c,p,access).map(q=>q.kind==='readback'?{success:true,results:db.prepare(q.sql).all(...q.args)}:{success:true,meta:{changes:Number(run(db,q).changes)}});const out=confirmCommit(result);db.exec('COMMIT');return out;}catch(e){db.exec('ROLLBACK');throw e;}
}
const adminCtx={...ctx,userId:admin,role:'admin',sessionHash:'d'.repeat(64)};
test('original 0001–0007 schema fingerprint and additive 0008 schema match',()=>withDb(db=>{
 const old=schema(db);assert.equal(digest(old),'2d237b0e3fb00b19e4af7b6f20bd9b7119c72e9ddfd2184bba92078343a3569e');migrate(db,8);const next=schema(db);assert.equal(digest(next),'4dca43756b65cec0bb112fa3b5d8ddd1c0fa21016bee873d47dd9f5f6481771f');assert.equal(next.filter(x=>x[0]==='table').length,34);assert.equal(next.filter(x=>x[0]==='index').length,29);assert.equal(next.filter(x=>x[0]==='trigger').length,12);assert.deepEqual(next.filter(x=>!x[1].startsWith('sa_v4_media')),old);assert.equal(db.prepare('SELECT count(*) n FROM sa_schema_versions').get().n,8);assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[]);
},[false,false]));
test('populated TEST schema migration preserves all prior data including sessions and legacy photo',()=>withDb(db=>{
 const tables=schema(db).filter(x=>x[0]==='table'&&x[1]!=='sa_schema_versions').map(x=>x[1]);const snapshot=()=>tables.map(t=>[t,db.prepare('SELECT * FROM '+t).all()]);const old=snapshot();migrate(db,8);assert.deepEqual(snapshot(),old);assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[]);assert.throws(()=>migrate(db,8));
},[true,false]));
test('GPS and no-GPS reservation proof from actual server format accepted',()=>withDb(db=>{
 assert.equal(Number(reserve(db).changes),1);assert.equal(Number(reserve(db,{...plan,id:uid(14),requestId:uid(15),sha256:'e'.repeat(64),proof:{mode:'none',verifiedAt:now}}).changes),1);
}));
test('invalid GPS radius, accuracy, stale proof, coordinates, override and fractional dimensions rejected',()=>withDb(db=>{
 for(const p of [{proof:{...plan.proof,radius:100}},{proof:{...plan.proof,accuracyMeters:51}},{proof:{...plan.proof,distanceMeters:51}},{proof:{...plan.proof,verifiedAt:'old'}},{proof:{...plan.proof,latitude:54.9}},{proof:{mode:'admin_override',verifiedAt:now}},{width:1.5},{thumbByteSize:524289}])assert.throws(()=>reserve(db,{...plan,...p}));assert.equal(db.prepare('SELECT count(*) n FROM sa_v4_media_uploads').get().n,0);
}));
test('real authorization query denies wrong membership, revoked session, wrong assignment and missing permission',()=>withDb(db=>{
 assert.equal(Number(reserve(db,plan,{...ctx,org:otherOrg}).changes),0);assert.equal(Number(reserve(db,plan,{...ctx,addressId:otherAddress}).changes),0);db.exec("UPDATE sa_user_permissions SET access='view' WHERE module='photos'");assert.equal(Number(reserve(db).changes),0);db.exec("UPDATE sa_user_permissions SET access='edit'; DELETE FROM sa_job_account_assignments");assert.equal(Number(reserve(db).changes),0);db.prepare('INSERT INTO sa_job_account_assignments(organization_id,job_id,person_id,user_id) VALUES(?,?,?,?)').run(org,job,person,user);db.exec("UPDATE sa_sessions SET revoked_at='now'");assert.equal(Number(reserve(db).changes),0);
}));
test('real reserve enforces 15 slots including existing legacy photo and pending reservations',()=>withDb(db=>{
 for(let i=0;i<15;i++){const p={...plan,id:uid(100+i),requestId:uid(200+i),sha256:i.toString(16).padStart(64,'0')};assert.equal(Number(reserve(db,p).changes),i<14?1:0);}assert.equal(db.prepare('SELECT count(*) n FROM sa_v4_media_uploads').get().n,14);
}));
test('duplicate request and job hash cannot create extra reservation',()=>withDb(db=>{
 assert.equal(Number(reserve(db).changes),1);assert.equal(Number(reserve(db,{...plan,id:uid(16),sha256:'e'.repeat(64)}).changes),0);assert.equal(Number(reserve(db,{...plan,id:uid(17),requestId:uid(18)}).changes),0);
}));
test('pending identity immutable and job address change rejected, existing legacy photo still readable',()=>withDb(db=>{
 reserve(db);assert.throws(()=>db.prepare('UPDATE sa_v4_media_uploads SET address_id=? WHERE id=?').run(otherAddress,photo),/SA_MEDIA_RESERVATION_IMMUTABLE/);assert.throws(()=>db.prepare('UPDATE sa_jobs SET address_id=? WHERE id=?').run(otherAddress,job));assert.equal(db.prepare("SELECT object_key FROM sa_photo_metadata WHERE id=?").get(uid(13)).object_key,'legacy/photo.jpg');
}));
test('commit requires matching metadata and only pending-to-committed transition',()=>withDb(db=>{
 reserve(db);assert.throws(()=>db.prepare("UPDATE sa_v4_media_uploads SET state='committed' WHERE id=?").run(photo),/SA_MEDIA_COMMIT_INVALID/);assert.equal(commit(db).conflict,false);assert.equal(get(db,receiptQuery(ctx,request,access)).state,'committed');assert.throws(()=>db.prepare("UPDATE sa_v4_media_uploads SET state='pending' WHERE id=?").run(photo),/SA_MEDIA_COMMIT_INVALID/);assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[]);
}));
test('changed revision prevents commit and leaves pending record',()=>withDb(db=>{
 reserve(db);db.prepare('UPDATE sa_jobs SET updated_at=? WHERE id=?').run('changed',job);assert.equal(commit(db).conflict,true);assert.equal(db.prepare('SELECT state FROM sa_v4_media_uploads').get().state,'pending');assert.equal(db.prepare('SELECT count(*) n FROM sa_photo_metadata').get().n,1);
}));
test('actual commit/read/trash/restore SQL works in both namespaces without exposing legacy keys',()=>{
 for(const mediaMode of ['test','production'])withDb(db=>{const c={...ctx,mediaMode},a={...adminCtx,mediaMode};reserve(db,plan,c);assert.equal(commit(db,plan,c).conflict,false);const row=get(db,mediaReadQuery(c,photo,access));assert.equal(row.object_key,(mediaMode==='test'?'sa-v3-test/':'sa-v3-prod/')+org+'/'+photo+'/full');assert.equal(get(db,mediaReadQuery({...c,mediaMode:mediaMode==='test'?'production':'test'},photo,access)),undefined);assert.equal(get(db,mediaReadQuery(c,uid(13),access)),undefined);assert.equal(get(db,mediaTrashQuery(a,photo,'trash',true,access)).id,photo);assert.equal(get(db,mediaReadQuery(c,photo,access)),undefined);assert.equal(get(db,mediaTrashQuery(a,photo,'restore',true,access)).trashed_at,null);assert.equal(get(db,mediaReadQuery(c,photo,access)).id,photo);assert.equal(db.prepare('SELECT count(*) n FROM sa_photo_metadata').get().n,2);});
});
test('runtime schema gate fails before 0008 and passes only after migration',async()=>{const db=fixture(false,false),adapter={prepare:sql=>({first:async()=>db.prepare(sql).get()})};try{assert.equal(await mediaSchemaReady(adapter),false);migrate(db,8);assert.equal(await mediaSchemaReady(adapter),true);}finally{db.close();}});

test('gallery SQL exposes only committed scoped photos, quota and no keys',()=>withDb(db=>{
 const all=(c)=>db.prepare(mediaListQuery(c,access).sql).all(...mediaListQuery(c,access).args);
 const quota=c=>get(db,mediaCaptureQuery(c,access));
 assert.equal(quota(ctx).usedSlots,1);assert.deepEqual(all(ctx),[]);
 reserve(db);assert.equal(quota(ctx).usedSlots,2);assert.deepEqual(all(ctx),[]);
 assert.equal(commit(db).conflict,false);const row=all(ctx)[0];
 assert.equal(row.id,photo);assert.equal(row.jobId,job);assert.equal(row.addressId,address);assert.equal(row.trashedAt,null);assert.equal(row.tag,'po');
 assert.ok(!Object.keys(row).some(k=>/key|sha|proof|user|org/i.test(k)));assert.equal(quota(ctx).usedSlots,2);
 assert.deepEqual(all({...ctx,mediaMode:'production'}),[]);assert.deepEqual(all({...ctx,org:otherOrg}),[]);assert.deepEqual(all({...ctx,addressId:otherAddress}),[]);
 assert.equal(get(db,mediaTrashQuery(adminCtx,photo,'trash',true,access)).id,photo);assert.deepEqual(all(ctx),[]);assert.ok(all(adminCtx)[0].trashedAt);assert.equal(quota(ctx).usedSlots,2);
 assert.equal(get(db,mediaTrashQuery(adminCtx,photo,'restore',true,access)).trashed_at,null);assert.equal(all(ctx).length,1);
 db.exec("UPDATE sa_user_permissions SET access='view' WHERE module='photos'");assert.equal(all(ctx).length,1);assert.equal(quota(ctx),undefined);
 db.exec("UPDATE sa_user_permissions SET access='none' WHERE module='photos'");assert.deepEqual(all(ctx),[]);assert.equal(quota(ctx),undefined);
}));
test('gallery SQL permits company photos but denies revoked sessions and preserves assignment capture gate',()=>withDb(db=>{
 reserve(db);assert.equal(commit(db).conflict,false);
 const all=c=>db.prepare(mediaListQuery(c,access).sql).all(...mediaListQuery(c,access).args);
 assert.equal(all(ctx).length,1);
 // The worker can view both committed photos of the company; capture remains assignment-gated.
 const p={...plan,id:uid(50),requestId:uid(51),sha256:'f'.repeat(64),thumbSha256:'e'.repeat(64)};
 reserve(db,p,adminCtx);assert.equal(commit(db,p,adminCtx).conflict,false);
 assert.equal(all(adminCtx).length,2);assert.deepEqual(new Set(all(ctx).map(x=>x.id)),new Set([photo,p.id]));
 db.exec("DELETE FROM sa_job_account_assignments");assert.equal(all(ctx).length,2);assert.equal(get(db,mediaCaptureQuery(ctx,access)),undefined);
 db.exec("UPDATE sa_sessions SET revoked_at='now'");assert.deepEqual(all(ctx),[]);assert.deepEqual(all(adminCtx),[]);assert.equal(get(db,mediaCaptureQuery(adminCtx,access)),undefined);
}));

// Synthetic in-memory fixture simulates photos committed by the later 50-slot release.
// This does not enlarge the real reservation SQL. Every fixture is still subject to the actual schema, commit, authorization and read guards.
test('rollback reads 50 later-release photos without extending the current 15-slot write quota',()=>withDb(db=>{
 db.prepare('DELETE FROM sa_photo_metadata WHERE id=?').run(uid(13)); // synthetic legacy fixture only
 const ids=[];
 for(let i=0;i<50;i++){
  const p={...plan,id:uid(1000+i),requestId:uid(2000+i),sha256:i.toString(16).padStart(64,'0'),thumbSha256:(i+100).toString(16).padStart(64,'0')};
  const q=reserveQuery(ctx,p,access);assert.match(q.sql,/<15 ON CONFLICT/);
  assert.equal(Number(run(db,{...q,sql:q.sql.replace('<15 ON CONFLICT','<50 ON CONFLICT')}).changes),1);
  assert.equal(commit(db,p).conflict,false);ids.push(p.id);
 }
 const all=c=>{const q=mediaListQuery(c,access);return db.prepare(q.sql).all(...q.args)};
 assert.equal(all(ctx).length,50);assert.deepEqual(new Set(all(ctx).map(p=>p.id)),new Set(ids));
 assert.equal(all(adminCtx).length,50);assert.equal(get(db,mediaCaptureQuery(ctx,access)).usedSlots,50);
 assert.equal(Number(reserve(db,{...plan,id:uid(3000),requestId:uid(3001),sha256:'f'.repeat(64)}).changes),0);
 assert.equal(get(db,mediaTrashQuery(adminCtx,ids[0],'trash',true,access)).id,ids[0]);assert.equal(all(ctx).length,49);assert.equal(all(adminCtx).length,50);
 assert.equal(get(db,mediaTrashQuery(adminCtx,ids[0],'restore',true,access)).trashed_at,null);assert.equal(all(ctx).length,50);
 assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[]);
}));
