import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {normalizeEntranceDetails,normalizePlanPhotoIds,nextEntranceNumber} from "../src/lib/address-extensions.mjs";
import {prepareAddress} from "../server/address-job-contract.mjs";
import {rowOf} from "../server/core-contract.mjs";
import {projectScoped} from "../server/scoped-core-contract.mjs";
import {addressPayload} from "../src/lib/core-form-payload.mjs";
import {galleryOptions,galleryPagePath,readGalleryOptions} from "../src/lib/gallery-page-contract.mjs";
import {galleryPageQueries} from "../server/media-read-sql.mjs";
const id=n=>"10000000-0000-4000-8000-"+String(n).padStart(12,"0"),now="2026-12-06T14:00:00.000Z",today="2026-12-06";
const base={street:"Testo g. 1",city:"Kaunas",type:"abu",status:"aktyvus",entrances:2,accessCode:"Bendras"};
const create=data=>prepareAddress({action:"create",data},[],id(1),now,today).record;
const update=(previous,data)=>prepareAddress({action:"update",id:previous.id,expectedUpdatedAt:previous.updatedAt,data},[previous],id(9),now,today).record;
const rows=[{number:2,code:"001#"}, {number:15,code:""}];
const read=p=>readFileSync(new URL(p,import.meta.url),"utf8");
test("entrances accept nonconsecutive rows and optional codes for all three cleaning types",()=>{
 for(const type of ["laiptine","teritorija","abu"]){
  const a=create({...base,type,entranceDetails:rows});
  assert.equal(a.entrances,2);assert.deepEqual(a.entranceDetails,rows);assert.equal(a.accessCode,"Bendras");
  assert.deepEqual(update(a,{...base,type,entranceDetails:[]}).entranceDetails,[]);
 }
 assert.equal(normalizeEntranceDetails(Array.from({length:15},(_,i)=>({number:i+1,code:""}))).length,15);
 assert.equal(nextEntranceNumber([{number:1,code:""},{number:3,code:""}]),2);
});
test("reject duplicate, invalid and oversized entrance rows",()=>{
 for(const input of [[rows[0],rows[0]],[{number:0,code:""}],[{number:2,code:7}],[{number:2,code:"x",extra:true}],Array.from({length:101},(_,i)=>({number:i+1,code:""}))])assert.throws(()=>normalizeEntranceDetails(input),/ADDRESS_ENTRANCES_INVALID/);
});
test("legacy data preserved without inventing code associations; old clients preserve extensions",()=>{
 const legacy=create(base);assert.equal(legacy.entranceDetails,undefined);
 const saved=update(legacy,{...base,type:"teritorija"});assert.equal(saved.entrances,2);assert.equal(saved.accessCode,"Bendras");
 const ext=update(saved,{...base,entranceDetails:rows,planPhotoIds:[id(2)]});
 const old=update(ext,{...base,entrances:0});assert.deepEqual(old.entranceDetails,rows);assert.equal(old.entrances,2);assert.deepEqual(old.planPhotoIds,[id(2)]);
 assert.deepEqual(addressPayload(ext).entranceDetails,rows);assert.deepEqual(addressPayload(ext).planPhotoIds,[id(2)]);
});
test("admin address projection keeps extensions but scoped staff projection omits individual and legacy codes",()=>{
 const a=create({...base,entranceDetails:rows,planPhotoIds:[id(2)]});
 const item=rowOf("addresses",{id:a.id,status:a.status,data_json:JSON.stringify(a),updated_at:a.updatedAt,archived_at:null,deleted_at:null});
 assert.deepEqual(item.entranceDetails,rows);assert.deepEqual(item.planPhotoIds,[id(2)]);
 const scoped=projectScoped("addresses",item);assert.equal(scoped.accessCode,undefined);assert.equal(scoped.entranceDetails,undefined);assert.equal(scoped.planPhotoIds,undefined);assert.equal(scoped.entrances,2);
});
test("plan photo references bounded and plan gallery filter requires active same-address admin scope",()=>{
 assert.deepEqual(normalizePlanPhotoIds([id(2)]),[id(2)]);assert.throws(()=>normalizePlanPhotoIds([id(2),id(2)]));assert.throws(()=>normalizePlanPhotoIds(["bad"]));
 const opts={addressId:id(1),planOnly:true,size:50};assert.deepEqual(readGalleryOptions(new URL(galleryPagePath(opts),"https://sa.invalid").searchParams),galleryOptions(opts));
 assert.throws(()=>galleryOptions({planOnly:true}));assert.throws(()=>galleryOptions({...opts,trash:true}));
 const scope={org:id(3),userId:id(4),role:"admin",sessionHash:"a".repeat(64),mediaMode:"production"};
 const q=galleryPageQueries(scope,"SELECT ? AS userId",opts);assert.match(q.page.sql,/d.organization_id=m.organization_id AND d.id=m.address_id/);assert.match(q.page.sql,/m.trashed_at IS NULL AND m.purged_at IS NULL/);assert.match(q.page.sql,/j.value=m.id/);
 assert.equal(q.page.args.length,(q.page.sql.match(/\?/g)||[]).length);assert.throws(()=>galleryPageQueries({...scope,role:"worker"},"SELECT ?",opts));
});
test("date wrapper, individual masks and separate plan viewer with legacy reference compatibility",()=>{
 const f=read("../src/components/app/forms.tsx"),css=read("../src/styles.css"),detail=read("../src/routes/address-detail-candidate.tsx"),gallery=read("../src/components/app/PagedPhotoGallery.tsx"),write=read("../server/write-core.ts");
 assert.match(f,/address-service-groups/);assert.match(f,/aria-expanded=\{activeEntrance\?\.number===r.number\}/);assert.match(f,/Laiptinės kodas/);assert.match(f,/sa-address-date-field/);assert.match(css,/\.sa-address-dates \.sa-address-date-field input\[type=date\]/);
 assert.match(detail,/AccessCode code=\{row.code\}/);assert.match(detail,/ObjectPlanGallery addressId=\{a.id\} archived=\{Boolean\(a.archivedAt\)\} lazy/);
 assert.doesNotMatch(gallery,/Priskirti objekto planui/);assert.doesNotMatch(gallery,/AddressPhotoHistory/);assert.match(gallery,/PhotoViewer photos=\{photos\.filter\(p=>!p\.purgePending\)\}/);
 assert.match(write,/m.organization_id=\? AND m.address_id=\? AND m.trashed_at IS NULL/);
});

