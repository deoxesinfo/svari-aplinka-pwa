import test from "node:test";import assert from "node:assert/strict";import {readFileSync} from "node:fs";
import {runAllFill} from "../src/lib/schedule-auto-contract.mjs";import {runFill} from "../src/lib/schedule-fill-contract.mjs";import {parseVersionMarker,reloadDecision} from "../src/lib/pwa-update-contract.mjs";
const read=p=>readFileSync(new URL("../src/"+p,import.meta.url),"utf8");
test("background fill finishes confirmed request, pauses before next and resumes remaining without duplicates",async()=>{
 const commands=Array.from({length:43},(_,i)=>({id:"r"+i,expectedUpdatedAt:"rev"}));let pause=false;const sent=[];
 const send=async c=>{sent.push(c.id);if(sent.length===4)pause=true;return {ok:true,schedule:{id:c.id},generated:1}};
 const signal=new AbortController().signal;
 const first=await runAllFill(commands,send,signal,runFill,()=>pause);assert.deepEqual(first,{processed:4,generated:4,remaining:39});
 pause=false;const second=await runAllFill(commands.slice(first.processed),send,signal,runFill,()=>pause);assert.deepEqual(second,{processed:39,generated:39,remaining:0});assert.equal(new Set(sent).size,43);
});
test("editing before first request performs no mutation; unknown write remains failure",async()=>{
 let sent=0;const commands=[{id:"r"}],signal=new AbortController().signal;
 assert.deepEqual(await runAllFill(commands,async()=>{sent++},signal,runFill,()=>true),{processed:0,generated:0,remaining:1});assert.equal(sent,0);
 await assert.rejects(runAllFill(commands,async()=>({ok:false}),signal,runFill,()=>false),/FILL_UNCONFIRMED/);
});
test("manual and automatic update checks use verified build and never override an active hold, dialog or busy state",()=>{
 const current="a".repeat(64),remote="b".repeat(64),q={current,remote,visible:true,held:false,dirty:false,dialog:false,busy:false};
 assert.deepEqual(parseVersionMarker({buildId:remote,version:"V4.5.44"}),{buildId:remote,version:"V4.5.44"});assert.equal(parseVersionMarker({buildId:"bad"}),null);
 assert.equal(reloadDecision(q),"reload");assert.equal(reloadDecision({...q,dirty:true}),"confirm");assert.equal(reloadDecision({...q,dirty:true,confirmed:true}),"reload");
 for(const field of ["held","dialog","busy"])assert.equal(reloadDecision({...q,[field]:true,confirmed:true}),"wait");assert.equal(reloadDecision({...q,remote:current}),"none");
});
test("dialog dismissal uses local submit lock and preserves opened address revision; background still cannot overlap writes",()=>{
 const forms=read("components/app/forms.tsx"),assignment=read("components/app/WorkAssignmentDialog.tsx"),core=read("lib/core-data.tsx");
 assert.match(forms,/if\(!savingLock.current&&!mediaLock.current\)onOpenChange\(o\)/);assert.match(forms,/if\(busy\|\|savingLock.current\|\|mediaLock.current\|\|original.current&&recordPending\("addresses",original.current.id\)\)return/);assert.match(forms,/expectedUpdatedAt:original.current.updatedAt/);assert.match(forms,/const close=async\(\)=>\{if\(lock.current\)return/);
 assert.match(assignment,/if\(!savingLock.current\)onOpenChange\(o\)/);assert.match(core,/if\(current!==epoch.current\|\|!dataRef.current\|\|pendingPhotos\(\)\|\|lock.current\)throw/);assert.match(core,/await waitForBackgroundFill\(\)/);assert.match(core,/const pauseAuto=\(\)=>queue.size>0/);assert.match(core,/if\(lock.current\|\|queue.size\|\|!data/);assert.match(core,/automatic\?pauseAuto:undefined/);assert.match(core,/autoDone.current.add/);
 assert.match(read("routes/settings-candidate.tsx"),/<PwaUpdateCard\/>/);assert.match(read("components/app/PwaUpdate.tsx"),/cache:"no-store"/);
});
