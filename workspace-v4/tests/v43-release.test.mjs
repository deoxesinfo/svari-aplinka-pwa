import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=p=>readFileSync(new URL(p,import.meta.url),"utf8");
test("settings uses the canonical route, real core data, and protected admin actions",()=>{
 assert.match(read("../src/main.tsx"),/["']\/nustatymai["']:SettingsCandidate/);
 const s=read("../src/routes/settings-candidate.tsx");assert.match(s,/CoreDataGate/);assert.match(s,/privateAdmin=session\.role==="admin"/);assert.match(s,/\{privateAdmin&&<section/);assert.match(s,/applicationView\(session,"history"\)/);assert.match(s,/PhotoStorageSummary/);assert.doesNotMatch(s,/resetDemo|supabase|localStorage|sessionStorage/);
});
test("new upload policy is WebP-only and old binary read retains JPEG support",()=>{
 assert.match(read("../src/lib/process-image.ts"),/webpOnly:true,wasmEncode:encodeWebpWasm/);
 const s=read("../server/upload-media.ts");assert.ok(s.includes('f.type!=="image/webp"||t.type!=="image/webp"'));
 assert.match(read("../server/media-read-r2.mjs"),/image\/jpeg/);
});
test("gallery preload uses bounded verified binary reads and trash scope",()=>{
 const s=read("../src/lib/gallery-full-photos.ts");
 assert.match(s,/blob\.type!==p\.mimeType\|\|blob\.size!==p\.byteSize/);assert.match(s,/img\.decode\(\)/);assert.match(s,/Boolean\(p\.trashedAt\)/);assert.match(s,/URL\.revokeObjectURL/);
 const v=read("../src/components/app/PhotoViewer.tsx");assert.match(v,/disabled=\{!ready\}/);
});
