import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import {applicationJobAction,applicationReadPlan,applicationScheduleEdit,applicationAddressAction} from "../src/lib/application-access.mjs";
import {routeAudience} from "../src/lib/staff-release-contract.mjs";
import {employeeTabelisAccess} from "../src/lib/employee-tabelis.mjs";
import {employeeActorClause} from "../server/route-permissions.mjs";
import {applicationWriteGuard,applicationScheduleActorSQL} from "../server/application-write-contract.mjs";
import {canScopedRead} from "../server/scoped-core-contract.mjs";
const actor=(role,permissions,employeeTabelis="edit")=>({ok:true,role,permissions,routePermissions:{employeeTabelis},organization:{id:"org"},user:{id:"user"}});
const base={jobs:"none",calendar:"edit",people:"edit",addresses:"edit"};
test("independent Jobs route denial, calendar management and attendance",()=>{
 const s=actor("manager",base);
 assert.equal(routeAudience(s,"/darbai"),"denied");assert.equal(routeAudience(s,"/darbai/job"),"denied");
 assert.equal(routeAudience(s,"/kalendorius"),"staff");assert.equal(routeAudience(s,"/darbuotoju-tabelis"),"shared");
 assert.equal(employeeTabelisAccess(s),"edit");
 assert.equal(canScopedRead(s,"jobs","jobs"),false);assert.equal(canScopedRead(s,"jobs","calendar"),true);
 assert.deepEqual(applicationReadPlan(s).find(x=>x.kind==="jobs"),{kind:"jobs",module:"calendar"});
 for(const a of ["create","update","transfer","temporaryTransfer","status","missed","undoOutcome","cancelOverdue","archive","restore","comment"])assert.equal(applicationJobAction(s,a),true,a);
 assert.equal(applicationJobAction(s,"purge"),false);assert.equal(applicationJobAction(s,"inspection"),false);assert.equal(applicationAddressAction(s,"archive"),true);assert.equal(applicationAddressAction(s,"restore"),true);assert.equal(applicationAddressAction(s,"purge"),false);
 for(const a of ["archive","restore"]){assert.equal(applicationAddressAction(actor("manager",{...base,addresses:"view"}),a),false);assert.equal(applicationAddressAction(actor("manager",{...base,calendar:"view"}),a),false);assert.equal(applicationAddressAction(actor("worker",base),a),false);}
 assert.equal(applicationScheduleEdit(s),true);
 assert.equal(employeeTabelisAccess(actor("manager",{...base,people:"view"})),"view");
 assert.equal(employeeTabelisAccess(actor("manager",{...base,people:"none"})),"none");
 assert.equal(employeeTabelisAccess(actor("manager",base,"none")),"none");
 for(const role of ["worker","manager"])for(const calendar of ["none","view"]){const p=actor(role,{...base,calendar});for(const a of ["create","update","transfer","status","archive"])assert.equal(applicationJobAction(p,a),false);}
 assert.equal(applicationJobAction(actor("worker",base),"create"),false);assert.equal(applicationScheduleEdit(actor("worker",base)),false);
});
test("transaction guard authorizes calendar manager without Jobs ACL, rechecks revoked grant and tenant",()=>{
 const db=new DatabaseSync(":memory:");try{
 db.exec("CREATE TABLE auth_scope(token TEXT,userId TEXT,organizationId TEXT,role TEXT,permissions_json TEXT);CREATE TABLE sa_person_accounts(organization_id TEXT,user_id TEXT,person_id TEXT);CREATE TABLE sa_people(organization_id TEXT,id TEXT,deleted_at TEXT,status TEXT,data_json TEXT);CREATE TABLE sa_jobs(organization_id TEXT,id TEXT,deleted_at TEXT,archived_at TEXT);");
 db.prepare("INSERT INTO auth_scope VALUES(?,?,?,?,?)").run("token","user","org","manager",JSON.stringify(base));
 db.exec("INSERT INTO sa_person_accounts VALUES('org','user','person');INSERT INTO sa_people VALUES('org','person',NULL,'aktyvus','{\"role\":\"vadybininkas\"}');INSERT INTO sa_jobs VALUES('org','job',NULL,NULL),('foreign','foreign-job',NULL,NULL);");
 const access="SELECT userId,organizationId,role,permissions_json FROM auth_scope WHERE token=?",s=actor("manager",base);
 const get=(q)=>db.prepare(q.sql).get(...q.args);
 const update=applicationWriteGuard(s,"jobs","update","job","token",access);
 assert.ok(get(update));assert.ok(!get(applicationWriteGuard(s,"jobs","update","foreign-job","token",access)));
 assert.ok(get(applicationWriteGuard(s,"jobs","create",undefined,"token",access)));
 const schedule=db.prepare("SELECT 1 WHERE "+applicationScheduleActorSQL(access));
 assert.ok(schedule.get("token","user","org"));assert.equal(schedule.get("token","user","foreign"),undefined);
 db.prepare("UPDATE auth_scope SET permissions_json=?").run(JSON.stringify({...base,calendar:"view"}));
 assert.equal(get(update),undefined);assert.equal(schedule.get("token","user","org"),undefined);
 }finally{db.close()}
});
test("attendance SQL rechecks explicit grant and People ACL without Jobs permission",()=>{
 const db=new DatabaseSync(":memory:");try{
 db.exec("CREATE TABLE sa_account_lifecycle_events(organization_id TEXT,subject_user_id TEXT,event_type TEXT,details_json TEXT);CREATE TABLE sa_user_route_permissions(organization_id TEXT,user_id TEXT,route_key TEXT,access TEXT);CREATE TABLE sa_person_accounts(organization_id TEXT,user_id TEXT,person_id TEXT);CREATE TABLE sa_people(organization_id TEXT,id TEXT,deleted_at TEXT,status TEXT,data_json TEXT);");
 db.exec("INSERT INTO sa_person_accounts VALUES('org','user','person');INSERT INTO sa_people VALUES('org','person',NULL,'aktyvus','{\"role\":\"vadybininkas\"}');");
 const add=(grant,org="org")=>db.prepare("INSERT INTO sa_account_lifecycle_events VALUES(?,?,?,?)").run(org,"user","account_permissions",JSON.stringify({employeeTabelisAccess:grant}));
 const run=(level,people="edit",org="org")=>db.prepare("SELECT 1 FROM (SELECT ? AS organizationId,'user' AS userId,'manager' AS role,? AS permissions_json) a WHERE "+employeeActorClause(level)).get(org,JSON.stringify({...base,people}));
 add("edit");assert.ok(run("view"));assert.ok(run("edit"));assert.ok(run("view","view"));assert.equal(run("edit","view"),undefined);assert.equal(run("view","none"),undefined);assert.equal(run("view","edit","foreign"),undefined);
 add("none","foreign");assert.ok(run("edit"));add("none");assert.equal(run("view"),undefined);assert.equal(run("edit"),undefined);
 }finally{db.close()}
});
test("permission menu and attendance refresh retain independent, bounded behavior",()=>{
 const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
 const menu=read("src/components/app/AccountManagementCandidate.tsx"),route=read("src/routes/employee-tabelis-candidate.tsx");
 assert.ok(!menu.includes("Reikalinga Darbuotojų ir Darbų peržiūra"));assert.match(menu,/masked=\{!\["view","edit"\].includes\(rights.people\?\?"none"\)\}/);
 assert.match(route,/Date.now\(\)-lastRead.current>=15000/);assert.match(route,/!loading&&!saving&&!selected&&!pendingPhotos\(\)/);assert.doesNotMatch(route,/setInterval\(/);
});
