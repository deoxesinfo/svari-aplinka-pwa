import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {isAdminNav} from "../src/lib/navigation-groups.mjs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
test("driver documents: constrained date and compact multiselect",()=>{
 const s=read("src/components/app/DriverDocumentsCard.tsx");
 assert.ok(s.includes('<PersonnelDateField label="Galioja iki"'));assert.ok(read("src/components/app/PersonnelDateField.tsx").includes("min-w-0 w-full max-w-full"));
 assert.ok(s.includes("Pasirinkti kategorijas"));
 assert.ok(s.includes("Pašalinti kategoriją"));
});
test("personnel preview uses read-only document and assignment views",()=>{
 const p=read("src/routes/people-candidate.tsx"),d=read("src/components/app/DriverDocumentsCard.tsx");
 assert.ok(p.includes("setViewPersonId(p.id)"));
 assert.ok(p.includes("Darbuotojo kortelė – peržiūra"));
 assert.ok(p.includes("name={viewedPerson.name} readOnly"));
 assert.ok(p.includes("canEdit={false}"));assert.ok(p.includes("Paskyros būsena"));assert.ok(p.includes("Paskyros rolė"));
 assert.ok(d.includes("if(readOnly||lock.current)return false;if(!record||!dirty)return true;"));
 assert.ok(d.includes("if(readOnly||!file||lock.current)return;"));
 assert.ok(d.includes("if(readOnly)return;if(!await ask"));
});
test("permission UI reuses menu definitions and retains server scope fences",()=>{
 const s=read("src/components/app/AccountManagementCandidate.tsx");
 assert.ok(s.includes("permissionTreeForNav(NAV.map(n=>n.to))"));
 assert.ok(s.includes('visible?<Eye className="size-4"/>:<EyeOff className="size-4"/>'));
 assert.ok(s.includes('onChange(value==="none"?remember.get(rememberKey)??"view":"none")'));assert.ok(s.includes('scope={a.userId}'));assert.ok(s.includes("resetRemembered(a.userId)"));
 assert.ok(s.includes('value={value} onChange='));
 assert.ok(s.includes("!isAdminNav(path)&&supported(mod.key)"));
 assert.ok(isAdminNav("/tabelis")); // explicit fine-grained exception only in scoped route policy
 assert.ok(s.includes('masked={!rights.addresses||rights.addresses==="none"}'));
 assert.ok(s.includes("Pritaikyti prieigos šabloną"));
 assert.ok(s.includes("Šablonas pakeičia tik redaguojamą juodraštį"));
 assert.ok(s.includes("onClick={()=>void save(a)}"));
});
