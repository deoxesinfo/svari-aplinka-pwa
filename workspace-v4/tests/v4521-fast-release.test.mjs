import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=p=>readFileSync(new URL(p,import.meta.url),"utf8");
test("V4.5.21 responsive slide-over uses confirmed account acknowledgement and accessible empty state",()=>{
 const c=read("../src/components/app/ReleaseBell.tsx");
 assert.match(c,/slide-in-from-bottom/);assert.match(c,/slide-in-from-right/);assert.match(c,/DialogPrimitive\.Content/);
 assert.match(c,/Perskaičiau/);assert.match(c,/Naujų atnaujinimų nėra/);
 assert.ok(c.includes('referrerPolicy:version?"strict-origin":"no-referrer"'));
 assert.ok(c.includes('if(version&&next.some(n=>n.version===version))throw Error("NOTICE_WRITE_UNCONFIRMED")'));
 assert.ok(c.includes('setNotices(next)'));assert.ok(c.includes('inflight.current.abort()'));
 assert.doesNotMatch(c,/localStorage\.|sessionStorage\./);
});
test("routine refresh buttons removed, bounded automatic reads and safety guards retained",()=>{
 const d=read("../src/components/app/Dashboard.tsx"),s=read("../src/routes/settings-candidate.tsx"),a=read("../src/components/app/AdReminderCards.tsx"),m=read("../src/routes/messages-candidate.tsx"),p=read("../src/components/app/JobPhotoGallery.tsx"),core=read("../src/lib/core-data.tsx");
 assert.doesNotMatch(d,/>Atnaujinti<|actions=\{<Button/);assert.doesNotMatch(d,/setInterval\(|fetch\(/);assert.match(d,/useCoreOverview\(\)/);assert.match(d,/<DashboardStats summary=\{overview\?\.summary\}/);assert.match(core,/export function useCoreOverview\(\)/);assert.match(core,/if\(!ctx\?\.data\)throw Error\("CORE_DATA_REQUIRED"\)/);assert.match(core,/setInterval\(\(\)=>\{/);assert.match(core,/},30000\)/);assert.match(core,/!lock.current&&!updateHeld\(\)&&!pendingPhotos\(\)/);assert.match(core,/applicationBackgroundReadAllowed/);
 assert.doesNotMatch(s,/Atnaujinti duomenis/);assert.doesNotMatch(a,/>Atnaujinti priminimų būseną</);assert.doesNotMatch(m,/Atnaujinti gavėjus/);
 assert.match(a,/Taip, atnaujinau/);assert.match(m,/sa-message-updated/);
 assert.doesNotMatch(p,/<RefreshCw\/> Atnaujinti/);assert.match(p,/sa-photos-changed/);
 assert.match(core,/Bandyti dar kartą/);assert.match(core,/fillSchedules/);assert.match(core,/pendingPhotos\(\)/);
});
test("FAST RELEASE preserves approval and scope boundaries",()=>{
 const c=read("../../AGENTS.md");assert.match(c,/FAST RELEASE/);assert.match(c,/PLAN \/ APPROVE \/ EXECUTE \/ VERIFY/);assert.match(c,/D1 schema/);assert.match(c,/automatinio Git diegimo konfigūracijos pakeitimo šiame pakete/);
});
