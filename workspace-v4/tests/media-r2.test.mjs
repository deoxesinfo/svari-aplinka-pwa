import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {persistImmutable,matchReservation,storeReservedPair} from '../server/media-r2.mjs';
const sha=async b=>createHash("sha256").update(b).digest("hex");
const org="10000000-0000-4000-8000-000000000001",id="10000000-0000-4000-8000-000000000002";
const keysFor=(o,i,mode)=>({full:(mode==="production"?"sa-v3-prod/":"sa-v3-test/")+o+"/"+i+"/full",thumb:(mode==="production"?"sa-v3-prod/":"sa-v3-test/")+o+"/"+i+"/thumb"});
const keys=keysFor(org,id,"test"),full=new Uint8Array([1,2,3]),thumb=new Uint8Array([4,5]),mime="image/webp";
function fixture(){
 const objects=new Map(),calls={put:0,commit:0};
 const bucket={get:async k=>objects.get(k)??null,put:async(k,b,o)=>{calls.put++;assert.equal(o.onlyIf.get("if-none-match"),"*");if(objects.has(k))return null;const copy=b.slice();const row={size:copy.length,httpMetadata:o.httpMetadata,customMetadata:o.customMetadata,arrayBuffer:async()=>copy.buffer};objects.set(k,row);return row;}};
 return {bucket,objects,calls};
}
async function pair(f){
 const ctx={mediaMode:"test",org,userId:"u",jobId:"j",addressId:"a"},plan={requestId:"req",sha256:await sha(full),thumbSha256:await sha(thumb),mimeType:mime,thumbMimeType:mime,byteSize:full.length,thumbByteSize:thumb.length,width:10,height:10,thumbWidth:10,thumbHeight:10,tag:"po",addressRevision:"ar",jobRevision:"jr"};
 const row={id,organization_id:org,user_id:"u",job_id:"j",address_id:"a",request_id:"req",sha256:plan.sha256,thumb_sha256:plan.thumbSha256,mime_type:mime,thumb_mime_type:mime,byte_size:full.length,thumb_byte_size:thumb.length,width:10,height:10,thumb_width:10,thumb_height:10,tag:"po",address_revision:"ar",job_revision:"jr",state:"pending"};
 const repository={load:async()=>({...row}),commit:async()=>{f.calls.commit++;row.state="committed";}};
 return {bucket:f.bucket,ctx,plan,full,thumb,repository,sha,keysFor,row};
}
test("create only and readback verifies hash",async()=>{const f=fixture();await persistImmutable(f.bucket,keys.full,full,mime,await sha(full),sha,"test");assert.equal(f.calls.put,1);assert.equal(f.objects.size,1);});
test("retry same bytes never overwrites",async()=>{const f=fixture();for(let i=0;i<2;i++)await persistImmutable(f.bucket,keys.full,full,mime,await sha(full),sha,"test");assert.equal(f.calls.put,1);});
test("different content at same key never overwritten",async()=>{const f=fixture();await persistImmutable(f.bucket,keys.full,full,mime,await sha(full),sha,"test");const digest=await sha(thumb);await assert.rejects(()=>persistImmutable(f.bucket,keys.full,thumb,mime,digest,sha,"test"));assert.equal(f.calls.put,1);});
test("invalid digest never writes",async()=>{const f=fixture();await assert.rejects(()=>persistImmutable(f.bucket,keys.full,full,mime,"0".repeat(64),sha,"test"));assert.equal(f.calls.put,0);});
test("full and thumb verified before commit",async()=>{const f=fixture(),p=await pair(f);const result=await storeReservedPair(p);assert.equal(result.state,"committed");assert.equal(f.objects.size,2);assert.equal(f.calls.commit,1);});
test("committed retry confirms objects without writes",async()=>{const f=fixture(),p=await pair(f);await storeReservedPair(p);await storeReservedPair(p);assert.equal(f.calls.put,2);assert.equal(f.calls.commit,1);});
test("partial storage failure never commits",async()=>{const f=fixture(),p=await pair(f),put=f.bucket.put;f.bucket.put=async(k,...a)=>{if(k===keys.thumb)throw Error("synthetic R2 failure");return put(k,...a);};await assert.rejects(()=>storeReservedPair(p));assert.equal(f.calls.commit,0);assert.equal(f.objects.size,1);});
test("uncertain commit retains both private files",async()=>{const f=fixture(),p=await pair(f);p.repository.commit=async()=>{throw Error("synthetic commit failure")};await assert.rejects(()=>storeReservedPair(p));assert.equal(f.objects.size,2);});
test("reassignment invalidates reservation before thumbnail",async()=>{const f=fixture(),p=await pair(f);let n=0;p.repository.load=async()=>++n===1?{...p.row}:null;await assert.rejects(()=>storeReservedPair(p));assert.equal(f.calls.put,1);assert.equal(f.calls.commit,0);});
test("committed missing object does not get recreated",async()=>{const f=fixture(),p=await pair(f);await storeReservedPair(p);f.objects.delete(keys.thumb);await assert.rejects(()=>storeReservedPair(p));assert.equal(f.calls.put,2);});
test("mismatched retry payload fails before write",async()=>{const f=fixture(),p=await pair(f);p.plan.tag="pries";await assert.rejects(()=>storeReservedPair(p));assert.equal(f.calls.put,0);});
test("Production pair writes exclusively to Production keys",async()=>{const f=fixture(),p=await pair(f);p.ctx.mediaMode="production";await storeReservedPair(p);assert.deepEqual([...f.objects.keys()].sort(),Object.values(keysFor(org,id,"production")).sort());assert.equal(f.calls.commit,1);});
test("wrong environment keys are denied before any R2 access",async()=>{const f=fixture(),p=await pair(f);p.ctx.mediaMode="production";p.keysFor=()=>keys;let reads=0;f.bucket.get=async()=>{reads++;return null;};await assert.rejects(()=>storeReservedPair(p),/MEDIA_OBJECT_INVALID/);assert.equal(reads,0);assert.equal(f.calls.put,0);assert.equal(f.calls.commit,0);});

test("location labels survive immutable retry and changing labels never overwrites an existing object",async()=>{const f=fixture(),p=await pair(f);p.plan.area="laiptine";p.plan.entranceNumber=3;await storeReservedPair(p);assert.deepEqual(f.objects.get(keys.full).customMetadata,{saWorkArea:"laiptine",saEntranceNumber:"3"});assert.deepEqual(f.objects.get(keys.thumb).customMetadata,f.objects.get(keys.full).customMetadata);await storeReservedPair(p);p.plan.entranceNumber=2;await assert.rejects(()=>storeReservedPair(p),/MEDIA_R2_UNCONFIRMED/);assert.equal(f.calls.put,2);assert.equal(f.calls.commit,1);});
