import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {inspectWorkspaceLock,lockDigest} from "../../scripts/workspace-lock.mjs";
const manifest={name:"synthetic",dependencies:{a:"1.0.0"},devDependencies:{"@babel/core":"7.29.7"},overrides:{"@babel/core":"7.29.7"}};
const entry=(name,version)=>({version,resolved:"https://registry.npmjs.org/"+name+"/-/test-"+version+".tgz",integrity:"sha512-AAAA"});
const lock={name:manifest.name,lockfileVersion:3,packages:{"":{name:manifest.name,dependencies:manifest.dependencies,devDependencies:manifest.devDependencies},"node_modules/a":entry("a","1.0.0"),"node_modules/@babel/core":entry("@babel/core","7.29.7")}};
const bytes=x=>Buffer.from(JSON.stringify(x));
test("lock validation and digest are exact",()=>{
 const b=bytes(lock),p=inspectWorkspaceLock(b,manifest);
 assert.equal(p.packageCount,2);assert.equal(p.sha256,lockDigest(b));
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
test("normal build uses npm ci and requires the committed lock without a generator",()=>{
 const s=readFileSync(new URL("../../scripts/build-workspace.mjs",import.meta.url),"utf8");
 assert.ok(s.includes('npm(["ci",...npmFlags])'));
 assert.ok(s.includes("const lock=await readFile(lockPath)"));
 assert.doesNotMatch(s,/bootstrapCandidate|package-lock-only|lockLogLines/);
 assert.match(s,/WORKSPACE_LOCK_CHANGED_BY_CI/);assert.match(s,/WORKSPACE_LOCK_CHANGED_BY_BUILD/);
 const p=JSON.parse(readFileSync(new URL("../package.json",import.meta.url),"utf8"));
 const b=readFileSync(new URL("../package-lock.json",import.meta.url));
 assert.equal(inspectWorkspaceLock(b,p).sha256,"eddc24c10f90979169c5479524e62739bc812069953709623d54a2d1c5c8c277");
});

const bundledParent="node_modules/@tailwindcss/oxide-wasm32-wasi";
const bundledChild=bundledParent+"/node_modules/@emnapi/core";
function bundleFixture(){
 const l=structuredClone(lock);
 l.packages[bundledParent]={...entry("@tailwindcss/oxide-wasm32-wasi","4.2.2"),bundleDependencies:["@emnapi/core"],dependencies:{"@emnapi/core":"^1.8.1"},optional:true};
 l.packages[bundledChild]={version:"1.8.1",inBundle:true,optional:true};
 return l;
}
test("accept declared inBundle child of an independently checked archive without own metadata",()=>{
 const l=bundleFixture();assert.equal(inspectWorkspaceLock(bytes(l),manifest).packageCount,4);
 const reversed={...l,packages:Object.fromEntries(Object.entries(l.packages).reverse())};
 assert.equal(inspectWorkspaceLock(bytes(reversed),manifest).packageCount,4);
});
test("reject undeclared, unverified, standalone or externally sourced bundle children",()=>{
 for(const patch of [
  l=>{delete l.packages[bundledParent]},
  l=>{delete l.packages[bundledParent].integrity},
  l=>{l.packages[bundledParent].resolved="https://example.invalid/a.tgz"},
  l=>{l.packages[bundledParent].bundleDependencies=[]},
  l=>{l.packages[bundledParent].dependencies={}},
  l=>{l.packages[bundledParent].inBundle=true},
  l=>{l.packages[bundledChild].inBundle=false},
  l=>{l.packages[bundledChild].resolved="https://example.invalid/a.tgz"},
  l=>{l.packages[bundledChild].integrity="sha512-AAAA"},
  l=>{l.packages[bundledChild].link=true},
  l=>{l.packages[bundledChild].version="file:../other"},
  l=>{l.packages["node_modules/orphan"]={version:"1.0.0",inBundle:true}},
  l=>{l.packages[bundledParent+"/node_modules/../node_modules/evil"]={version:"1.0.0",inBundle:true}},
 ]){const l=bundleFixture();patch(l);assert.throws(()=>inspectWorkspaceLock(bytes(l),manifest));}
});
