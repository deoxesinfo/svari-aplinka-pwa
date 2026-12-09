import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {isAdminNav} from "../src/lib/navigation-groups.mjs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
test("driver documents: constrained date and compact multiselect",()=>{
 const s=read("src/components/app/DriverDocumentsCard.tsx");
 assert.ok(s.includes('boxSizing:"border-box"'));
 assert.ok(s.includes("Pasirinkti kategorijas"));
 assert.ok(s.includes("Pašalinti kategoriją"));
});
test("personnel preview uses read-only document and assignment views",()=>{
 const p=read("src/routes/people-candidate.tsx"),d=read("src/components/app/DriverDocumentsCard.tsx");
 assert.ok(p.includes("setViewPersonId(p.id)"));
 assert.ok(p.includes("Darbuotojo kortelė – peržiūra"));
 assert.ok(p.includes("name={viewedPerson.name} readOnly"));
 assert.ok(p.includes("canEdit={false}"));
 assert.ok(d.includes("if(readOnly||!record||lock.current)return;"));
 assert.ok(d.includes("if(readOnly||!file||lock.current)return;"));
 assert.ok(d.includes("if(readOnly)return;if(!await ask"));
});
test("permission UI reuses menu definitions and retains server scope fences",()=>{
 const s=read("src/components/app/AccountManagementCandidate.tsx");
 assert.ok(s.includes("NAV_GROUPS"));
 assert.ok(s.includes('level.value==="none"?EyeOff:level.value==="view"?Eye:Pencil'));
 assert.ok(s.includes("!isAdminNav(path)&&supported(mod.key)"));
 assert.ok(isAdminNav("/tabelis"));
 assert.ok(s.includes("Pritaikyti prieigos šabloną"));
 assert.ok(s.includes("Šablonas pakeičia tik redaguojamą juodraštį"));
 assert.ok(s.includes("onClick={()=>void save(a)}"));
});
