import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {inventoryIconCatalog,inventoryIconIds,inventoryIconGroups,filterInventoryIcons} from "../src/lib/inventory-icon-catalog.mjs";
import {inventoryCommand,inventoryIcons} from "../server/inventory-contract.mjs";
const read=p=>readFileSync(new URL(p,import.meta.url),"utf8");
const id="10000000-0000-4000-8000-000000000001";
test("Local inventory catalog has 130 unique IDs and preserves all legacy IDs",()=>{
 assert.equal(inventoryIconIds.length,130);assert.equal(new Set(inventoryIconIds).size,130);
 for(const old of ["package","car-front","wrench","spray-can","brush","trash-2","shield","droplets","fuel","hammer","shovel","boxes","circle-help"])assert.ok(inventoryIconIds.includes(old));
 assert.deepEqual(inventoryIcons,inventoryIconIds);
 assert.ok(inventoryIconCatalog.every(x=>x.label&&/^[a-z0-9-]+$/.test(x.id)&&inventoryIconGroups.some(g=>g.id===x.group)));
});
test("Lithuanian icon search is accent-insensitive and category scoped",()=>{
 assert.ok(filterInventoryIcons("valymas","sluoste").some(x=>x.id==="cloth"));
 assert.deepEqual(filterInventoryIcons("irankiai","sluoste"),[]);
 assert.equal(filterInventoryIcons("all","").length,130);
 assert.deepEqual(filterInventoryIcons("all","unavailable-random-item"),[]);
});
test("exact shared server allowlist accepts all catalog IDs and rejects unknown IDs",()=>{
 for(const icon of inventoryIconIds){
 const category={action:"category_create",id,kind:"supply",name:"Test",icon};
 assert.equal(inventoryCommand(category).icon,icon);
 const item={action:"item_save",id,revision:0,kind:"tool",categoryId:null,name:"Test",unit:"vnt.",minimumMilli:null,location:"",status:"active",icon,visual:"realistic",details:{supplier:"",purchaseCents:null,expiry:null,condition:"",maintenance:null,notes:""}};
 assert.equal(inventoryCommand(item).icon,icon);
 }
 assert.throws(()=>inventoryCommand({action:"category_create",id,kind:"supply",name:"Test",icon:"https://bad.invalid/a.svg"}));
});
test("visual picker preserves form selection and does not change until confirm",()=>{
 const picker=read("../src/components/app/InventoryIconPicker.tsx"),route=read("../src/routes/inventory-candidate.tsx");
 assert.match(picker,/type="hidden" name="icon" value=\{selected\}/);assert.match(picker,/setDraft\(item.id\)/);assert.match(picker,/setSelected\(draft\);setOpen\(false\)/);assert.match(picker,/Dialog.Portal/);assert.match(picker,/aria-pressed/);assert.match(picker,/filterInventoryIcons\(group,query\)/);
 assert.ok(!route.includes("Object.keys(icons).map"));assert.ok(route.includes("InventoryIconPicker"));assert.ok(route.includes("item.cover_id"));assert.ok(route.includes("InventoryIconArt icon={item.icon}"));
});
test("loading uses shared centered indicator and independent bounded fuel filter controls",()=>{
 const loader=read("../src/components/app/LoadingIndicator.tsx"),css=read("../src/styles.css"),route=read("../src/routes/inventory-candidate.tsx");
 assert.ok(loader.includes('role="status"'));assert.ok(loader.includes("motion-safe:animate-spin"));assert.ok(loader.includes('aria-label="Kraunama"'));assert.doesNotMatch(loader,/>Kraunama/);assert.ok(css.includes("main .sa-page-loading"));assert.ok(css.includes("place-items:center"));
 for(const p of ["../src/components/app/Dashboard.tsx","../src/lib/core-data.tsx","../src/routes/staff-candidate.tsx","../src/routes/history-candidate.tsx","../src/components/app/PagedPhotoGallery.tsx","../src/components/app/StaffInbox.tsx","../src/routes/messages-candidate.tsx","../src/routes/inventory-candidate.tsx"])assert.ok(read(p).includes("LoadingIndicator"),p);
 assert.ok(route.includes('grid grid-cols-2 gap-2'));assert.ok(route.includes('sa-fuel-month min-w-0 overflow-hidden rounded-lg border'));assert.ok(css.includes("::-webkit-date-and-time-value"));assert.ok(route.includes('value={month} onChange={e=>setMonth(e.target.value)}'));assert.ok(route.includes('value={filter} onChange={e=>setFilter(e.target.value)}'));
});
