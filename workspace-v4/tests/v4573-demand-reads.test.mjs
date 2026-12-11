import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {coreReadMode} from "../src/lib/core-route-loading.mjs";
import {createReadDemand} from "../src/lib/read-demand.mjs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
test("non-admin independent pages do not request any core collection; editor routes keep full snapshot",()=>{
 for(const role of ["worker","manager"]){
  const session={role};
  assert.equal(coreReadMode(session,"/"),"overview");
  for(const path of ["/paskyra","/pranesimai","/pakeitimai","/tabelis","/analitika","/inventorius/automobiliai","/inventorius/irankiai","/inventorius/priemones","/inventorius/kuras"])assert.equal(coreReadMode(session,path),"none");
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
 assert.match(s,/mode==="overview"\?\["overview"\]:undefined/);
 assert.match(s,/if\(mode==="full"\)\{loadedAt.current=Date.now\(\);setData\(d\)/);
 assert.match(s,/if\(mode==="full"&&!data\)\{if\(readerMode.current==="overview"\)cancelRead\(\);readSnapshot\(\);\}/);
 assert.match(s,/if\(!ctx\?\.data\)throw Error\("CORE_DATA_REQUIRED"\)/);
});
test("photo count provider keeps server permissions and starts only with mounted consumer",()=>{
 const s=read("src/lib/photo-counts.tsx");
 assert.match(s,/applicationView\(session,"photos"\)/);
 assert.match(s,/applicationSessionKey\(session\)/);
 assert.match(s,/useEffect\(\(\)=>subscribe\?\.\(\),\[subscribe\]\)/);
 assert.match(s,/if\(!active\)\{setCounts\(null\);return;\}/);
 assert.match(s,/if\(!active\)return;let timer/);
 assert.match(s,/c.abort\(\)/);
 assert.match(s,/if\(running.current\)queued.current=true/);
});
