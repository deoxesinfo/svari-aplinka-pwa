import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {validateAttendanceBatch} from "../src/lib/employee-tabelis.mjs";
import {sameVisitOverlap} from "../src/lib/schedule-conversion.mjs";
const read=p=>readFileSync(new URL(p,import.meta.url),"utf8");
test("range rejects repeated dates and mixed people",()=>{
 const a={personId:"person-a",day:"2026-12-07",code:"A",expectedId:null}, b={...a,day:"2026-12-08"};
 assert.equal(validateAttendanceBatch({commands:[a,b]},"2026-12-18").length,2);
 assert.throws(()=>validateAttendanceBatch({commands:[a,a]},"2026-12-18"));
 assert.throws(()=>validateAttendanceBatch({commands:[a,{...b,personId:"person-b"}]},"2026-12-18"));
});
test("both tables share day rendering and central archive route",()=>{
 for(const p of ["tabelis-candidate.tsx","employee-tabelis-candidate.tsx"])assert.match(read("../src/routes/"+p),/universal-tabelis-day/);
 assert.ok(read("../src/lib/navigation-groups.mjs").includes("/archyvas/adresai"));
 assert.ok(!read("../src/routes/addresses-candidate.tsx").includes("setArchived("));
});
test("distinct services and separate visit times are not duplicates",()=>{
 const a={active:true,address_id:"address",person_id:"worker",recurrence:"once",single_date:"2026-12-23",start_date:"2026-12-23",service_types:["laiptine"],start_time:"09:00"};
 assert.equal(sameVisitOverlap(a,{...a},"2026-12-18"),true);
 assert.equal(sameVisitOverlap(a,{...a,start_time:"10:00"},"2026-12-18"),false);
 assert.equal(sameVisitOverlap(a,{...a,service_types:["teritorija"]},"2026-12-18"),false);
});
