import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {inspectWorkspaceLock,lockDigest,lockLogLines} from "../../scripts/workspace-lock.mjs";
const manifest={name:"synthetic",dependencies:{a:"1.0.0"},devDependencies:{"@babel/core":"7.29.7"},overrides:{"@babel/core":"7.29.7"}};
const entry=(name,version)=>({version,resolved:"https://registry.npmjs.org/"+name+"/-/test-"+version+".tgz",integrity:"sha512-AAAA"});
const lock={name:manifest.name,lockfileVersion:3,packages:{"":{name:manifest.name,dependencies:manifest.dependencies,devDependencies:manifest.devDependencies},"node_modules/a":entry("a","1.0.0"),"node_modules/@babel/core":entry("@babel/core","7.29.7")}};
const bytes=x=>Buffer.from(JSON.stringify(x));
test("lock validation and export are exact and round-trip byte for byte",()=>{
 const b=bytes(lock),p=inspectWorkspaceLock(b,manifest),lines=lockLogLines(b,manifest);
 assert.equal(p.packageCount,2);assert.equal(p.sha256,lockDigest(b));
 assert.equal(lines[0],`SA_LOCK_BEGIN ${p.sha256} ${b.length} 1`);
 assert.deepEqual(Buffer.from(lines[1].split(" ")[2],"base64"),b);assert.equal(lines.at(-1),`SA_LOCK_END ${p.sha256}`);
});
test("reject altered root manifest, direct version, override, missing integrity and foreign registry",()=>{
 for(const patch of [x=>{x.packages[""].dependencies={a:"2.0.0"}},x=>{x.packages["node_modules/a"].version="2.0.0"},x=>{x.packages["node_modules/@babel/core"].version="7.29.17"},x=>{delete x.packages["node_modules/a"].integrity},x=>{x.packages["node_modules/a"].resolved="https://example.invalid/a.tgz"},x=>{x.packages["node_modules/a"].resolved="https://user:pass@registry.npmjs.org/a.tgz"},x=>{x.packages["node_modules/a"].link=true},x=>{x.lockfileVersion=2}]){
  const copy=structuredClone(lock);patch(copy);assert.throws(()=>inspectWorkspaceLock(bytes(copy),manifest));
 }
});
test("workspace manifest preserves exact direct versions and fixes the reviewed Babel cohort",()=>{
 const p=JSON.parse(readFileSync(new URL("../package.json",import.meta.url),"utf8"));
 assert.equal(p.devDependencies["@vitejs/plugin-react"],"5.2.0");assert.equal(p.devDependencies.vite,"8.1.5");
 for(const n of ["core","code-frame","parser","traverse","types","generator","template","helpers"])assert.equal(p.overrides["@babel/"+n],"7.29.7");
});
test("normal build uses npm ci and fails closed before any unapproved lock generation",()=>{
 const s=readFileSync(new URL("../../scripts/build-workspace.mjs",import.meta.url),"utf8");
 assert.match(s,/npm\(\["ci",\.\.\.npmFlags\]\)/);
 assert.match(s,/!bootstrapCandidate\|\|process\.env\.CF_PAGES_BRANCH!==branch\|\|process\.env\.CF_PAGES!=="1"/);
 assert.match(s,/WORKSPACE_LOCK_CHANGED_BY_CI/);assert.match(s,/WORKSPACE_LOCK_CHANGED_BY_BUILD/);
});
