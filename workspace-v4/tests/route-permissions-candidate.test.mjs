import test from "node:test";
import assert from "node:assert/strict";
import {normalizeRoutePermissions,effectiveRouteAccess} from "../src/lib/route-permissions.mjs";
import {tabelisActorClause} from "../server/route-permissions.mjs";
import {routeAudience} from "../src/lib/staff-release-contract.mjs";
import {prepareAccount} from "../server/account-contract.mjs";
import {buildAccountBatch} from "../server/account-write-sql.mjs";
import {readFileSync} from "node:fs";
const id=n=>"00000000-0000-4000-8000-"+String(n).padStart(12,"0");
test("child access fails closed and hidden parent preserves child grant",()=>{
 for(const role of ["worker","manager"])for(const addresses of ["none","view","edit"])for(const tabelis of ["none","view","edit"]){
  const session={role,permissions:{addresses},routePermissions:{tabelis}};
  assert.equal(effectiveRouteAccess(session,"tabelis"),addresses==="none"?"none":tabelis);
  assert.equal(session.routePermissions.tabelis,tabelis);
  assert.equal(routeAudience(session,"/tabelis"),addresses==="none"||tabelis==="none"?"denied":"shared");
 }
 assert.equal(effectiveRouteAccess({role:"admin"},"tabelis"),"edit");
 assert.equal(effectiveRouteAccess({role:"manager",permissions:{addresses:"edit"}},"tabelis"),"none");
 assert.throws(()=>normalizeRoutePermissions({unknown:"edit"}));assert.throws(()=>normalizeRoutePermissions({tabelis:"admin"}));
});
test("route grant writes use same revision, atomic batch and audit snapshots",()=>{
 const target={userId:id(3),role:"manager",state:"active",email:"test@example.com",revision:id(4),permissions:{jobs:"view",addresses:"view",account:"edit"},routePermissions:{tabelis:"edit"}};
 const plan=prepareAccount({action:"permissions",userId:target.userId,revision:target.revision,permissions:{addresses:"none"},routePermissions:{tabelis:"edit"}},{id:id(1),org:id(2)},target,null,{user:id(5),event:id(6)},"2026-12-10T00:00:00Z");
 assert.equal(plan.permissions.addresses,"none");assert.equal(plan.routePermissions.tabelis,"edit");
 const batch=buildAccountBatch(plan,"hash","SELECT ? AS token,'a' AS userId,'o' AS organizationId,'admin' AS role");
 assert.ok(batch.some(s=>s.kind==="routePermissions"));assert.match(batch.find(s=>s.kind==="lifecycle").sql,/previousRoutePermissions/);
 for(const s of batch)assert.equal((s.sql.match(/\?/g)||[]).length,s.args.length);
});
test("Tabelis read and edit guards remain tenant scoped and do not impersonate admin",()=>{
 const read=tabelisActorClause(true),edit=tabelisActorClause(true,"edit");
 assert.match(read,/rp\.organization_id=a\.organizationId/);assert.match(read,/rp\.user_id=a\.userId/);assert.match(read,/sa_person_accounts/);
 assert.ok(read.includes("rp.access IN ('view','edit')"));assert.ok(edit.includes("rp.access='edit'"));assert.equal(tabelisActorClause(false),"a.role='admin'");
});
test("shared dashboard components and Tabelis read-only action guards",()=>{
 const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
 assert.match(read("src/routes/staff-candidate.tsx"),/<DashboardStats summary=/);
 assert.match(read("src/routes/staff-candidate.tsx"),/<DashboardProgress summary=/);
 const ui=read("src/routes/tabelis-candidate.tsx");
 for(const fn of ["approve","verify","link"])assert.ok(ui.includes("async function "+fn+"(){if(!canEdit||blocked"));
 assert.ok(ui.includes("async function clearHistory(){if(!isAdmin||blocked"));
 assert.match(read("server/tabelis-handler.ts"),/r\.method==="POST"&&level!=="edit"/);
});

test("app shell and router share the route audience; existing private inventory is not admin impersonation",()=>{
 for(const role of ["worker","manager"])for(const privateVehicles of [false,true])for(const path of ["/inventorius/automobiliai","/inventorius/kuras","/inventorius/priemones","/inventorius/irankiai"]){
  const expected=privateVehicles&&["/inventorius/automobiliai","/inventorius/kuras"].includes(path)?"shared":"denied";
  assert.equal(routeAudience({role,privateVehicles,permissions:{}},path),expected);
 }
 const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
 assert.ok(read("src/components/app/AppShell.tsx").includes('const blocked=routeAudience(session,path)==="denied"'));
 assert.ok(read("src/main.tsx").includes("const audience=routeAudience(session,path);"));
});
