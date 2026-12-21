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