test("optional stairwell and territory information roundtrips through existing JSON and old clients",()=>{
 const a=create({...base,entranceDetails:[{number:2,code:"001#",floorCount:5,notes:"Test",waterLocation:"Rūsys"}],territoryAreaM2:12.34,territoryInstructions:"Test",territoryAccessCode:"0001"});
 const item=rowOf("addresses",{id:a.id,status:a.status,data_json:JSON.stringify(a),updated_at:a.updatedAt,archived_at:null,deleted_at:null});
 assert.equal(item.entranceDetails[0].floorCount,5);assert.equal(item.territoryAreaM2,12.34);assert.equal(addressPayload(item).territoryAccessCode,"0001");
 const old=update(a,{...base,entranceDetails:[{number:2,code:"002#"}]});assert.equal(old.entranceDetails[0].floorCount,5);assert.equal(old.territoryAreaM2,12.34);
 const cleared=update(old,{...base,entranceDetails:[{number:2,code:"",floorCount:null,notes:""}],territoryAreaM2:null});assert.equal(cleared.entranceDetails[0].floorCount,null);assert.equal(cleared.territoryAreaM2,null);
 const scoped=projectScoped("addresses",item);assert.equal(scoped.territoryAccessCode,undefined);assert.equal(scoped.entranceDetails,undefined);
 assert.throws(()=>create({...base,territoryAreaM2:-1}));assert.throws(()=>create({...base,entranceDetails:[{number:1,code:"",floorCount:0}]}));
});
