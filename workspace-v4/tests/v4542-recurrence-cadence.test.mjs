import test from "node:test";import assert from "node:assert/strict";
import {normalizeCadence,cadenceDates} from "../src/lib/recurrence-cadence.mjs";
test("biweekly calendar weeks preserve anchor, weekday selections and year boundary",()=>{
 const r={kind:"biweekly",anchorDate:"2026-12-09",weekdays:[1,3]};
 assert.deepEqual(cadenceDates(r,"2026-12-01","2027-01-10"),["2026-12-09","2026-12-21","2026-12-23","2027-01-04","2027-01-06"]);
 assert.deepEqual(cadenceDates(r,"2026-12-10","2026-12-20"),[]);
});
test("monthly cadence clamps 31 to actual last day, leap years and no dates before anchor",()=>{
 const r={kind:"monthly",anchorDate:"2027-01-15",monthDay:31};
 assert.deepEqual(cadenceDates(r,"2027-01-01","2027-04-30"),["2027-01-31","2027-02-28","2027-03-31","2027-04-30"]);
 assert.deepEqual(cadenceDates({...r,anchorDate:"2028-02-01"},"2028-02-01","2028-02-29"),["2028-02-29"]);
});
test("reject invalid date, month day, duplicate weekdays and oversize range",()=>{
 assert.throws(()=>normalizeCadence({kind:"weekly",anchorDate:"2026-02-30",weekdays:[1]}));
 assert.throws(()=>normalizeCadence({kind:"monthly",anchorDate:"2026-12-08",monthDay:32}));
 assert.throws(()=>normalizeCadence({kind:"biweekly",anchorDate:"2026-12-08",weekdays:[1,1]}));
 assert.throws(()=>cadenceDates({kind:"weekly",anchorDate:"2026-12-08",weekdays:[1]},"2026-12-08","2028-12-08"));
});
