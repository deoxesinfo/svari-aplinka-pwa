import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {confirmedLogout} from "../src/lib/logout-recovery.mjs";
const response=(status,ok)=>({status,ok:status===200,json:async()=>({ok,...(status===401?{code:"LOGIN_REQUIRED"}:{})})});
test("logout success is verified independently before local cleanup",async()=>{let calls=[];const r=await confirmedLogout(async()=>{calls.push("POST");return response(200,true)},async()=>{calls.push("GET");return response(401,false)});assert.deepEqual(calls,["POST","GET"]);assert.equal(r.ok,true);assert.equal(r.acknowledged,true)});
test("uncertain POST is not replayed; inaccessible session is confirmed by 401 only",async()=>{let post=0;const r=await confirmedLogout(async()=>{post++;throw Error("network")},async()=>response(401,false));assert.equal(post,1);assert.equal(r.ok,true);assert.equal(r.acknowledged,false);for(const status of [200,403,503])assert.equal((await confirmedLogout(async()=>response(200,true),async()=>response(status,false))).ok,false)});
test("readback failure remains unconfirmed",async()=>{assert.equal((await confirmedLogout(async()=>response(200,true),async()=>{throw Error("network")})).ok,false)});
test("both logout controls use common confirmation, upload holds and exact existing auth path",()=>{const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8"),s=read("src/components/app/AppShell.tsx"),w=read("src/lib/workspace.tsx");assert.equal((s.match(/onClick=\{askLogout\}/g)||[]).length,2);assert.match(s,/if\(pendingPhotos\(\)\|\|updateHeld\(\)\)return/);assert.match(s,/title="Atsijungti nuo paskyros\?"/);assert.match(w,/confirmedLogout\(\(\)=>request\("\/api\/auth\/logout","POST"\),\(\)=>request\("\/api\/auth\/access"\)\)/);assert.ok(w.indexOf("if(!result.ok)throw Error")<w.indexOf("await disconnectLocalPush()"));});
test("address compact access rows retain existing permission projection and no new reads",()=>{const s=readFileSync(new URL("../src/components/app/AddressCard.tsx",import.meta.url),"utf8"),part=s.slice(s.indexOf("function AddressAccessSummary"));assert.match(part,/addressCardAccess\(address,showAccessCodes\)/);assert.match(part,/rows.map\(r=><div key=\{r.number\}/);const stairs=part.slice(part.indexOf('aria-label="Laiptinės"'),part.indexOf('aria-label="Teritorija"'));assert.doesNotMatch(stairs,/<details|<summary/);assert.match(part,/field\("Vanduo",r.water\)/);assert.match(part,/field\("Instrukcijos",r.instructions/);assert.match(part,/r.code&&code\(r.code\)/);assert.doesNotMatch(part,/fetch\(|mutate\(|localStorage|sessionStorage/);});

test("provider or malformed 401 is not proof of the application session ending",async()=>{for(const check of [{status:401,json:async()=>({ok:false,code:"OTHER"})},{status:401,json:async()=>{throw Error("not JSON")}}])assert.equal((await confirmedLogout(async()=>response(200,true),async()=>check)).ok,false);});

// The browser's no-referrer policy can serialize the Origin as null on a same-origin POST.
// Keep GET referrers private, send at most the HTTPS origin for logout, and retain server checks.
test("logout POST uses strict-origin without weakening the origin or revocation guard",()=>{
 const w=readFileSync(new URL("../src/lib/workspace.tsx",import.meta.url),"utf8");
 const g=readFileSync(new URL("../../server/security/request-origin.ts",import.meta.url),"utf8");
 assert.ok(w.includes('referrerPolicy:method==="POST"?"strict-origin":"no-referrer"'));
 assert.ok(w.includes('cache:"no-store",credentials:"same-origin",redirect:"error"'));
 assert.ok(g.includes('request.headers.get("origin") === url.origin'));
 assert.ok(g.includes('site === null || site === "same-origin"'));
});
