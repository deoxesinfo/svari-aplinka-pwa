import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {RESOURCE_REFERENCES,resourceStorageStatus,referenceUsage,mayReadDbFallback,parseDbMeasurement} from "../src/lib/resource-monitor.mjs";
import {resolveResourceDbContext,resourceDbQuery,readResourceDb} from "../server/resource-monitor-d1.mjs";
import {MEDIA_TEST_ORIGIN,MEDIA_PRODUCTION_ORIGIN} from "../server/media-environment.mjs";
import {DatabaseSync} from "node:sqlite";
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
 const meter=s.slice(s.indexOf("function StorageMeter("),s.indexOf("export function PhotoStorageSummary"));
 const r2=meter.slice(meter.indexOf('if(title==="R2 · organizacijos failai")'),meter.indexOf('if(title==="D1 · šios DB dydis")'));
 assert.ok(r2.length>0);
 assert.match(r2,/storageSize\(bytes\)/);
 assert.doesNotMatch(r2,/referenceUsage|progressbar|remaining|percentage|10 GB/);
 assert.match(meter,/if\(title==="D1 · šios DB dydis"\)\{\s*const q=referenceUsage\(bytes,limit\)/);
 assert.match(part,/<StorageMeter title=\{monitor\?"D1 · šios DB dydis":"Duomenų bazė"\} bytes=\{summary\.usage\?\.d1Bytes\} limit=\{500000000\}\/>/);
 assert.match(part,/<StorageMeter title="D1 · šios DB dydis" bytes=\{dbOnly\.d1Bytes\} limit=\{500000000\}\/>/);
 assert.match(part,/<StorageMeter title=\{monitor\?"R2 · organizacijos failai":"Failų saugykla"\} bytes=\{summary\.usage\?\.r2OrganizationBytes\} limit=\{10000000000\} reference\/>/);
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

const id=n=>"10000000-0000-4000-8000-"+String(n).padStart(12,"0"),org=id(1),user=id(2),hash="a".repeat(64),scope={org,userId:user,role:"admin",sessionHash:hash},accessSQL="SELECT userId,organizationId,role FROM test_access WHERE sessionHash=? AND active=1";
const db={prepare(){}},preview={SA_V4_AUTH_ENABLED:"true",SA_V4_ORIGIN:MEDIA_TEST_ORIGIN,SA_V4_STAFF_PREVIEW_ENABLED:"true",SA_V4_MEDIA_PREVIEW_ENABLED:"false",SA_V4_MEDIA_SCHEMA_READY:"false",SA_DB:db,SA_TEST_R2:{}};
const ctx=origin=>({origin,site:"same-origin",headerOrigin:null});
test("D1 metadata fallback requires exact configured isolated environment; disabled media remains disabled",()=>{const c=resolveResourceDbContext(ctx(MEDIA_TEST_ORIGIN),preview);assert.equal(c.environment,"preview");assert.equal(c.db,db);assert.deepEqual(Object.keys(c).sort(),["db","environment"]);for(const delta of [{SA_PHOTOS:{}},{SA_V4_CORE_PRODUCTION_ENABLED:"true"},{SA_V4_STAFF_PRODUCTION_ENABLED:"true"},{SA_V4_MEDIA_PRODUCTION_ENABLED:"true"},{SA_V4_AUTH_ENABLED:"false"},{SA_MEDIA:{}},{SA_V4_ORIGIN:"https://other.invalid"}])assert.equal(resolveResourceDbContext(ctx(MEDIA_TEST_ORIGIN),{...preview,...delta}),null);assert.equal(resolveResourceDbContext({...ctx(MEDIA_TEST_ORIGIN),site:"cross-site"},preview),null);assert.equal(resolveResourceDbContext({...ctx(MEDIA_TEST_ORIGIN),headerOrigin:"https://other.invalid"},preview),null);const prod={SA_V4_AUTH_ENABLED:"true",SA_V4_ORIGIN:MEDIA_PRODUCTION_ORIGIN,SA_V4_CORE_PRODUCTION_ENABLED:"true",SA_DB:db,SA_PHOTOS:{}};assert.equal(resolveResourceDbContext(ctx(MEDIA_PRODUCTION_ORIGIN),prod).environment,"production");assert.equal(resolveResourceDbContext(ctx(MEDIA_PRODUCTION_ORIGIN),{...prod,SA_TEST_R2:{}}),null);});
test("D1 metadata SQL scopes to current admin, organization and unrevoked session",()=>{const sql=new DatabaseSync(":memory:");try{sql.exec("CREATE TABLE test_access(userId TEXT,organizationId TEXT,role TEXT,sessionHash TEXT,active INT)");sql.prepare("INSERT INTO test_access VALUES(?,?,?,?,1)").run(user,org,"admin",hash);const q=resourceDbQuery(scope,accessSQL);assert.equal(sql.prepare(q.sql).get(...q.args).organizationId,org);assert.throws(()=>resourceDbQuery({...scope,role:"worker"},accessSQL));assert.equal(sql.prepare(q.sql).get(...resourceDbQuery({...scope,org:id(3)},accessSQL).args),undefined);sql.exec("UPDATE test_access SET role='manager'");assert.equal(sql.prepare(q.sql).get(...q.args),undefined);sql.exec("UPDATE test_access SET role='admin',active=0");assert.equal(sql.prepare(q.sql).get(...q.args),undefined);}finally{sql.close();}});
test("one scoped SELECT after existing access check gives provider metadata, unknown remains null",async()=>{let calls=0;const context={environment:"preview",db:{prepare(sql){calls++;assert.equal(sql,resourceDbQuery(scope,accessSQL).sql);return {bind:(...args)=>{assert.deepEqual(args,[hash,user,org]);return {all:async()=>({success:true,results:[{organizationId:org}],meta:{size_after:1250000}})}}}}}};assert.equal(parseDbMeasurement(await readResourceDb({context,scope,accessSQL})).d1Bytes,1250000);assert.equal(calls,1);context.db={prepare:()=>({bind:()=>({all:async()=>({success:true,results:[{organizationId:org}],meta:{}})})})};assert.equal(parseDbMeasurement(await readResourceDb({context,scope,accessSQL})).d1Bytes,null);context.db={prepare:()=>({bind:()=>({all:async()=>({success:true,results:[]})})})};await assert.rejects(readResourceDb({context,scope,accessSQL}),/RESOURCE_ACCESS_DENIED/);});
test("fallback only for explicit media/schema disabled, never denied or arbitrary errors",()=>{for(const v of ["MEDIA_DISABLED","MEDIA_SCHEMA_NOT_READY"])assert.equal(mayReadDbFallback(v),true);for(const v of ["MEDIA_ACCESS_DENIED","ORIGIN_DENIED","LOGIN_REQUIRED","MEDIA_STORAGE_UNCONFIRMED",null,undefined])assert.equal(mayReadDbFallback(v),false);const h=read("server/resource-monitor-d1-handler.ts");assert.match(h,/request.method!=="GET"/);assert.match(h,/p.role!=="admin"/);assert.match(h,/dispatch\(ctx,"access"\)/);assert.doesNotMatch(h,/\.run\(|\.put\(|\.delete\(|\.list\(|SA_TEST_R2|SA_PHOTOS/);const p=read("src/components/app/JobPhotoGallery.tsx");assert.equal((p.match(/api\("\/api\/workspace\/resource-monitor-d1"/g)||[]).length,1);assert.match(p,/monitor&&mayReadDbFallback/);});
test("measurement parser validates scope, time and bytes",()=>{const v={ok:true,environment:"preview",d1Bytes:null,measuredAt:"2026-12-11T12:00:00Z"};assert.equal(parseDbMeasurement(v).d1Bytes,null);assert.equal(parseDbMeasurement({...v,d1Bytes:0}).d1Bytes,0);for(const delta of [{d1Bytes:-1},{d1Bytes:"10"},{environment:"unknown"},{measuredAt:"bad"},{d1Bytes:undefined}])assert.throws(()=>parseDbMeasurement({...v,...delta}));});
