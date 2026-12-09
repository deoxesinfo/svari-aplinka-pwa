import test from "node:test";import assert from "node:assert/strict";import {readFileSync} from "node:fs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
test("admin and staff share calendar grid and statistics, with scoped outcomes",()=>{
 const a=read("src/routes/calendar-candidate.tsx"),s=read("src/routes/staff-candidate.tsx"),g=read("src/components/app/SharedCalendarPresentation.tsx");
 for(const source of [a,s])for(const marker of ["<CalendarDateGrid","<SummaryStat","<TypeTotals","calendarRange(day,mode)"])assert.ok(source.includes(marker),marker);
 assert.ok(g.includes("<TypeStrip"));assert.ok(g.includes("aria-current="));assert.ok(s.includes('d===today?list.filter(j=>j.todayOutcome==="overdue").length:0'));assert.ok(s.includes("Visa neatliktų darbų istorija čia nerodoma."));
 assert.ok(a.includes("outcomeJobs(filteredJobs,day,today)"));
});
test("shared photo selector preserves admin storage and requires edit grants for scoped capture",()=>{
 const a=read("src/routes/photos-candidate.tsx"),s=read("src/routes/staff-candidate.tsx"),p=read("src/components/app/PhotoJobSelection.tsx");
 assert.ok(a.includes("<PhotoJobSelection jobs={available} storage={storage}"));assert.ok(s.includes("<PhotoJobSelection jobs={allItems}"));
 assert.ok(s.includes('allowCapture={session.permissions.photos==="edit"&&session.permissions.jobs==="edit"}'));
 assert.ok(s.includes('if(plan.module==="photos")return; // Gallery refreshes'));assert.ok(p.includes("disabled={pending>0||loading}"));
 assert.ok(p.includes("allowCapture={!storage&&allowCapture}"));assert.ok(p.includes("initialTrash={storage}"));assert.ok(p.includes("<PagedPhotoGallery/>"));
 assert.ok(!s.includes("CoreDataGate"));assert.ok(!s.includes("storage={true}"));
});
