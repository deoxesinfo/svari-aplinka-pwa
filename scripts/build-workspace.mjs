import {cp,access,readdir,readFile} from "node:fs/promises";
import {resolve} from "node:path";
import {execFileSync} from "node:child_process";
import {inspectWorkspaceLock,lockDigest,lockLogLines} from "./workspace-lock.mjs";
// The one-time lock bootstrap is restricted to the explicitly reviewed maintenance candidate.
// Normal P7 builds require the committed reviewed lock. Existing Preview-only branch gate retained.
const branch="feat/sa-v4-photo-ui";
const bootstrapCandidate=false;
if(process.env.CF_PAGES_BRANCH!==branch&&!(process.env.CF_PAGES_BRANCH===undefined&&process.env.SA_WORKSPACE_LOCAL_BUILD==="1"))throw Error("WORKSPACE_PREVIEW_BRANCH_REQUIRED");
const dir=resolve("workspace-v4"),lockPath=resolve(dir,"package-lock.json");
const manifest=JSON.parse(await readFile(resolve(dir,"package.json"),"utf8"));
const npm=args=>execFileSync("npm",["--prefix",dir,...args],{stdio:"inherit",env:{...process.env}});
const npmFlags=["--include=dev","--no-audit","--no-fund","--registry=https://registry.npmjs.org/"];
let generated=false,lock;
try{lock=await readFile(lockPath);}catch(error){
 if(error?.code!=="ENOENT")throw error;
 if(!bootstrapCandidate||process.env.CF_PAGES_BRANCH!==branch||process.env.CF_PAGES!=="1")throw Error("WORKSPACE_REVIEWED_LOCK_REQUIRED");
 // A clean checkout is mandatory so npm records all platform optional packages.
 try{await access(resolve(dir,"node_modules"));throw Error("WORKSPACE_LOCK_BOOTSTRAP_NOT_CLEAN");}catch(e){if(e?.code!=="ENOENT")throw e;}
 npm(["install","--package-lock-only","--ignore-scripts",...npmFlags]);
 lock=await readFile(lockPath);generated=true;
}
const proof=inspectWorkspaceLock(lock,manifest);
npm(["ci",...npmFlags]);
if(lockDigest(await readFile(lockPath))!==proof.sha256)throw Error("WORKSPACE_LOCK_CHANGED_BY_CI");
console.log("SA V4 WORKSPACE lock SHA256:",proof.sha256);
npm(["run","build"]);
if(lockDigest(await readFile(lockPath))!==proof.sha256)throw Error("WORKSPACE_LOCK_CHANGED_BY_BUILD");
const out=resolve(dir,"dist");
await access(resolve(out,"index.html"));
const files=await readdir(out);
if(files.some(f=>!["index.html","assets"].includes(f))||!files.includes("assets"))throw Error("WORKSPACE_UNEXPECTED_BUILD_OUTPUT");
await cp(out,resolve("dist/workspace"),{recursive:true});
if(generated)for(const line of lockLogLines(lock,manifest))console.log(line);
console.log("SA V4 WORKSPACE candidate compiled; original login assets preserved.");
