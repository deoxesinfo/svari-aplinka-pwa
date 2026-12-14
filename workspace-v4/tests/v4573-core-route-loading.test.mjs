import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {prioritizeCoreReads,hasVerifiedParts} from "../src/lib/core-route-loading.mjs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
const plan=["people","addresses","jobs","recruitmentLinks","schedules","overview"].map(kind=>({kind,module:null}));
test("route priorities never add, remove, duplicate or broaden collection grants",()=>{
 for(const route of ["/","/adresai/x","/darbai/x","/tabelis","/kalendorius","/analitika","/istorija","/nustatymai","/unknown"]){
  const original=plan.slice();const ordered=prioritizeCoreReads(plan,route);assert.equal(ordered.length,plan.length);assert.deepEqual(new Set(ordered),new Set(plan));assert.deepEqual(plan,original);
 }
 assert.equal(prioritizeCoreReads(plan,"/")[0].kind,"overview");
 assert.equal(prioritizeCoreReads(plan,"/adresai/x")[0].kind,"addresses");
 assert.equal(prioritizeCoreReads(plan,"/darbai/x")[0].kind,"jobs");
 const scoped=[{kind:"jobs",module:"calendar"}];assert.deepEqual(prioritizeCoreReads(scoped,"/"),scoped);
});
test("complete empty collection is valid, pending or invalid is not",()=>{
 assert.equal(hasVerifiedParts({jobs:[],addresses:[]},["jobs","addresses"]),true);
 assert.equal(hasVerifiedParts({jobs:[]},["jobs","addresses"]),false);
 assert.equal(hasVerifiedParts({jobs:[],addresses:undefined},["jobs","addresses"]),false);
 assert.equal(hasVerifiedParts(Object.create({jobs:[]}),["jobs"]),false);
});
test("navigation reprioritizes remaining reads without reissuing finished requests",()=>{
 const [first,...rest]=prioritizeCoreReads(plan,"/");assert.equal(first.kind,"overview");
 assert.equal(prioritizeCoreReads(rest,"/adresai")[0].kind,"addresses");assert.ok(!rest.includes(first));
});
test("partial projection is read-only and invalidation is bounded by the current session and read generation",()=>{
 const s=read("src/lib/core-data.tsx");assert.match(s,/if\(!ctx\?\.data\)throw Error\("CORE_DATA_REQUIRED"\)/);
 assert.match(s,/key=\{applicationSessionKey\(session\)\}/);
 assert.match(s,/seq===readSequence.current&&!c.signal.aborted/);
 assert.match(s,/if\(!data&&valid\(\)\)setReadParts/);
 assert.match(s,/if\(valid\(\)\)\{if\(e instanceof ApiError&&\[401,403\].includes\(e.status\)\)\{setReadParts\(\{\}\);setData\(null\);\}setError/);
 assert.match(s,/if\(!ctx.data\)return <CorePending/);
 assert.match(read("src/components/app/Dashboard.tsx"),/useCoreOverview\(\)/);
 assert.match(read("src/routes/analytics-candidate.tsx"),/<CoreReadGate required=/);
 assert.match(read("src/routes/history-candidate.tsx"),/<CoreReadGate required=/);
});
