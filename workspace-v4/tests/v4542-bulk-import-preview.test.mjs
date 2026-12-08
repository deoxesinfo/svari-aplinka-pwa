import test from "node:test";import assert from "node:assert/strict";import {reviewSourceManifest,importAddressKey} from "../src/lib/bulk-import-preview.mjs";
const person={id:"p",name:"Test Person",role:"darbuotojas",status:"aktyvus",updatedAt:"2026-12-08T00:00:00Z",employeeCode:""};
const object={street:"Testo g. 1A",proposedCity:"Kaunas",tier:"primary",type:"abu",entranceDetails:[{number:2,code:"001",floorCount:5}],territoryAreaM2:null};
const assignment={street:object.street,proposedCity:object.proposedCity,personId:"p",expectedName:person.name,service:"laiptine",state:"draft",startDate:null,weeklySourceDays:[1]};
const manifest={format:"sa-v4542-source-review-v1",stage:"READ_ONLY_DRAFT_NOT_EXECUTABLE",client:"svari-aplinka",personPatches:[{personId:"p",expectedName:person.name,expectedUpdatedAt:person.updatedAt,employeeCode:"005",phone:"+37060000000"}],objects:[object],assignmentDrafts:[assignment],reviews:[]};
const snapshot={people:[person],addresses:[],schedules:[]};
test("read-only manifest keeps codes and does not create executable commands",()=>{const r=reviewSourceManifest(manifest,snapshot);assert.equal(r.executable,false);assert.equal(r.readOnly,true);assert.equal(r.errors.length,0);assert.equal(r.counts.people,1);assert.equal(r.counts.entrances,1);assert.equal(r.counts.assignments,1);assert.equal(r.counts.reviewAssignments,1);assert.doesNotMatch(JSON.stringify(r),/001|005|60000000/);});
test("duplicate object, stale employee and wrong environment are rejected or flagged",()=>{assert.equal(importAddressKey("Testo g 1 A","Kaunas"),importAddressKey("Testo g. 1A","Kaunas"));assert.notEqual(importAddressKey("Testo g. 1A","Kaunas"),importAddressKey("Testo g. 1A","Garliava"));assert.ok(reviewSourceManifest({...manifest,objects:[object,object]},snapshot).errors.length>0);assert.ok(reviewSourceManifest(manifest,{...snapshot,people:[{...person,updatedAt:"new"}]}).errors.length>0);assert.throws(()=>reviewSourceManifest({...manifest,client:"other"},snapshot));});
test("archived targets are never automatically restored",()=>{const r=reviewSourceManifest(manifest,{...snapshot,addresses:[{street:object.street,city:object.proposedCity,archivedAt:"y"}]});assert.equal(r.counts.archived,1);assert.equal(r.executable,false);assert.ok(r.warnings.some(w=>w.code==="EXISTING_ARCHIVED_DO_NOT_RESTORE"));});

import {importRejectedBeforeWrite,importCountsConfirmed} from "../src/lib/bulk-import-preview.mjs";
test("unconfirmed or proxy import errors cannot be presented as no write",()=>{
 for(const [status,body] of [[502,{}],[500,{ok:false}],[503,{ok:false,code:"IMPORT_WRITE_UNCONFIRMED"}],[200,{ok:false,code:"IMPORT_CONFLICT"}],[409,{ok:true,code:"IMPORT_CONFLICT"}]])assert.equal(importRejectedBeforeWrite(status,body),false);
 assert.equal(importRejectedBeforeWrite(409,{ok:false,code:"IMPORT_CONFLICT"}),true);
 assert.equal(importRejectedBeforeWrite(503,{ok:false,code:"IMPORT_BACKUP_UNVERIFIED"}),true);
});
test("success requires exact approved counts and valid assignment count",()=>{
 const plan={people:1,addresses:2,schedules:3};assert.equal(importCountsConfirmed(plan,{...plan,assignments:2}),true);assert.equal(importCountsConfirmed(plan,{...plan,addresses:1,assignments:2}),false);assert.equal(importCountsConfirmed(plan,{...plan,assignments:4}),false);assert.equal(importCountsConfirmed(plan,null),false);
});
