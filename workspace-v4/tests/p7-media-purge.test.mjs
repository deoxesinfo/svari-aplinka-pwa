import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {purgeLockQuery,purgeFinalizeQueries,purgeVerifiedPair,PURGE_PENDING} from "../server/media-purge.mjs";
import {leaseQueries} from "../server/media-write-lease.mjs";
import {mediaObjectKeys} from "../server/media-environment.mjs";
import {confirmPurge} from "../src/lib/media-client-contract.mjs";
const uid=n=>"10000000-0000-4000-8000-"+String(n).padStart(12,"0"),org=uid(1),userId=uid(2),id=uid(3),jobId=uid(4),addressId=uid(5),sessionHash="a".repeat(64),scope={org,userId,role:"admin",sessionHash,mediaMode:"test"},keys=mediaObjectKeys("test",org,id),auth="SELECT userId,organizationId,role FROM sessions WHERE session_hash=?";
function fixture(){
 const db=new DatabaseSync(":memory:");db.exec("CREATE TABLE sessions(session_hash,userId,organizationId,role); CREATE TABLE sa_photo_metadata(id,organization_id,object_key,thumbnail_key,trashed_at,purged_at,uploaded_by,job_id,address_id); CREATE TABLE sa_v4_media_uploads(id,organization_id,user_id,job_id,address_id,state); CREATE TABLE sa_v4_media_write_leases(organization_id,photo_id,lease_id,PRIMARY KEY(organization_id,photo_id));");
 db.prepare("INSERT INTO sessions VALUES(?,?,?,?)").run(sessionHash,userId,org,"admin");
 db.prepare("INSERT INTO sa_photo_metadata VALUES(?,?,?,?,?,?,?,?,?)").run(id,org,keys.full,keys.thumb,"2026-12-02",null,userId,jobId,addressId);
 db.prepare("INSERT INTO sa_v4_media_uploads VALUES(?,?,?,?,?,?)").run(id,org,userId,jobId,addressId,"committed");
 return {db,get:q=>db.prepare(q.sql).get(...q.args),run:q=>db.prepare(q.sql).run(...q.args)};
}
test("purge locks only trashed rows within exact admin tenant and environment",()=>{const f=fixture();try{
 assert.throws(()=>purgeLockQuery({...scope,role:"manager"},id,auth));
 assert.equal(f.get(purgeLockQuery({...scope,org:uid(8)},id,auth)),undefined);
 assert.equal(f.get(purgeLockQuery({...scope,mediaMode:"production"},id,auth)),undefined);
 f.db.exec("UPDATE sa_photo_metadata SET trashed_at=NULL");assert.equal(f.get(purgeLockQuery(scope,id,auth)),undefined);
 f.db.exec("UPDATE sa_photo_metadata SET trashed_at='2026-12-02'");
 assert.equal(f.get(purgeLockQuery(scope,id,auth)).id,id);
 assert.equal(f.db.prepare("SELECT purged_at FROM sa_photo_metadata").get().purged_at,PURGE_PENDING);
 assert.equal(f.get(purgeLockQuery(scope,id,auth)).id,id);
 }finally{f.db.close();}});
test("active write lease prevents purge and pending purge prevents writer acquisition",()=>{const f=fixture();try{
 f.db.exec("UPDATE sa_photo_metadata SET trashed_at=NULL");
 const q=leaseQueries(scope,id,uid(6),auth);assert.equal(f.run(q.acquire).changes,1);
 f.db.exec("UPDATE sa_photo_metadata SET trashed_at='2026-12-02'");assert.equal(f.get(purgeLockQuery(scope,id,auth)),undefined);
 assert.equal(f.run(q.release).changes,1);assert.equal(f.get(purgeLockQuery(scope,id,auth)).id,id);assert.equal(f.run(q.acquire).changes,0);
 }finally{f.db.close();}});
test("exact locked rows and receipts are physically deleted, active or other rows are untouched",()=>{const f=fixture();try{
 const statements=purgeFinalizeQueries(scope,id,auth);assert.equal(f.run(statements[0]).changes,0);
 assert.equal(f.get(purgeLockQuery(scope,id,auth)).id,id);
 assert.equal(f.run(statements[0]).changes,1);assert.equal(f.run(statements[1]).changes,1);
 const end=f.get(statements[2]);assert.equal(end.metadata,0);assert.equal(end.receipt,0);
 }finally{f.db.close();}});
test("R2 failure never finalizes D1; retry confirms both files absent before finalization",async()=>{const files=new Set([keys.full,keys.thumb]);let calls=0,fail=true;
 const bucket={delete:async key=>{if(key===keys.thumb&&fail)throw Error("synthetic");files.delete(key);},head:async key=>files.has(key)?{}:null};
 const lock=async()=>({object_key:keys.full,thumbnail_key:keys.thumb}),finalize=async()=>{calls++;return [{success:true,meta:{changes:1}},{success:true,meta:{changes:1}},{success:true,results:[{metadata:0,receipt:0}]}]};
 await assert.rejects(purgeVerifiedPair({bucket,keys,lock,finalize}));assert.equal(calls,0);assert.equal(files.has(keys.thumb),true);
 fail=false;assert.equal(await purgeVerifiedPair({bucket,keys,lock,finalize}),true);assert.equal(calls,1);assert.equal(files.size,0);
 });
test("client never accepts metadata-only acknowledgement as permanent deletion",()=>{assert.throws(()=>confirmPurge({ok:true,id,physicalDeletion:false},id));assert.equal(confirmPurge({ok:true,id,physicalDeletion:true},id),true);});
