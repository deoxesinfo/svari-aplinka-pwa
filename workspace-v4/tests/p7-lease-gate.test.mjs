import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import {mediaPurgeReady,irreversiblePurgeEnabled,withMediaWriteLease} from "../server/media-write-lease.mjs";
const sql=readFileSync(new URL("../../db/migrations/0009_sa_v4_media_write_leases.sql",import.meta.url),"utf8");
const env={SA_V4_MEDIA_PURGE_ENABLED:"true"},bucket={delete:async()=>{},head:async()=>null};
test("0009 marker, table and exact trigger are required; errors fail closed",async()=>{
 const db=new DatabaseSync(":memory:");try{
  const b={prepare:s=>({first:async()=>db.prepare(s).get()})};
  db.exec("PRAGMA foreign_keys=ON; CREATE TABLE sa_schema_versions(version TEXT PRIMARY KEY); CREATE TABLE sa_v4_media_uploads(id TEXT PRIMARY KEY,organization_id TEXT); INSERT INTO sa_schema_versions VALUES('0008')");
  assert.equal(await mediaPurgeReady(b),false);assert.equal(await irreversiblePurgeEnabled(b,env,bucket),false);
  db.exec(sql);assert.equal(await mediaPurgeReady(b),true);assert.equal(await irreversiblePurgeEnabled(b,env,bucket),true);
  assert.equal(await irreversiblePurgeEnabled(b,{},bucket),false);
  assert.equal(await irreversiblePurgeEnabled(b,env,{head:bucket.head}),false);
  db.exec("DROP TRIGGER sa_v4_media_lease_scope");assert.equal(await mediaPurgeReady(b),false);
  assert.equal(await mediaPurgeReady({prepare(){throw Error("unavailable")}}),false);
 }finally{db.close();}
});
test("P7 upload never bypasses the lease even when purge is off",()=>{
 const s=readFileSync(new URL("../server/upload-media.ts",import.meta.url),"utf8");
 assert.ok(s.includes("if(!await mediaSchemaReady(media.db)||!await mediaPurgeReady(media.db))"));
 assert.ok(s.includes("const result=await withMediaWriteLease({"));
 assert.doesNotMatch(s,/\?await withMediaWriteLease|\):await perform\(/);
});
test("lease conflict cannot perform a storage write; success releases the same lock",async()=>{
 const id=n=>"10000000-0000-4000-8000-"+String(n).padStart(12,"0");
 const scope={org:id(1),userId:id(2),sessionHash:"a".repeat(64),role:"admin"};
 let changes=0,calls=[],writes=0;
 const db={prepare:sql=>({bind(...args){return {run:async()=>{calls.push({sql,args});return {success:true,meta:{changes}}}}}})};
 const run=()=>withMediaWriteLease({db,scope,photoId:id(3),leaseId:id(4),accessSQL:"SELECT ? AS token",perform:async()=>{writes++;return "done"}});
 await assert.rejects(run,/MEDIA_WRITE_BUSY/);assert.equal(writes,0);assert.equal(calls.length,1);
 changes=1;assert.equal(await run(),"done");assert.equal(writes,1);assert.equal(calls.length,3);assert.deepEqual(calls[2].args,[scope.org,id(3),id(4)]);
});
