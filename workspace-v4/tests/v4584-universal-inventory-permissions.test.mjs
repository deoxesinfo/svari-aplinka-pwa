import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import {INVENTORY_MODULES,inventoryRights,companyInventoryAccess,inventoryRouteAccess,companyInventoryCanNotify} from "../src/lib/inventory-permissions.mjs";
import {normalizeRoutePermissions,effectiveRouteAccess} from "../src/lib/route-permissions.mjs";
import {routeAudience} from "../src/lib/staff-release-contract.mjs";
import {permissionTreeForNav,NAV_PERMISSION_TREE} from "../src/lib/navigation-groups.mjs";
import {companyScope,companyTarget,companyRelatedTarget} from "../server/inventory-company-scope.mjs";
import {inventoryGrantSQL,inventoryReminderKindEditSQL} from "../server/route-permissions.mjs";
import {prepareAccount} from "../server/account-contract.mjs";
import {buildAccountBatch} from "../server/account-write-sql.mjs";
import {ACTIVE_PUSH,PRIVATE_ACTIVE_PUSH,COMPANY_ACTIVE_PUSH} from "../server/push-common.mjs";
const id=n=>"10000000-0000-4000-8000-"+String(n).padStart(12,"0");
const org=id(1),user=id(2),person=id(3),foreign=id(4),vehicle=id(5),supply=id(6),tool=id(7);
const levels=["none","view","edit"];
test("independent inventory rights: all 81 combinations for each staff role, no implicit grants",()=>{
 for(const role of ["worker","manager"])for(const a of levels)for(const b of levels)for(const c of levels)for(const d of levels){
 const routePermissions=Object.fromEntries(INVENTORY_MODULES.map((m,i)=>[m.key,[a,b,c,d][i]]));const session={role,permissions:{},routePermissions};
 for(const m of INVENTORY_MODULES){assert.equal(companyInventoryAccess(session,m.kind),routePermissions[m.key]);assert.equal(effectiveRouteAccess(session,m.key),routePermissions[m.key]);assert.equal(routeAudience(session,m.path),routePermissions[m.key]==="none"?"denied":"shared");}
 }
 for(const m of INVENTORY_MODULES){assert.equal(companyInventoryAccess({role:"worker"},m.kind),"none");assert.equal(companyInventoryAccess({role:"admin"},m.kind),"edit");}
 assert.equal(routeAudience({role:"worker",routePermissions:inventoryRights()},"/inventorius/unknown"),"denied");assert.throws(()=>normalizeRoutePermissions({inventoryFuel:"admin"}));
 assert.equal(inventoryRouteAccess({role:"worker",privateVehicles:true},"vehicle"),"edit");assert.equal(companyInventoryAccess({role:"worker",privateVehicles:true},"vehicle"),"none");
});
test("new NAV path is visible in permission tree without creating a grant",()=>{
 const tree=permissionTreeForNav(["/inventorius/automobiliai","/new-module","/new-module"]);assert.equal(tree.length,NAV_PERMISSION_TREE.length+1);assert.deepEqual(tree.at(-1).nodes,[{path:"/new-module"}]);assert.equal(routeAudience({role:"worker",permissions:{}},"/new-module"),"denied");
});
function fixture(){
 const sql=new DatabaseSync(":memory:");
 sql.exec("CREATE TABLE auth_scope(token TEXT,organizationId TEXT,userId TEXT,role TEXT,active INT);CREATE TABLE sa_people(organization_id TEXT,id TEXT,deleted_at TEXT,status TEXT,data_json TEXT);CREATE TABLE sa_person_accounts(organization_id TEXT,user_id TEXT,person_id TEXT);CREATE TABLE sa_account_lifecycle_events(organization_id TEXT,subject_user_id TEXT,event_type TEXT,details_json TEXT);CREATE TABLE sa_inventory_items(organization_id TEXT,id TEXT,kind TEXT);CREATE TABLE sa_inventory_assignments(organization_id TEXT,id TEXT,item_id TEXT);CREATE TABLE sa_inventory_reminders(organization_id TEXT,id TEXT,item_id TEXT,owner_id TEXT);");
 sql.prepare("INSERT INTO auth_scope VALUES(?,?,?,?,1)").run("hash",org,user,"worker");
 sql.prepare("INSERT INTO sa_people VALUES(?,?,NULL,'aktyvus',?)").run(org,person,JSON.stringify({role:"darbuotojas"}));
 sql.prepare("INSERT INTO sa_person_accounts VALUES(?,?,?)").run(org,user,person);
 for(const [o,i,k] of [[org,vehicle,"vehicle"],[org,supply,"supply"],[org,tool,"tool"],[foreign,id(8),"vehicle"]])sql.prepare("INSERT INTO sa_inventory_items VALUES(?,?,?)").run(o,i,k);
 const event=(rights,o=org,u=user)=>sql.prepare("INSERT INTO sa_account_lifecycle_events VALUES(?,?,'account_permissions',?)").run(o,u,JSON.stringify(rights===null?{}:{inventoryAccess:rights}));
 const db={prepare(q){return {bind(...args){const s=sql.prepare(q);return {first:async()=>s.get(...args)??null}}}}};
 const actor=rights=>({db,org,user,role:"worker",routePermissions:rights,accessSQL:"SELECT organizationId,userId,role FROM auth_scope WHERE token=? AND active=1",auth:["hash",org,user]});
 return {sql,event,actor};
}
test("live SQL checks isolate company, kind, current user, related records and revoked access",async()=>{
 const f=fixture();try{const rights=inventoryRights({inventoryVehicles:"view",inventoryFuel:"edit",inventoryTools:"edit"});f.event(rights);const a=f.actor(rights);
 assert.equal((await companyTarget(a,vehicle,false)).kind,"vehicle");assert.equal(await companyTarget(a,vehicle,true),null);assert.equal((await companyTarget(a,vehicle,true,"fuel")).kind,"fuel");assert.equal(await companyTarget(a,supply,false),null);assert.equal(await companyTarget(a,id(8),false,"fuel"),null);assert.equal(await companyTarget(a,tool,true,"fuel"),null);
 f.sql.prepare("INSERT INTO sa_inventory_assignments VALUES(?,?,?)").run(org,id(9),tool);assert.equal(await companyRelatedTarget(a,"assignment",id(9)),tool);
 f.sql.prepare("INSERT INTO sa_inventory_reminders VALUES(?,?,?,?)").run(org,id(10),tool,id(99));assert.equal(await companyRelatedTarget(a,"reminder",id(10)),null);
 const scope=companyScope(a,"fuel",true,vehicle);const verify=()=>f.sql.prepare("SELECT 1 AS allowed WHERE "+scope.guard).get(...scope.auth)?.allowed;assert.equal(verify(),1);
 f.event(null);f.event(inventoryRights({inventoryFuel:"none"}),foreign,user);assert.equal(verify(),1);f.event(inventoryRights({inventoryFuel:"none"}));assert.equal(verify(),undefined);
 f.event(rights);f.sql.exec("UPDATE auth_scope SET active=0");assert.equal(verify(),undefined);f.sql.exec("UPDATE auth_scope SET active=1; UPDATE sa_people SET status='nebedirba'");assert.equal(verify(),undefined);
 }finally{f.sql.close()}
});
test("existing atomic lifecycle stores explicit inventory snapshots without route table expansion",()=>{
 const target={userId:id(3),role:"worker",state:"active",email:"test@example.com",revision:id(4),permissions:{jobs:"edit",account:"edit"},routePermissions:{tabelis:"view",employeeTabelis:"edit",...inventoryRights({inventoryFuel:"edit"})}};
 const p=prepareAccount({action:"permissions",userId:target.userId,revision:target.revision,permissions:{jobs:"edit"},routePermissions:{inventoryVehicles:"view"}},{id:id(1),org:id(2)},target,null,{user:id(5),event:id(6)},"2026-12-15T00:00:00Z");
 assert.equal(p.routePermissions.inventoryFuel,"edit");assert.equal(p.routePermissions.inventoryVehicles,"view");assert.equal(p.routePermissions.employeeTabelis,"edit");
 const batch=buildAccountBatch(p,"hash","SELECT ? AS token,'a' AS userId,'o' AS organizationId,'admin' AS role");const route=batch.find(s=>s.kind==="routePermissions"),life=batch.find(s=>s.kind==="lifecycle");assert.ok(route.args.includes('{"tabelis":"view"}'));assert.ok(!route.args.some(a=>typeof a==="string"&&a.includes("inventoryFuel")));assert.match(life.sql,/previousInventoryAccess/);assert.match(life.sql,/inventoryAccess/);for(const s of batch)assert.equal((s.sql.match(/\?/g)||[]).length,s.args.length);
});
test("PUSH grants remain distinct and item kind required for own inventory reminders",()=>{
 assert.ok(!ACTIVE_PUSH.includes("inventoryAccess"));assert.ok(!PRIVATE_ACTIVE_PUSH.includes("inventoryAccess"));assert.ok(COMPANY_ACTIVE_PUSH.includes("inventoryAccess"));
 assert.equal(companyInventoryCanNotify({role:"worker",routePermissions:{inventoryFuel:"edit"}}),false);assert.equal(companyInventoryCanNotify({role:"worker",routePermissions:{inventoryTools:"view"}}),false);assert.equal(companyInventoryCanNotify({role:"worker",routePermissions:{inventoryTools:"edit"}}),true);
 const f=fixture();try{f.event(inventoryRights({inventoryTools:"edit",inventoryVehicles:"view",inventoryFuel:"edit"}));const q=f.sql.prepare("SELECT "+inventoryReminderKindEditSQL("?","?","?")+" AS allowed");assert.ok(inventoryGrantSQL("a.organizationId","a.userId","inventoryTools").includes("e.subject_user_id=a.userId"));assert.throws(()=>inventoryGrantSQL("a","u","unknown"));
 const pred=kind=>f.sql.prepare("SELECT "+inventoryReminderKindEditSQL("'"+org+"'","'"+user+"'","'"+kind+"'")+" AS allowed").get().allowed;assert.equal(pred("tool"),1);assert.equal(pred("vehicle"),0);assert.equal(pred("fuel"),0);
 }finally{f.sql.close()}
});
test("same inventory UI uses scoped actions and separate fuel receipt media guards",()=>{
 const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");const ui=read("src/routes/inventory-candidate.tsx"),media=read("server/inventory-media.ts"),handler=read("server/inventory-handler.ts");
 assert.ok(ui.includes("itemEditable"));assert.ok(ui.includes("canManageFuel"));assert.ok(ui.includes("routeEditable"));assert.ok(media.includes('purpose==="fuel_receipt"?"fuel":null'));assert.ok(media.includes("purposeClause"));assert.ok(media.includes("authorizedScope"));assert.ok(handler.includes('scope.company&&["item_delete","vehicle_driver_set"].includes(c.action)'));
});
