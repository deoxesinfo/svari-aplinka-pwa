import test from "node:test";import assert from "node:assert/strict";import {readFileSync} from "node:fs";
import {scopePage,scopedQuery} from "../server/scoped-core-contract.mjs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
test("administrator and staff share identity components and calendar mode selector",()=>{
 const staff=read("src/routes/staff-candidate.tsx"),people=read("src/routes/people-candidate.tsx"),address=read("src/components/app/AddressCard.tsx"),calendar=read("src/routes/calendar-candidate.tsx");
 for(const marker of ["<PersonnelIdentity","<PersonnelCard","<AddressCard","<CalendarPanel","<CalendarEmployeeFilter"])assert.ok(staff.includes(marker),marker);
 assert.ok(people.includes("<PersonnelIdentity person={p}"));assert.ok(people.includes("<PersonnelIdentity person={viewedPerson}"));assert.ok(address.includes("<AddressIdentity"));assert.ok(address.includes("<AddressService"));assert.ok(calendar.includes("<CalendarPanel"));assert.ok(read("src/components/app/SharedCalendarPresentation.tsx").includes("<CalendarModeSwitch"));
 assert.ok(!staff.includes("<PersonAvatar"));assert.ok(!staff.includes("<DriverDocumentsCard"));assert.ok(staff.includes("Tik informacija, prieinama pagal jūsų paskyros teises."));
});
test("scoped job address projection requires current addresses grant in SQL and response",()=>{
 const principal={ok:true,role:"manager",user:{id:"u"},organization:{id:"o"},permissions:{jobs:"view",addresses:"view"}},input={kind:"jobs",module:"jobs",id:null,after:null};
 const q=scopedQuery(principal,input,"hash","SELECT ? AS token,'u' AS userId,'o' AS organizationId,'manager' AS role,'{}' AS permissions_json","2026-12-10");
 assert.ok(q.sql.includes("json_extract(x.permissions_json,'$.addresses') IN('view','edit')"));assert.ok(q.sql.includes("CASE WHEN actor.address_visible=1"));assert.equal((q.sql.match(/\?/g)||[]).length,q.args.length);
 const rows={success:true,results:[{id:"job",visible_street:"Test street",visible_city:"Test city",accessCode:"secret",notes:"private"}]};
 for(const level of ["none","view","edit"]){const item=scopePage(input,rows,(_kind,r)=>r,"2026-12-10",{...principal,permissions:{jobs:"view",addresses:level}}).items[0];assert.equal(item.street,level==="none"?undefined:"Test street");assert.equal(item.city,level==="none"?undefined:"Test city");assert.ok(!Object.hasOwn(item,"accessCode"));assert.ok(!Object.hasOwn(item,"notes"));}
});
