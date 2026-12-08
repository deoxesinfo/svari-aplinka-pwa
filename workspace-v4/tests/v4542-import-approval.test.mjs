import test from "node:test";import assert from "node:assert/strict";
import {importIds,importHash,verifyImportBackup,validateImportApproval,prepareImportApproval} from "../server/bulk-import-approval.mjs";
const nonce="e454ce78-d8d6-4d33-8967-2f789163ec52",org="ad99ca27-8480-4ee2-83ea-0e22e3261f71",now="2026-12-08T12:00:00.000Z";
test("stable distinct UUIDs, repeated assignment key uses same ID",()=>{
 const a=importIds(nonce),b=importIds(nonce);
 assert.equal(a("address","x"),b("address","x"));assert.notEqual(a("address","x"),a("schedule","x"));assert.equal(a("schedule","x"),b("schedule","x"));
});
test("backup must be new and independently read back byte-for-byte",async()=>{
 const approval={digest:"a".repeat(64),snapshotDigest:"b".repeat(64),plan:{people:[]}},evidence={raw:{people:[]}};
 const args={org,mode:"preview",nonce,approval,evidence,issuedAt:now};let saved="";
 const bucket={put:async(k,d)=>{saved=d;return {}},get:async()=>({text:async()=>saved})};
 const v=await verifyImportBackup(bucket,args);assert.equal(v.hash,await importHash(saved));
 await assert.rejects(verifyImportBackup({...bucket,put:async()=>null},args),/IMPORT_BACKUP_EXISTS/);
 await assert.rejects(verifyImportBackup({...bucket,get:async()=>({text:async()=>"bad"})},args),/IMPORT_BACKUP_UNVERIFIED/);
 assert.throws(()=>validateImportApproval({confirmation:"bad",digest:approval.digest},approval));
 assert.doesNotThrow(()=>validateImportApproval({confirmation:"PATVIRTINU IMPORTĄ",digest:approval.digest},approval));
});
test("approval is bound to the exact snapshot and expires",async()=>{
 const manifest={format:"sa-v4542-source-review-v1",stage:"READ_ONLY_DRAFT_NOT_EXECUTABLE",client:"svari-aplinka",personPatches:[],objects:[],assignmentDrafts:[],reviews:[]};
 const state={people:[],addresses:[],schedules:[]},args={manifest,options:{includeAdditional:false,startDate:"2026-12-08"},evidence:{state,raw:state},org,actor:"u",mode:"preview",issuedAt:now,nonce,today:"2026-12-08",now};
 const a=await prepareImportApproval(args);assert.equal(a.digest,(await prepareImportApproval(args)).digest);
 assert.notEqual(a.digest,(await prepareImportApproval({...args,actor:"other"})).digest);
 assert.notEqual(a.digest,(await prepareImportApproval({...args,evidence:{state,raw:{...state,people:[{id:"changed"}]}}})).digest);
 await assert.rejects(prepareImportApproval({...args,now:"2026-12-08T12:16:00.000Z"}),/IMPORT_APPROVAL_EXPIRED/);
});
