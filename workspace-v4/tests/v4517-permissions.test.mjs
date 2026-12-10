import test from "node:test";import assert from "node:assert/strict";import {readFileSync} from "node:fs";
import {staffReadPlan} from "../src/lib/staff-scope.mjs";
import {routeAudience} from "../src/lib/staff-release-contract.mjs";
import {isAdminNav} from "../src/lib/navigation-groups.mjs";
import {canScopedRead,scopedQuery} from "../server/scoped-core-contract.mjs";
import {scopedEditCommand,scopedEditBatch} from "../server/scoped-edit-contract.mjs";
const routes={overview:"/",calendar:"/kalendorius",jobs:"/darbai",addresses:"/adresai",people:"/darbuotojai",messages:"/pranesimai",analytics:"/analitika",photos:"/nuotraukos",storage:"/saugykla",inspections:"/patikrinimai",changes:"/pakeitimai",history:"/istorija",account:"/paskyra",settings:"/nustatymai"};
const kinds={overview:"overview",calendar:"jobs",jobs:"jobs",addresses:"addresses",people:"people",photos:"jobs",inspections:"jobs"};
test("every module has a deliberate staff boundary across three roles and three levels",()=>{
 for(const [module,path] of Object.entries(routes))for(const role of ["admin","manager","worker"])for(const level of ["none","view","edit"]){
  const permissions={jobs:"view",[module]:level};const session={ok:true,user:{id:"u"},organization:{id:"org"},role,permissions};
  const plan=staffReadPlan(session,path);
  assert.equal(routeAudience(session,path),module==="account"?"account":role==="admin"?"admin":isAdminNav(path)?"denied":module==="messages"?(level==="none"?"denied":"staff"):["settings","changes","history","analytics","storage"].includes(module)?(level==="none"?"denied":"shared"):plan?"staff":"denied");
  const supported=role!=="admin"&&Object.hasOwn(kinds,module)&&level!=="none";
  assert.equal(Boolean(plan),supported,role+":"+module+":"+level);
  if(Object.hasOwn(kinds,module))assert.equal(canScopedRead(session,kinds[module],module),supported);
 }
});
test("scoped edit whitelist denies view, arbitrary field, tenant and assignment changes",()=>{
 const principal={ok:true,user:{id:"u"},organization:{id:"org"},role:"worker",permissions:{jobs:"edit"}};
 const input={module:"jobs",id:"j",field:"instructions",expectedUpdatedAt:"2026-12-01T00:00:00.000Z",value:"Test"};
 assert.equal(scopedEditCommand(input).kind,"jobs");
 for(const c of [{...input,field:"managerId"},{...input,field:"gpsRequired"},{...input,organizationId:"foreign"},{...input,module:"storage"}])assert.throws(()=>scopedEditCommand(c));
 assert.throws(()=>scopedEditBatch({...principal,permissions:{jobs:"view"}},input,"hash","SELECT ?","audit","2026-12-02T00:00:00.000Z","2026-12-02"));
 const p=scopedEditBatch(principal,input,"hash","SELECT ?","audit","2026-12-02T00:00:00.000Z","2026-12-02");
 assert.equal(p.statements.length,3);assert.match(p.statements[0].sql,/j.organization_id=actor.org/);assert.match(p.statements[0].sql,/json_extract\(x.permissions_json,\?\)\s*='edit'/);
 assert.match(p.statements[1].sql,/json_set\(data_json,\?,\?\)/);
 for(const s of p.statements)assert.equal((s.sql.match(/\?/g)||[]).length,s.args.length);
});
test("UI preserves archive identity, hides deleted accounts, and uses error-only staff retry",()=>{
 const read=p=>readFileSync(new URL(p,import.meta.url),"utf8");
 const account=read("../src/components/app/AccountManagementCandidate.tsx"),staff=read("../src/routes/staff-candidate.tsx"),shell=read("../src/components/app/AppShell.tsx");
 assert.ok(account.includes('visibleAccounts=accounts.filter(a=>a.state!=="deleted")'));assert.ok(account.includes('legacyReserved=accounts.filter(a=>a.state==="deleted"&&Boolean(a.email))'));assert.ok(account.includes("visibleAccounts.map(a=>"));
 assert.ok(staff.includes("Bandyti dar kartą"));assert.ok(!staff.includes(">Atnaujinti</Button>"));assert.ok(staff.includes("pendingPhotos()||updateHeld()"));assert.ok(staff.includes("<CalendarPanel"));assert.ok(read("../src/components/app/SharedCalendarPresentation.tsx").includes("<CalendarModeSwitch mode={mode}"));
 assert.ok(!shell.includes("Tik peržiūra –"));
});
