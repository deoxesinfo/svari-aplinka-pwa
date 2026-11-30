import test from "node:test";
import assert from "node:assert/strict";
import {validateDetailPatch} from "../../server/sa-v3-core-edit.ts";
import {evaluateGpsReading,freshGps} from "../../server/security/gps-policy.ts";
const address={street:"Test",city:"Vilnius",latitude:54.7,longitude:25.3,gpsReference:"test|vilnius",gpsLocationConfirmed:true};
const now=new Date("2026-11-30T12:00:00Z");
test("narrow edit rejects lifecycle, identity, assignment and GPS injection",()=>{
 assert.deepEqual(validateDetailPatch("people",{employeeCode:"001",notes:""}),{employeeCode:"001",notes:""});
 for(const [collection,patch] of [["jobs",{status:"atlikta"}],["jobs",{history:[]}],["addresses",{gpsProtectionEnabled:false}],["people",{name:"Renamed"}],["people",{role:"admin"}],["jobs",{}],["jobs",{notes:"a".repeat(5001)}]])assert.equal(validateDetailPatch(collection,patch),null);
});
test("GPS uses server target and time, ignores submitted pass flag",()=>{
 const valid=evaluateGpsReading({latitude:54.7,longitude:25.3,accuracy:10,passed:false,checkedAt:"2099-01-01"},address,50,now);
 assert.equal(valid.passed,true);assert.equal(valid.checkedAt,now.toISOString());
 const far=evaluateGpsReading({latitude:55.7,longitude:25.3,accuracy:10,passed:true},address,50,now);
 assert.equal(far.passed,false);
 assert.equal(evaluateGpsReading({latitude:54.7,longitude:25.3,accuracy:10},{...address,street:"Changed"},50,now),null);
 assert.equal(evaluateGpsReading({latitude:NaN,longitude:25.3,accuracy:10},address,50,now),null);
 assert.equal(evaluateGpsReading({latitude:54.7,longitude:25.3,accuracy:0},address,50,now),null);
 assert.equal(evaluateGpsReading({latitude:54.7,longitude:25.3,accuracy:10},address,10,now),null);
 assert.equal(freshGps(valid,address,now.getTime()+600000),true);
 assert.equal(freshGps(valid,address,now.getTime()+600001),false);
});
