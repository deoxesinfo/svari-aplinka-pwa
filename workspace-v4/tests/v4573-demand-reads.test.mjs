import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {coreReadMode,cancelCoreReadForRoute} from "../src/lib/core-route-loading.mjs";
import {createReadDemand,createPhotoCountFreshness,PHOTO_COUNT_FRESH_MS} from "../src/lib/read-demand.mjs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
test("non-admin independent pages do not request any core collection; editor routes keep full snapshot",()=>{
 for(const role of ["worker","manager"]){
  const session={role};
  assert.equal(coreReadMode(session,"/"),"overview");
  for(const path of ["/paskyra","/pranesimai","/pakeitimai","/tabelis","/analitika","/saugykla","/inventorius/automobiliai","/inventorius/irankiai","/inventorius/priemones","/inventorius/kuras"])assert.equal(coreReadMode(session,path),"none");
  for(const path of ["/darbai","/darbai/a","/adresai/a","/kalendorius","/darbuotojai","/nuotraukos","/nustatymai","/unknown"])assert.equal(coreReadMode(session,path),"full");
 }
 for(const path of ["/","/pranesimai","/analitika","/tabelis"])assert.equal(coreReadMode({role:"admin"},path),"full");
});
test("photo count subscribers share one read demand, with idempotent unmount",()=>{
 const states=[],d=createReadDemand(v=>states.push(v));
 const a=d.subscribe(),b=d.subscribe(),c=d.subscribe();
 assert.deepEqual(states,[true]);b();b();a();assert.deepEqual(states,[true]);c();assert.deepEqual(states,[true,false]);const e=d.subscribe();e();assert.deepEqual(states,[true,false,true,false]);
});
test("lightweight overview is not promoted into editable core data",()=>{
 const s=read("src/lib/core-data.tsx");
 assert.match(s,/mode==="none"\|\|lock.current\|\|reader.current/);
 assert.match(s,/mode==="overview"\?\["overview",\.\.\.\(applicationView\(session,"people"\)\?\["people"\]:\[\]\)\]:undefined/);
 assert.match(s,/if\(mode==="full"\)\{loadedAt.current=Date.now\(\);setData\(d\)/);
 assert.match(s,/if\(cancelled\)\{cancelRead\(\);setReadParts\(\{\}\);\}/);assert.match(s,/if\(mode==="full"&&!data\)readSnapshot\(\)/);
 assert.match(s,/if\(!ctx\?\.data\)throw Error\("CORE_DATA_REQUIRED"\)/);
});
test("photo count provider keeps server permissions and starts only with mounted consumer",()=>{
 const s=read("src/lib/photo-counts.tsx");
 assert.match(s,/applicationView\(session,"photos"\)/);
 assert.match(s,/applicationSessionKey\(session\)/);
 assert.match(s,/useEffect\(\(\)=>subscribe\?\.\(\),\[subscribe\]\)/);
 assert.match(s,/if\(!active\|\|freshness.current!\.reusable\(Date.now\(\)\)\)return/);
 assert.match(s,/if\(!activeRef.current\)return;timer=/);
 assert.match(s,/c.abort\(\)/);
 assert.match(s,/if\(running.current\)queued.current=true/);
});

test("photo count freshness reuses a complete same-session scan for at most 30 seconds; changes invalidate in-flight results",()=>{
 const f=createPhotoCountFreshness();assert.equal(f.reusable(0),false);
 const first=f.begin();assert.equal(f.accept(first,100),true);
 assert.equal(f.reusable(100),true);assert.equal(f.reusable(100+PHOTO_COUNT_FRESH_MS-1),true);
 assert.equal(f.reusable(100+PHOTO_COUNT_FRESH_MS),false);assert.equal(f.reusable(99),false);
 const beforeChange=f.begin();f.invalidate();assert.equal(f.reusable(101),false);
 assert.equal(f.accept(beforeChange,102),false);
 assert.equal(f.accept(f.begin(),103),true);assert.equal(f.reusable(104),true);
 assert.equal(createPhotoCountFreshness().reusable(104),false);
});

test("route transition cancels only redundant in-flight core reads",()=>{
 for(const mode of ["none","overview","full"])assert.equal(cancelCoreReadForRoute(mode,null),false);
 assert.equal(cancelCoreReadForRoute("none","full"),true);
 assert.equal(cancelCoreReadForRoute("none","overview"),true);
 assert.equal(cancelCoreReadForRoute("overview","full"),true);
 assert.equal(cancelCoreReadForRoute("full","overview"),true);
 assert.equal(cancelCoreReadForRoute("full","full"),false);
 assert.equal(cancelCoreReadForRoute("overview","overview"),false);
});
test("wake uses current retry closure, and aborted generation cannot publish",()=>{
 const s=read("src/lib/core-data.tsx");assert.match(s,/latestRetry.current=retryLoad/);assert.match(s,/latestRetry.current\(\)/);
 assert.match(s,/\+\+readSequence.current;reader.current\?\.abort\(\)/);
 assert.match(s,/seq===readSequence.current&&!c.signal.aborted/);
});
