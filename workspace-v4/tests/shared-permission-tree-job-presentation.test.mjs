import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {NAV_GROUPS,NAV_PERMISSION_TREE} from "../src/lib/navigation-groups.mjs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
test("permission tree contains every sidebar route exactly once, in nested groups",()=>{
 const flat=NAV_PERMISSION_TREE.flatMap(g=>g.nodes.flatMap(x=>[...(x.path?[x.path]:[]),...(x.children??[]).map(c=>c.path)]));
 assert.deepEqual([...flat].sort(),Object.values(NAV_GROUPS).flat().sort());assert.equal(new Set(flat).size,flat.length);
 assert.deepEqual(NAV_PERMISSION_TREE[0].nodes.find(x=>x.path==="/adresai").children.map(x=>x.path),["/tabelis"]);
 for(const [group,label,children] of [["VALDYMAS","Inventorius",NAV_GROUPS.inventory],["ADMINISTRAVIMAS","Nustatymai",NAV_GROUPS.settings],["ADMINISTRAVIMAS","Archyvas",NAV_GROUPS.archive]])assert.deepEqual(NAV_PERMISSION_TREE.find(g=>g.label===group).nodes.find(x=>x.label===label).children.map(c=>c.path),children);
});
test("permission tree and preview share registry while existing authorizations are retained",()=>{
 const a=read("src/components/app/AccountManagementCandidate.tsx"),p=read("src/components/app/AccountMenuPreview.tsx");
 assert.ok(a.includes("permissionTreeForNav(NAV.map(n=>n.to)).map"));assert.ok(p.includes("permissionTreeForNav(visible.map(n=>n.to)).map"));assert.ok(p.includes("visibleNavForSession"));assert.ok(a.includes("!isAdminNav(path)&&supported(mod.key)"));assert.ok(a.includes('masked={!rights.addresses||rights.addresses==="none"}'));
});
test("admin jobs, scoped staff jobs and dashboard share job identity and worker badges",()=>{
 for(const path of ["src/routes/staff-candidate.tsx","src/components/app/JobRow.tsx"]){const s=read(path);assert.ok(s.includes("<JobCardHeading"));assert.ok(s.includes("<CalendarOutcomeButtons"));}for(const path of ["src/components/app/SharedRecordPresentation.tsx","src/components/app/Dashboard.tsx"]){const s=read(path);assert.ok(s.includes("<JobIdentity"));assert.ok(s.includes("<JobWorker"));}
 for(const path of ["src/components/app/Dashboard.tsx"]){const s=read(path);assert.ok(s.includes("<JobStatusPill"));assert.ok(s.includes("<JobDateLine"));}
});
