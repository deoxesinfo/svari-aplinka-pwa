import {cp,mkdir,rm} from "node:fs/promises";
import {resolve} from "node:path";
const out=resolve("dist");
await rm(out,{recursive:true,force:true});
await mkdir(out,{recursive:true});
await cp("site",out,{recursive:true});
console.log("SA V4 P3: dist ready; Pages Functions at repository root.");
