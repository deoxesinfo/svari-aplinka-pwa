import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {dayOutcome} from "../src/lib/job-day-outcomes.mjs";
const read=p=>readFileSync(new URL("../src/"+p,import.meta.url),"utf8");
test("jobs uses the canonical occurrence outcome components and existing permission gates",()=>{
 const j=read("routes/jobs-candidate.tsx"),r=read("components/app/JobRow.tsx");
 assert.match(j,/surface="execution"/);
 assert.match(j,/calendarOutcome=\{outcome\}/);
 assert.match(j,/dayOutcome\(j,outcomeDate,today\)/);
 assert.match(r,/applicationJobAction\(session,"status"\)/);
 assert.match(r,/ownProof=.*canCompleteOwn/);
 assert.match(r,/surface!=="execution"&&applicationJobAction\(session,"transfer"\)/);
 assert.match(r,/mutateJobOutcome\(job,/);
});
test("missed occurrence remains visible while the same job continues on the next day",()=>{
 const job={id:"synthetic",date:"2026-12-20",status:"laukia",history:[{workAction:"missed",workDay:"2026-12-20",at:"2026-12-20T12:00:00Z"}]};
 assert.equal(dayOutcome(job,"2026-12-20","2026-12-21"),"missed");
 assert.equal(dayOutcome(job,"2026-12-21","2026-12-21"),"overdue");
});
