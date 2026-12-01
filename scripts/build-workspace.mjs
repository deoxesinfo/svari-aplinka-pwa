import {cp,access,readdir,readFile} from "node:fs/promises";
import {resolve} from "node:path";
import {execFileSync} from "node:child_process";
import {createHash} from "node:crypto";
// Only this isolated Preview may resolve the candidate workspace dependencies.
// Production requires a committed reviewed lockfile and separately approved release.
const branch="feat/sa-v4-cloudflare-native-20261201";
if(process.env.CF_PAGES_BRANCH!==branch&&!(process.env.CF_PAGES_BRANCH===undefined&&process.env.SA_WORKSPACE_LOCAL_BUILD==="1"))throw Error("WORKSPACE_PREVIEW_BRANCH_REQUIRED");
const dir=resolve("workspace-v4");
const npm=args=>execFileSync("npm",["--prefix",dir,...args],{stdio:"inherit",env:{...process.env}});
npm(["install","--include=dev","--no-audit","--no-fund"]);
const lock=await readFile(resolve(dir,"package-lock.json"));
console.log("SA V4 WORKSPACE lock SHA256:",createHash("sha256").update(lock).digest("hex"));
npm(["run","build"]);
const out=resolve(dir,"dist");
await access(resolve(out,"index.html"));
const files=await readdir(out);
if(files.some(f=>!["index.html","assets"].includes(f))||!files.includes("assets"))throw Error("WORKSPACE_UNEXPECTED_BUILD_OUTPUT");
await cp(out,resolve("dist/workspace"),{recursive:true});
console.log("SA V4 WORKSPACE candidate compiled; original login assets preserved.");
