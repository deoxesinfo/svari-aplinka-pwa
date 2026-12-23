import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=p=>readFileSync(new URL(p,import.meta.url),"utf8");
test("shared stairwell pill preserves other service colors",()=>{
 const s=read("../src/components/app/ui-bits.tsx");
 assert.match(s,/laiptine:\{backgroundColor:"#FEF3C7",color:"#92400E"\}/);
 assert.match(s,/teritorija:\{backgroundColor:"#D5EAF6",color:"#124A68"\}/);
 assert.match(s,/abu:\{backgroundColor:"#EADDF5",color:"#602B80"\}/);
});
test("assignment row reserves a flexible address column and wraps controls",()=>{
 const s=read("../src/components/app/EmployeeAssignments.tsx");
 assert.ok(s.includes("grid-cols-[auto_minmax(0,1fr)]"));
 assert.ok(s.includes("lg:grid-cols-[auto_minmax(0,1fr)_auto]"));
 assert.ok(s.includes("col-span-2 flex flex-wrap"));
 assert.ok(s.includes("col-span-full min-w-0"));
});

test("V4.5.99 exact isolated TEST branch is admitted without widening build guard",()=>{
 const s=read("../../scripts/build-workspace.mjs");
 const match=s.match(/const branches=new Set\((\[[^\r\n]*\])\);/);
 assert.ok(match);const branches=JSON.parse(match[1]);
 for(const name of ["release/sa-v4-5-99-stability","release/sa-v4-5-98-tabelis-limit","main"])assert.ok(branches.includes(name));
 assert.ok(!branches.includes("release/sa-v4-5-99-unknown"));
 assert.ok(branches.every(name=>!name.includes("*")));
 assert.ok(s.includes("branches.has(process.env.CF_PAGES_BRANCH)"));
 assert.ok(s.includes('throw Error("WORKSPACE_PREVIEW_BRANCH_REQUIRED")'));
});

test("address timesheet keeps clickable historical cells without a visible plus",()=>{
 const s=read("../src/routes/tabelis-candidate.tsx");
 assert.ok(s.includes("canManual&&d<today&&!r.person.unresolved"));
 assert.ok(s.includes("universal-tabelis-day"));
 assert.ok(s.includes("Įvesti atliktą darbą"));
 assert.ok(!s.includes('!events.length&&<span className="text-muted-foreground">+</span>'));
});
test("calendar completion is direct while missed and GPS gates remain independent",()=>{
 const row=read("../src/components/app/JobRow.tsx"),detail=read("../src/components/app/JobDetailDialog.tsx");
 assert.ok(row.includes("canCompleteOnDay(job,inspectionDate,today)"));
 assert.ok(row.includes("missedDisabled={!actionable}"));
 assert.ok(row.includes("completedEntranceNumbers:numbers"));
 assert.ok(row.includes("territoryCompleted:true"));
 assert.ok(row.includes('if(!missed&&(ownProof||inspectionProof))return;'));
 assert.match(row,/renderAction=\{\(\{complete,disabled,busy,needsGps\}\)=>[\s\S]*?complete=\{complete\}/);
 assert.match(row,/if\(!await ask\(\{title:"Atšaukti darbą\?"/);
 assert.ok(row.includes("job.gpsRequired===true"));
 assert.ok(detail.includes("mutateJobOutcome(job,"));
 assert.match(detail,/if\(status==="atlikta"\)await mutateJobOutcome\(job,[\s\S]*?if\(status==="atlikta"\)onClose\(\)/);
 assert.ok(!detail.includes("finishOpen"));
 assert.ok(detail.includes("Nepasirinktos laiptinės arba teritorija bus apskaitytos kaip neatliktos."));
});
