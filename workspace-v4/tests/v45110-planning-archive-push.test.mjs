import test from "node:test";
import assert from "node:assert/strict";
import {isAdminResponsible,isAdminTask,withAdminResponsibility,ADMIN_TASK_ID} from "../src/lib/task-instructions.mjs";
import {matchesJobPerson,jobListBuckets} from "../src/lib/job-list-filter.mjs";
import {enqueueJobCompletion,dispatchJobCompletionPush} from "../server/job-completion-push.mjs";
import {JOB_PHOTO_READ_LIMIT} from "../src/lib/photo-limits.mjs";
test("admin responsibility does not make an assigned worker inspection an admin execution",()=>{
 const instructions=withAdminResponsibility("Pastaba",true);
 const ordinary={type:"laiptine",assignedPersonId:"worker",instructions};
 assert.equal(isAdminResponsible(ordinary),true);
 assert.equal(isAdminTask(ordinary),false);
 assert.equal(matchesJobPerson(ordinary,ADMIN_TASK_ID),true);
 assert.equal(isAdminTask({...ordinary,type:"patikrinimas"}),false);
 assert.equal(withAdminResponsibility(instructions,false),"Pastaba");
});
test("cancelled bucket excludes deleted and restored jobs, independent of missed date",()=>{
 const t="2026-12-27T12:00:00.000Z",day="2026-12-27";
 const cancelled={id:"a",status:"laukia",date:day,archivedAt:t,history:[{at:t,workAction:"cancelled",workDay:day}]};
 const b=jobListBuckets([cancelled,{...cancelled,id:"b",deletedAt:t},{...cancelled,id:"c",archivedAt:null}],day,()=>false,()=>true);
 assert.deepEqual(b.cancelled.map(j=>j.id),["a"]);
 assert.equal(JOB_PHOTO_READ_LIMIT,50);
});
test("invalid event and disabled push perform no database or network access",async()=>{
 const db=new Proxy({}, {get(){throw Error("unexpected access")}});
 assert.equal(await enqueueJobCompletion(db,"wrong","wrong","wrong","wrong"),false);
 await dispatchJobCompletionPush(db,null);
});
