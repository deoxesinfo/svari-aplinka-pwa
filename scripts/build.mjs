import {cp,mkdir,rm} from "node:fs/promises";
import {writeAppIcons} from "./app-icons.mjs";
import {resolve} from "node:path";
const out=resolve("dist");
await rm(out,{recursive:true,force:true});
await mkdir(out,{recursive:true});
await cp("site",out,{recursive:true});
await writeAppIcons(out);
console.log("SA V4 P3: dist ready; Pages Functions at repository root.");
