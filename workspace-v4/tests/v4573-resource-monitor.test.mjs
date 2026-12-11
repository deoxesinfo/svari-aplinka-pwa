import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {RESOURCE_REFERENCES,resourceStorageStatus,referenceUsage} from "../src/lib/resource-monitor.mjs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
test("admin resource monitor reuses the authorized storage request with manual refresh only",()=>{
 const s=read("src/components/app/JobPhotoGallery.tsx"),part=s.slice(s.indexOf("export function PhotoStorageSummary"));
 assert.match(part,/resourceMonitor&&session.role==="admin"/);
 assert.equal((part.match(/api\("\/api\/workspace\/photos\/storage"/g)||[]).length,1);
 assert.match(part,/useEffect\(\(\)=>\{if\(monitor\)return;const wake/);
 assert.match(part,/disabled=\{pending\}/);
 assert.match(read("src/routes/settings-candidate.tsx"),/applicationView\(session,"storage"\)&&<PhotoStorageSummary resourceMonitor=\{privateAdmin\}/);
});
test("account analytics unknown is not a zero or an organization size",()=>{
 const s=read("src/components/app/JobPhotoGallery.tsx"),part=s.slice(s.indexOf("export function PhotoStorageSummary"));
 assert.match(part,/Nepasiekiama · faktinė paskyros statistika/);
 assert.match(part,/Analytics prieiga dar nesukonfigūruota/);
 assert.match(part,/nėra mėnesio GB-month apskaita/);
 assert.match(part,/00:00 UTC/);
 assert.match(part,/Free orientyras/);
 assert.match(part,/ne faktinis sunaudotas arba likęs kiekis/);
 assert.match(part,/href="https:\/\/dash.cloudflare.com\/" target="_blank" rel="noopener noreferrer"/);
 assert.doesNotMatch(part,/api.cloudflare.com|Authorization|localStorage|sessionStorage/);
 assert.match(part,/referenceUsage\(summary.usage\?\.d1Bytes,500000000\)/);
 assert.doesNotMatch(part,/referenceUsage\(summary.usage\?\.r2OrganizationBytes/);
});
test("nine distinct public reference limits, not live account measurements",()=>{
 assert.equal(RESOURCE_REFERENCES.length,9);assert.equal(new Set(RESOURCE_REFERENCES.map(r=>r.label)).size,9);
 for(const value of ["5 000 000 / dieną","100 000 / dieną","1 000 000 / mėnesį","10 000 000 / mėnesį","500 / mėnesį","10 GB-month / mėnesį","3 000 min. / mėnesį","5 GB / paskyrai"])assert.ok(RESOURCE_REFERENCES.some(r=>r.limit===value));
 assert.equal(RESOURCE_REFERENCES.filter(r=>r.period==="day").length,3);assert.equal(RESOURCE_REFERENCES.filter(r=>r.period==="month").length,5);
 assert.ok(RESOURCE_REFERENCES.every(r=>Object.keys(r).sort().join(",")==="label,limit,period"));
});
test("reference usage rejects unknown and invalid measurements; handles zero and over-limit",()=>{
 for(const bad of [null,undefined,-1,NaN,Infinity,"100",1.5])assert.equal(referenceUsage(bad,500000000),null);
 for(const bad of [0,-1,null,Infinity])assert.equal(referenceUsage(100,bad),null);
 assert.deepEqual(referenceUsage(0,100),{percentage:0,bar:0,remaining:100});
 assert.deepEqual(referenceUsage(25,100),{percentage:25,bar:25,remaining:75});
 assert.deepEqual(referenceUsage(125,100),{percentage:125,bar:100,remaining:0});
});
test("disabled media and missing schema are explicit, not generalized failure or data loss",()=>{
 assert.match(resourceStorageStatus("MEDIA_DISABLED"),/išjungta arba neparengta/);
 assert.match(resourceStorageStatus("MEDIA_SCHEMA_NOT_READY"),/schema.*neparengta/);
 assert.match(resourceStorageStatus("MEDIA_ACCESS_DENIED"),/prieiga nepatvirtinta/);
 assert.match(resourceStorageStatus("ORIGIN_DENIED"),/prieiga nepatvirtinta/);
 assert.match(resourceStorageStatus("LOGIN_REQUIRED"),/sesija nepatvirtinta/);
 assert.doesNotMatch(resourceStorageStatus("secret arbitrary string"),/secret arbitrary string/);
 const p=read("src/components/app/JobPhotoGallery.tsx");assert.match(p,/setSummary\(null\);setError\(monitor\?resourceStorageStatus\(e\?\.message\)/);
});
