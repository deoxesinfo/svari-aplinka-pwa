import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
test("admin resource monitor reuses the authorized storage request with manual refresh only",()=>{
 const s=read("src/components/app/JobPhotoGallery.tsx"),part=s.slice(s.indexOf("export function PhotoStorageSummary"));
 assert.match(part,/resourceMonitor&&session.role==="admin"/);
 assert.equal((part.match(/api\("\/api\/workspace\/photos\/storage"/g)||[]).length,1);
 assert.match(part,/useEffect\(\(\)=>\{if\(monitor\)return;const wake/);
 assert.match(part,/disabled=\{pending\}/);
 assert.match(read("src/routes/settings-candidate.tsx"),/applicationView\(session,"storage"\)&&<PhotoStorageSummary resourceMonitor=\{privateAdmin\}/);
});
test("unavailable account analytics are not misrepresented as zero or tenant storage",()=>{
 const s=read("src/components/app/JobPhotoGallery.tsx"),part=s.slice(s.indexOf("export function PhotoStorageSummary"));
 assert.match(part,/Nepasiekiama/);
 assert.match(part,/Analytics prieiga dar nesukonfigūruota/);
 assert.match(part,/nėra mėnesio GB-month apskaita/);
 assert.match(part,/00:00 UTC/);
 assert.match(part,/Free orientyras/);
 assert.doesNotMatch(part,/api.cloudflare.com|Authorization|localStorage|sessionStorage/);
});

test("verified published reference allowances are distinct from unavailable actual account usage",()=>{const s=read("src/components/app/JobPhotoGallery.tsx");const p=s.slice(s.indexOf("export function PhotoStorageSummary"));for(const value of ["5 000 000 / dieną","100 000 / dieną","1 000 000 / mėnesį","10 000 000 / mėnesį","500 / mėnesį","10 GB-month / mėnesį"])assert.ok(p.includes(value));assert.match(p,/ne faktinis sunaudotas arba likęs kiekis/);assert.match(p,/href="https:\/\/dash.cloudflare.com\/" target="_blank" rel="noopener noreferrer"/);});

test("account limits include Workers Builds and never imply unavailable consumption or day comparison",()=>{const p=read("src/components/app/JobPhotoGallery.tsx");assert.match(p,/Workers Builds","3 000 min\. \/ mėnesį/);assert.match(p,/Faktinis paskyros naudojimas, likutis, paskutinio matavimo laikas ir dienų palyginimas: nepasiekiama/);});
