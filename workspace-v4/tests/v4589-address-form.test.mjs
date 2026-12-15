import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {normalizeEntranceDetails,preserveEntranceInfo,entranceDraftForSave} from "../src/lib/address-extensions.mjs";
import {selectedEntranceInfo} from "../src/lib/job-entrances.mjs";
import {addressCardAccess} from "../src/lib/address-card-access.mjs";
import {applicationProjection} from "../server/application-projection.mjs";
import {addressPayload} from "../src/lib/core-form-payload.mjs";
import {prepareAddress} from "../server/address-job-contract.mjs";
const rows=[{number:1,code:"FIRST",notes:"Pastaba 1",instructions:"Valyti pirmą"},{number:2,code:"SECOND",notes:"Pastaba 2",instructions:"Valyti antrą",floorCount:3,waterLocation:"Rūsys",toolLocation:"Sandėlis"}];
const addr={id:"object",street:"Testo g. 1",city:"Kaunas",type:"abu",status:"aktyvus",entrances:2,entranceDetails:rows,instructions:"Bendros",notes:"Bendros pastabos",accessCode:"LEGACY",territoryInstructions:"Kiemas",territoryAreaM2:55};
test("optional individual instructions validate, remain distinct, and old clients preserve them",()=>{
 assert.deepEqual(normalizeEntranceDetails(rows),rows);
 assert.equal(preserveEntranceInfo(rows,[{number:2,code:"NEW"}])[0].instructions,"Valyti antrą");
 assert.equal(preserveEntranceInfo(rows,[{number:2,code:"NEW",instructions:""}])[0].instructions,"");
 assert.throws(()=>normalizeEntranceDetails([{number:1,code:"",instructions:"x".repeat(8001)}]));
 assert.throws(()=>normalizeEntranceDetails([{number:1,code:"",instructions:1}]));
 assert.deepEqual(entranceDraftForSave("teritorija",[],addr,true).entranceDetails,rows);
 assert.deepEqual(addressPayload(addr).entranceDetails,rows);
});
test("server create and update preserve individual and general instructions",()=>{
 const id="10000000-0000-4000-8000-000000000001",now="2026-12-15T12:00:00.000Z",today="2026-12-15";
 const original=prepareAddress({action:"create",data:addressPayload(addr)},[],id,now,today).record;
 const data=addressPayload(original);data.entranceDetails=[{number:1,code:"FIRST"},{number:2,code:"SECOND",instructions:"Pakeista"}];
 const updated=prepareAddress({action:"update",id,expectedUpdatedAt:original.updatedAt,data},[original],id,now,today).record;
 assert.equal(updated.entranceDetails[0].instructions,"Valyti pirmą");assert.equal(updated.entranceDetails[1].instructions,"Pakeista");assert.equal(updated.entranceDetails[1].notes,"Pastaba 2");assert.equal(updated.instructions,"Bendros");assert.equal(updated.territoryInstructions,"Kiemas");
});
test("only selected staircase in assigned job projection; address-view codes stay hidden",()=>{
 assert.equal(selectedEntranceInfo(addr,[2])[0].instructions,"Valyti antrą");
 assert.equal(selectedEntranceInfo(addr,[9])[0].instructions,undefined);
 const p={role:"worker",permissions:{addresses:"view",jobs:"edit"}};
 const projected=applicationProjection("addresses",addr,p,"addresses");
 assert.equal(projected.entranceDetails[1].instructions,"Valyti antrą");assert.equal(projected.entranceDetails[1].code,"");assert.equal(addressCardAccess(projected,false).stairs[1].instructions,"Valyti antrą");
 const job=applicationProjection("jobs",{id:"job",type:"laiptine",entranceNumbers:[2]},p,"jobs",{own_completion_scope:1,available_address:1,assigned_address_json:JSON.stringify(addr)});
 assert.equal(job.assignedEntrances.length,1);assert.equal(job.assignedEntrances[0].number,2);assert.equal(job.assignedEntrances[0].instructions,"Valyti antrą");
 const denied=applicationProjection("jobs",{id:"job",type:"laiptine",entranceNumbers:[2]},p,"jobs",{own_completion_scope:0,available_address:1,assigned_address_json:JSON.stringify(addr)});
 assert.equal(denied.assignedEntrances,undefined);
});
test("responsive form retains service fields and independent staircase editing",()=>{
 const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
 const s=read("src/components/app/forms.tsx").split("export function JobFormDialog")[0];
 for(const k of ["address-service-groups","md:grid-cols-2","setSelectedEntrance","Laiptinės instrukcijos","Laiptinės pastabos","Laiptinės vandens vieta","Laiptinės įrankių vieta","Teritorijos instrukcijos","Bendra objekto informacija","Bendros valymo instrukcijos","Aptarnavimo pradžia","Valymo kartai per savaitę","Prioritetinis objektas","ObjectPlanGallery","AddressLocationPicker","Teritorijos plotas (m²)","Administratorius"])assert.ok(s.includes(k),k);
 assert.ok(s.indexOf("Laiptinės instrukcijos")<s.indexOf("Bendra objekto informacija"));
 for(const p of ["src/components/app/JobDetailDialog.tsx","src/components/app/AddressQuickView.tsx","src/components/app/AddressCard.tsx","src/routes/address-detail-candidate.tsx"])assert.ok(read(p).includes("instructions"),p);
});
