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

import {importExecutionBucket} from "../server/bulk-import-approval.mjs";
test("isolated TEST uses existing R2 without an extra activation flag; LIVE remains explicit and dedicated",()=>{
 const t={put(){},get(){}},p={put(){},get(){}},b={put(){},get(){}};
 assert.equal(importExecutionBucket("preview",{SA_TEST_R2:t}),t);
 for(const env of [{SA_TEST_R2:t,SA_PHOTOS:p},{SA_TEST_R2:t,SA_IMPORT_BACKUPS:b},{SA_TEST_R2:t,SA_IMPORT_EXECUTE_ENABLED:"false"},{SA_TEST_R2:{}}])assert.equal(importExecutionBucket("preview",env),null);
 for(const env of [{SA_PHOTOS:p},{SA_PHOTOS:p,SA_IMPORT_BACKUPS:b},{SA_PHOTOS:p,SA_IMPORT_BACKUPS:p,SA_IMPORT_EXECUTE_ENABLED:"true"},{SA_PHOTOS:p,SA_IMPORT_BACKUPS:b,SA_TEST_R2:t,SA_IMPORT_EXECUTE_ENABLED:"true"}])assert.equal(importExecutionBucket("production",env),null);
 assert.equal(importExecutionBucket("production",{SA_PHOTOS:p,SA_IMPORT_BACKUPS:b,SA_IMPORT_EXECUTE_ENABLED:"true"}),b);
 assert.equal(importExecutionBucket("other",{SA_TEST_R2:t}),null);
});
