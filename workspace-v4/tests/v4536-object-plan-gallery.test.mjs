import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {planPrefix,planKeys,parsePlanMeta,planMeta,planPublic,planCanPurge,planCanTrash,planCanRestore,planOrgPrefix,parsePlanMetaKey} from "../server/object-plan-contract.mjs";
const id=n=>"10000000-0000-4000-8000-"+String(n).padStart(12,"0");
const org=id(1),address=id(2),photo=id(3),other=id(4),createdAt="2026-12-06T14:00:00.000Z";
const row={id:photo,state:"active",width:1200,height:800,byteSize:123456,thumbByteSize:10000,createdAt,fullHash:"a".repeat(64),thumbHash:"b".repeat(64)};
const read=p=>readFileSync(new URL(p,import.meta.url),"utf8");
test("object plans have isolated keys by environment, organization, address and media id",()=>{
 const keys=planKeys("production",org,address,photo);
 assert.equal(keys.full,"sa-v3-prod/"+org+"/object-plans/"+address+"/images/"+photo+"/full");
 assert.equal(keys.meta,planPrefix("production",org,address)+"meta/"+photo);
 for(const k of [planKeys("test",org,address,photo),planKeys("production",other,address,photo),planKeys("production",org,other,photo)])assert.notEqual(k.full,keys.full);
 assert.throws(()=>planKeys("production",org,"../",photo));assert.throws(()=>planKeys("unknown",org,address,photo));
});
test("plan metadata roundtrip, size validation and no digest exposure",()=>{
 assert.deepEqual(parsePlanMeta(photo,planMeta(row)),row);assert.equal(planPublic(row).fullHash,undefined);
 assert.throws(()=>parsePlanMeta(photo,{...planMeta(row),byteSize:"999999999"}));
 assert.throws(()=>parsePlanMeta(photo,{...planMeta(row),fullHash:"invalid"}));
 assert.throws(()=>parsePlanMeta(photo,{...planMeta(row),state:"fake"}));
});
test("pending upload cannot be purged while active; retry and tombstone are distinct",()=>{
 assert.equal(planCanPurge(row),false);assert.equal(planCanTrash(row),true);
 assert.equal(planCanPurge({...row,state:"pending"},Date.parse(createdAt)+60000),false);
 assert.equal(planCanPurge({...row,state:"pending"},Date.parse(createdAt)+86400001),false);assert.equal(planCanTrash({...row,state:"pending"},Date.parse(createdAt)+86400001),true);
 assert.equal(planCanPurge({...row,state:"purge_pending"}),true);
 assert.equal(planCanPurge({...row,state:"deleted"}),false);const trashed={...row,state:"trash",trashedAt:createdAt,previousState:"active"};assert.deepEqual(parsePlanMeta(photo,planMeta(trashed)),trashed);assert.equal(planCanPurge(trashed),true);assert.equal(planCanRestore(trashed),true);assert.equal(planCanRestore({...trashed,previousState:"pending"}),false);assert.deepEqual(planMeta(trashed,"deleted"),{state:"deleted",createdAt});assert.deepEqual(parsePlanMetaKey(planOrgPrefix("production",org),planKeys("production",org,address,photo).meta),{addressId:address,id:photo});
});
test("dedicated plan endpoint validates address membership, current admin, images and immutable markers",()=>{
 const s=read("../server/object-plan-media.ts");
 assert.match(s,/resolveMediaContext/);assert.match(s,/sameOriginPost/);assert.match(s,/d.organization_id=\? AND d.id=\?/);assert.match(s,/a.role='admin'/);
 assert.match(s,/verifyImagePair/);assert.match(s,/If-None-Match/);assert.match(s,/etagMatches/);assert.match(s,/planMeta\(final.row,"deleted"\)/);assert.doesNotMatch(s,/sa_photo_metadata|sa_jobs|sa_inventory_media/);
 assert.match(read("../../functions/api/workspace/object-plans.ts"),/onRequest=objectPlanMedia/);
});
test("address has a separate upload card and one photo gallery with scope-aware bulk selection",()=>{
 const route=read("../src/routes/address-detail-candidate.tsx"),plan=read("../src/components/app/ObjectPlanGallery.tsx"),gallery=read("../src/components/app/PagedPhotoGallery.tsx"),css=read("../src/styles.css");
 assert.match(route,/ObjectPlanGallery addressId=\{a.id\} archived=\{Boolean\(a.archivedAt\)\} lazy/);assert.match(plan,/if\(lazy\)return <TerritoryPlanToggle/);assert.match(plan,/open&&<ObjectPlanGallery/);assert.match(route,/PagedPhotoGallery addressId=\{a.id\}/);assert.doesNotMatch(route,/AddressPhotoHistory|AddressPlanPreview/);
 assert.match(plan,/type="file" accept=\{pilot\?"image\/\*,\.json,application\/json":"image\/\*"\} multiple/);assert.match(plan,/processImage\(file\)/);assert.match(plan,/PhotoViewer/);
 assert.match(gallery,/const bulk=!trash&&canManage;/);assert.match(gallery,/const opts=\{trash,addressId,age,tag,from,to,page,size\}/);assert.match(gallery,/collectActivePhotoIds\(page=>getPage\(\{\.\.\.opts,page,size:100\}/);assert.match(gallery,/action:"trash",confirmed:true/);
 assert.doesNotMatch(gallery,/Priskirti objekto planui|Nuotraukų istorija/);assert.match(css,/\.sa-object-photo-dates\{display:grid;grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
});
