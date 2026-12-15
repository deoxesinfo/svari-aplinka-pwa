import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {coreReadMode} from "../src/lib/core-route-loading.mjs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
test("settings shell and independently authorized storage mount before full snapshot; export still full gate",()=>{
 const s=read("src/routes/settings-candidate.tsx");
 assert.match(s,/SettingsCandidate\(\)\{return <SettingsPage/);
 assert.match(s,/<CoreReadGate embedded required=\{\["addresses","jobs","people"\]\}/);
 assert.match(s,/<PhotoStorageSummary resourceMonitor=\{privateAdmin\}/);
 assert.match(s,/privateAdmin&&<CoreDataGate embedded><AdminDataExport/);
 assert.match(s,/if\(!privateAdmin\|\|exporting\|\|busy\)return/);
 assert.match(s,/if\(!privateAdmin\)return null/);
});
test("photo selection requires verified job/address dependencies and retains independent API authorization",()=>{
 const s=read("src/routes/photos-candidate.tsx"),g=read("src/components/app/PagedPhotoGallery.tsx");
 assert.match(s,/<PageHeader title="Nuotraukos"\/>/);
 assert.match(s,/<PageHeader title="Saugykla"\/><PhotoStorageSummary\/>/);
 assert.match(s,/const source=core\?\.data\?\?core\?\.readParts;const ready=Array.isArray\(source\?\.jobs\)&&Array.isArray\(source\?\.addresses\)/);
 assert.match(s,/jobs=\{ready\?source!\.jobs!:\[\]\} addresses=\{ready\?source!\.addresses!:\[\]\} loading=\{!ready\} captureReady=\{!!core\?\.data\}/);
 assert.match(s,/session.role==="admin"&&\(mutable\?<CoreDataGate embedded><FullPhotoJobs/);
 const selection=read("src/components/app/PhotoJobSelection.tsx");assert.match(selection,/disabled=\{pending>0\|\|loading\}/);assert.match(selection,/!storage&&id==="all"\?<PagedPhotoGallery\/>/);assert.match(selection,/allowCapture=\{!storage&&allowCapture\}/);
 assert.match(s,/const mutable=session.role==="admin"\|\|applicationEdit\(session,"photos"\)&&applicationEdit\(session,"jobs"\)/);assert.match(s,/mutable\?<CoreDataGate embedded><FullPhotoJobs/);assert.match(s,/<CoreReadGate embedded required=\{\["jobs","addresses"\]\}/);
 assert.match(s,/allowCapture=\{captureReady&&applicationEdit\(session,"photos"\)&&applicationEdit\(session,"jobs"\)\}/);
 assert.match(g,/function AdminGallery.*useOptionalCoreData\(\)/);assert.match(g,/canManage=\{!!core\?\.data\}/);assert.match(s,/loading=\{!ready\} captureReady=\{!!core\?\.data\}/);
 assert.equal(coreReadMode({role:"worker"},"/saugykla"),"none");
 assert.equal(coreReadMode({role:"admin"},"/saugykla"),"full");
});
test("automatic schedule maintenance never cancels a useful active read or starts a no-op fill",()=>{
 const s=read("src/lib/core-data.tsx");
 assert.match(s,/busy\|\|queue.size\|\|lock.current\|\|reader.current\|\|autoRunning.current/);
 assert.ok(s.indexOf("if(automatic&&!commands.length)")<s.indexOf("cancelRead();setReadParts({});",s.indexOf("const commands=automatic?")));
 assert.match(s,/if\(!ctx.data\)return <CorePending embedded/);
});
