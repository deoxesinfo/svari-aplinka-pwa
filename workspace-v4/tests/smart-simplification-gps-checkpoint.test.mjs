import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {GPS_HELP,gpsHelpCode} from "../src/lib/object-gps-flow.mjs";
const read=p=>readFileSync(new URL("../src/components/app/"+p,import.meta.url),"utf8");
test("a known GPS-protected job requests fresh location on the first completion attempt",()=>{
 const c=read("WorkerCompletion.tsx"),d=read("JobDetailDialog.tsx");
 assert.match(c,/const needsGps=gpsRequired\|\|gps/);
 assert.match(c,/position=needsGps\?await currentLocation\(\):null/);
 assert.match(d,/gpsRequired=\{address\?address.gpsProtectionEnabled===true:job.gpsRequired===true\}/);
 assert.match(c,/GPS_OBJECT_PIN_REQUIRED/);
 assert.match(c,/GPS_HELP\[gpsHelpCode\(v.code\)\]/);
});
test("GPS policy errors have different actionable user feedback",()=>{
 assert.notEqual(GPS_HELP[gpsHelpCode("GPS_OBJECT_PIN_REQUIRED")],GPS_HELP[gpsHelpCode("GPS_OUTSIDE_RADIUS")]);
 assert.notEqual(GPS_HELP[gpsHelpCode("GPS_ACCURACY_LOW")],GPS_HELP[gpsHelpCode("GPS_PERMISSION_DENIED")]);
});

test("OSM requests identify this application without changing global referrer or GPS protections",()=>{
 const p=read("AddressLocationPicker.tsx");
 const g=readFileSync(new URL("../src/lib/geocode-address.ts",import.meta.url),"utf8");
 const h=readFileSync(new URL("../../site/_headers",import.meta.url),"utf8");
 assert.match(p,/L\.tileLayer\("https:\/\/tile\.openstreetmap\.org\/\{z\}\/\{x\}\/\{y\}\.png",\{[\s\S]*?referrerPolicy:"strict-origin"/);
 assert.match(p,/\.on\("tileerror"/);
 assert.match(p,/Patvirtinti namo vietą/);
 assert.match(p,/gpsLocationConfirmed:false,gpsReference:""/);
 assert.match(g,/referrerPolicy:"strict-origin",signal:AbortSignal\.timeout\(12000\)\}\);\s*if\(!res\.ok\)throw Error\("OpenStreetMap paieška nepasiekiama"\)/);
 assert.match(h,/Referrer-Policy: no-referrer/);
});
