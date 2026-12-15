import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const s=readFileSync(new URL("../src/components/app/forms.tsx",import.meta.url),"utf8").split("export function JobFormDialog")[0];
test("address dates precede services and service frequencies belong to their own sections",()=>{
 const identity=s.indexOf('data-testid="address-identity"'),dates=s.indexOf('data-testid="address-service-dates"'),services=s.indexOf('data-testid="address-service-groups"'),stairs=s.indexOf('>Laiptinės</h3>'),yard=s.indexOf('?"Teritorijos plotas ir planas":"Teritorija"'),building=s.indexOf('>Bendra namo informacija</h3>');
 assert.ok(identity>=0&&identity<dates&&dates<services&&services<stairs&&stairs<yard&&yard<building);
 const a=s.slice(stairs,yard),b=s.slice(yard,building);
 assert.match(a,/aria-label="Laiptinių valymo dažnumas"/);assert.doesNotMatch(a,/aria-label="Teritorijos valymo dažnumas"/);
 assert.match(b,/aria-label="Teritorijos valymo dažnumas"/);assert.doesNotMatch(b,/aria-label="Laiptinių valymo dažnumas"/);
 assert.match(b,/Teritorijos plotas \(m²\)/);assert.match(b,/ObjectPlanGallery/);assert.doesNotMatch(b,/<Field label="Administratorius">/);
 for(const label of ["Administratorius","Objekto būsena","Prioritetinis objektas","AddressLocationPicker"])assert.ok(s.slice(building).includes(label),label);
 assert.doesNotMatch(s,/>Kiti nustatymai<\/h3>|>Aptarnavimas<\/h3>/);
});
test("stair toolbar places add last and selected delete beside its number, not in detail fields",()=>{
 const a=s.slice(s.indexOf('data-testid="address-entrance-toolbar"'),s.indexOf('{address&&address.entranceDetails'));
 assert.match(a,/rows\.map\(r=>/);assert.match(a,/activeEntrance\?\.number===r\.number&&<Button/);
 assert.ok(a.indexOf('Pašalinti')<a.indexOf('aria-label="Pridėti laiptinę"'));
 assert.match(a,/setRows\(old=>old\.filter\(x=>x\.number!==r\.number\)\)/);
 assert.match(a,/if\(number!==undefined\)\{setRows\(old=>\[\.\.\.old,\{number,code:""\}\]\);setSelectedEntrance\(number\);\}/);
 assert.equal((s.match(/aria-label="Pridėti laiptinę"/g)||[]).length,1);
 assert.match(s,/expectedUpdatedAt:original\.current\.updatedAt/);assert.match(s,/normalizeEntranceDetails\(rows\)/);
});
