import test from "node:test";
import assert from "node:assert/strict";
import {scopePage,scopedQuery} from "../server/scoped-core-contract.mjs";
import {readFileSync} from "node:fs";
const input={kind:"overview",module:"overview",after:null,id:null},today="2026-12-10";
const actor={ok:true,role:"manager",user:{id:"u"},organization:{id:"org"},permissions:{overview:"view",jobs:"view",addresses:"view"}};
const rows={success:true,results:[{id:"job",date:today,type:"laiptine",status:"laukia",worker:"Worker",jobs_visible:1,visible_street:"Street",visible_city:"City",notes:"private",accessCode:"secret",history:[]}]};
test("overview list requires independent current jobs permission and address projection",()=>{
 for(const level of ["none","view","edit"])for(const actual of [0,1])for(const addresses of ["none","view","edit"]){
  const principal={...actor,permissions:{overview:"view",jobs:level,addresses}},result={...rows,results:rows.results.map(r=>({...r,jobs_visible:actual}))};
  const page=scopePage(input,result,(_kind,r)=>r,today,principal);
  assert.equal(page.summary.all,1);
  assert.equal(Object.hasOwn(page,"jobs"),level!=="none"&&actual===1);
  if(page.jobs){const j=page.jobs[0];assert.equal(j.street,addresses==="none"?undefined:"Street");assert.equal(j.city,addresses==="none"?undefined:"City");for(const k of ["notes","accessCode","history","jobs_visible"])assert.ok(!Object.hasOwn(j,k));}
 }
});
test("overview SQL checks current independent grants and remains bounded",()=>{
 const q=scopedQuery(actor,input,"hash","SELECT ? AS token,'u' AS userId,'org' AS organizationId,'manager' AS role,'{}' AS permissions_json",today);
 assert.ok(q.sql.includes("json_extract(x.permissions_json,'$.jobs') IN('view','edit')"));assert.ok(q.sql.includes("actor.jobs_visible AS jobs_visible"));assert.ok(q.sql.includes("actor.address_visible=1"));assert.equal(q.args.at(-1),1001);assert.equal((q.sql.match(/\?/g)||[]).length,q.args.length);
});
test("staff and admin share overview work list without an extra polling request",()=>{
 const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8"),staff=read("src/routes/staff-candidate.tsx"),admin=read("src/components/app/Dashboard.tsx");
 assert.ok(staff.includes("<DashboardJobList jobs={state.jobs}"));assert.ok(admin.includes("<DashboardJobList jobs={overview.jobs}"));assert.ok(admin.includes('applicationView(session,"jobs")&&Array.isArray(overview.jobs)'));const core=read("src/lib/core-data.tsx"),main=read("src/main.tsx");assert.ok(core.includes("/api/workspace/scoped?collection=overview&module=overview"));assert.ok(core.includes("result.overview=value"));assert.doesNotMatch(admin,/setInterval\(|useEffect\(/);assert.doesNotMatch(main,/StaffRoute|staff-candidate/);
});
