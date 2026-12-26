import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createNavigationTrail,NAVIGATION_LIMIT} from "../src/lib/session-navigation.mjs";
import {defaultJobPerson,matchesJobPerson,OWN_PERSON_UNAVAILABLE} from "../src/lib/job-list-filter.mjs";
import {ADMIN_TASK_ID} from "../src/lib/task-instructions.mjs";
const read=p=>readFileSync(new URL("../src/"+p,import.meta.url),"utf8");
const loc=(index,href="/"+index,key="k"+index)=>({href,state:{__TSR_index:index,__TSR_key:key}});
test("current account default is own verified person or administrator, never all when missing",()=>{
 assert.equal(defaultJobPerson({role:"admin"}),ADMIN_TASK_ID);
 for(const role of ["worker","manager"]){assert.equal(defaultJobPerson({role,personId:"person-1"}),"person-1");assert.equal(defaultJobPerson({role}),OWN_PERSON_UNAVAILABLE);}
 assert.equal(matchesJobPerson({assignedPersonId:"person-1"},"person-1"),true);
 assert.equal(matchesJobPerson({managerId:"person-1"},"person-1"),true);
 assert.equal(matchesJobPerson({worker:"Same name"},OWN_PERSON_UNAVAILABLE,"Same name"),false);
 assert.equal(matchesJobPerson({assignedPersonId:"person-2",worker:"Same name"},"person-1","Same name"),false);
 assert.equal(matchesJobPerson({assignedPersonId:"person-2"},""),true);
});
test("history restores exact entry, filter state and scroll; push branches, replace does not add, no previous-session access",()=>{
 const a=loc(8,"/darbai"),b=loc(9,"/kalendorius"),c=loc(10,"/adresai"),h=createNavigationTrail(a);
 assert.equal(h.canBack(),false);assert.equal(h.canForward(),false);
 h.current().values.set("person","person-1");h.current().scroll=170;
 h.visit(b,"PUSH").values.set("day","2026-12-26");h.visit(c,"PUSH");
 assert.equal(h.canBack(),true);assert.equal(h.canForward(),false);
 assert.equal(h.visit(b,"BACK").values.get("day"),"2026-12-26");assert.equal(h.canForward(),true);
 assert.equal(h.visit(a,"BACK").scroll,170);assert.equal(h.current().values.get("person"),"person-1");
 h.visit(b,"FORWARD");h.visit(loc(10,"/nuotraukos","new"),"PUSH");assert.equal(h.canForward(),false);assert.equal(h.size(),3);
 h.visit(loc(10,"/nustatymai","replace"),"REPLACE");assert.equal(h.size(),3);
 h.visit(loc(7,"/external"),"BACK");assert.equal(h.size(),1);assert.equal(h.canBack(),false);
 const fresh=createNavigationTrail(a);assert.equal(fresh.current().values.size,0);
});
test("navigation stores at most thirty entries",()=>{
 const h=createNavigationTrail(loc(0));for(let n=1;n<80;n++)h.visit(loc(n),"PUSH");assert.equal(h.size(),NAVIGATION_LIMIT);assert.equal(h.canBack(),true);
});
test("quick actions reuse canonical photos, notes and completion with no new writer",()=>{
 const row=read("components/app/JobRow.tsx"),quick=read("components/app/JobQuickActions.tsx"),notes=read("components/app/JobNotes.tsx"),details=read("components/app/JobDetailDialog.tsx"),capture=read("components/app/JobPhotoCaptureCandidate.tsx");
 assert.ok(!row.includes('onClick={openExecution}>Darbai</Button>'));
 assert.ok(row.includes('surface==="execution"&&<JobQuickActions'));
 assert.ok(row.includes('markOutcome(false).then'));
 assert.ok(row.includes('<WorkerCompletion'));
 assert.ok(quick.includes('<JobPhotoGallery jobId={job.id} addressId={job.addressId}'));
 assert.ok(quick.includes('disabled={pending>0}'));
 assert.ok(quick.includes('applicationEdit(session,"photos")&&applicationEdit(session,"jobs")'));
 assert.ok(capture.includes('pickerSelection.current={...selection}'));
 assert.ok(notes.includes('action:"comment",id:job.id,expectedUpdatedAt:job.updatedAt'));
 assert.ok(notes.includes('job.comments.length+(job.notes?.trim()?1:0)'));
 assert.ok(details.includes('<JobNotesPanel'));
 assert.ok(quick.includes('<JobNotesPanel'));
 assert.ok(quick.includes('count>0&&'));
 assert.ok(!quick.includes('fetch('));
});
test("navigation uses shared controls, memory only and protects unfinished media",()=>{
 const s=read("lib/session-navigation.tsx"),shell=read("components/app/AppShell.tsx"),head=read("components/app/ui-bits.tsx");
 assert.ok(s.includes('size-[42px]'));assert.ok(s.includes('pendingPhotos()||updateHeld()'));
 assert.ok(!s.includes("localStorage"));assert.ok(!s.includes("sessionStorage"));assert.ok(!s.includes("fetch("));
 assert.ok(head.includes('<SessionHistoryButtons/>'));assert.ok(shell.includes('<SessionNavigationProvider key={session.organization.id+":"+session.user.id}'));
});

test("navigation consumers explicitly import the React module, not the same-basename pure JS module",()=>{
 for(const path of ["components/app/AppShell.tsx","components/app/ui-bits.tsx","routes/jobs-candidate.tsx","routes/calendar-candidate.tsx","routes/addresses-candidate.tsx","routes/people-candidate.tsx","routes/tabelis-candidate.tsx","routes/employee-tabelis-candidate.tsx","routes/inventory-candidate.tsx","routes/analytics-candidate.tsx","routes/history-candidate.tsx","components/app/PhotoJobSelection.tsx","components/app/PagedPhotoGallery.tsx","routes/messages-candidate.tsx"]){
  const source=read(path);assert.ok(source.includes('"@/lib/session-navigation.tsx"'),path);assert.ok(!source.includes('"@/lib/session-navigation"'),path);
 }
});
