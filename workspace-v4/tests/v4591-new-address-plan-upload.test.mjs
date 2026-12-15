import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
const f=read("src/components/app/forms.tsx").split("export function JobFormDialog")[0],g=read("src/components/app/ObjectPlanGallery.tsx");
test("new address and existing address both show plan picker in territory section",()=>{
 const a=f.slice(f.indexOf("Teritorijos plotas (m²)"),f.indexOf("Bendra namo informacija"));
 assert.match(a,/<ObjectPlanGallery key=\{address.id\} addressId=\{address.id\} embedded/);
 assert.match(a,/\{!address&&<PendingObjectPlanPicker/);
 assert.match(g,/data-testid="new-address-plan-picker"/);
 assert.match(g,/type="file" accept="image\/\*" multiple/);
 assert.match(g,/onChange\(files.filter\(\(_,j\)=>j!==i\)\)/);
});
test("confirmed address precedes shared upload and partial errors do not recreate or automatically retry",()=>{
 const a=f.slice(f.indexOf("const submit"),f.indexOf("return (\n    <Dialog"));
 assert.ok(a.indexOf('await mutate("addresses"')<a.indexOf("created=result.item"));
 assert.ok(a.indexOf("created=result.item")<a.indexOf("await uploadObjectPlanFile"));
 assert.match(a,/if\(files.length\)\{created=result\?\.item\?\?created;return;\}/);
 assert.match(a,/const release=holdPhoto\(\)/);assert.match(a,/finally\{release\(\)/);
 assert.match(a,/Patvirtinta /);assert.match(a,/Patikrinkite išsaugoto adreso planus prieš kartodami/);
 assert.match(a,/sameSession\(\)/);assert.equal((a.match(/await mutate\("addresses"/g)||[]).length,1);
});
test("same protected endpoint and WebP encoder reused for new and existing upload",()=>{
 const a=g.slice(g.indexOf("export async function uploadObjectPlanFile"),g.indexOf("export function PendingObjectPlanPicker"));
 assert.match(a,/processImage\(file\)/);assert.match(a,/p.full.type!=="image\/webp"\|\|p.thumb.type!=="image\/webp"/);assert.match(a,/if\(!stillCurrent\(\)\)/);assert.match(a,/await request\(org,endpoint,form\)/);assert.match(a,/if\(v.id!==id\)/);assert.match(g,/await uploadObjectPlanFile\(org,addressId,file,\(\)=>alive.current\)/);
});
