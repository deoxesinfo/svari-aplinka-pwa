import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {captureZones,validCaptureLocation,photoSelection,locationMetadata,verifiedLocationMetadata} from "../src/lib/photo-location-tags.mjs";
import {JOB_PHOTO_READ_LIMIT,JOB_PHOTO_WRITE_LIMIT,JOB_PHOTO_SESSION_LIMIT} from "../src/lib/photo-limits.mjs";
import {taskInstructions,isAdminTask} from "../src/lib/task-instructions.mjs";
const address={type:"abu",entrances:4},job={type:"abu",entranceNumbers:[2,3]};
test("photo selection is per assigned entrance and preserves previous tag",()=>{
 const z=captureZones(address,job);assert.deepEqual(z,{areas:["laiptine","teritorija"],entrances:[2,3]});assert.deepEqual(photoSelection(z,{tag:"pries",area:"laiptine",entranceNumber:3}),{tag:"pries",area:"laiptine",entranceNumber:3});assert.deepEqual(photoSelection(z,{tag:"po",area:"teritorija",entranceNumber:3}),{tag:"po",area:"teritorija"});assert.equal(validCaptureLocation(address,job,"laiptine",1),false);assert.equal(validCaptureLocation(address,job,"teritorija",3),false);assert.equal(validCaptureLocation(address,job,undefined,undefined),false);
 assert.deepEqual(captureZones(address,{type:"patikrinimas"}).entrances,[1,2,3,4]);assert.equal(JOB_PHOTO_SESSION_LIMIT,30);assert.equal(JOB_PHOTO_WRITE_LIMIT,50);assert.equal(JOB_PHOTO_READ_LIMIT,50);
});
test("immutable photo tags are displayed only when both objects agree",()=>{
 const metadata={customMetadata:locationMetadata("laiptine",3)};assert.deepEqual(verifiedLocationMetadata(metadata,metadata),{area:"laiptine",entranceNumber:3});assert.deepEqual(verifiedLocationMetadata({},{}),{});assert.deepEqual(verifiedLocationMetadata(metadata,{customMetadata:locationMetadata("teritorija")}),{});assert.throws(()=>locationMetadata("teritorija",1));
});
test("task instructions reuse text without adding a field or altering old jobs",()=>{
 const instructions=taskInstructions({admin:true,checks:["Laiptinės","Inventorius"],instructions:"Patikrinti po valymo",addressInstructions:"Adreso instrukcija"});assert.match(instructions,/Atsakingas: Administratorius/);assert.ok(instructions.includes("Laiptinės, Inventorius"));assert.equal(isAdminTask({type:"patikrinimas",instructions}),true);assert.equal(isAdminTask({type:"laiptine",instructions}),false);assert.equal(isAdminTask({type:"patikrinimas",managerId:"manager",instructions}),false);
});

test("jobs person filter reads the same core snapshot and does not reference an unbound people variable",()=>{const src=readFileSync(new URL("../src/routes/jobs-candidate.tsx",import.meta.url),"utf8");assert.match(src,/const \{data:\{jobs,addresses,people\},busy,mutate,ready,recordHidden\}=useCoreShell\(\)/);assert.ok(src.includes("people.filter("));assert.ok(src.includes("people.find("));assert.match(src,/const visibleList=list\.filter\(j=>!recordHidden\("jobs",j\.id\)\)/);});
