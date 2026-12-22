import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=p=>readFileSync(new URL("../src/"+p,import.meta.url),"utf8");
test("worker completion uses explicit server readback without weakening ordinary background-read guards",()=>{
 const provider=read("lib/core-data.tsx"),dialog=read("components/app/JobDetailDialog.tsx"),completion=read("components/app/WorkerCompletion.tsx");
 assert.match(provider,/const retryLoad=\(\)=>\{if\(applicationBackgroundReadAllowed\(/);
 assert.match(provider,/refreshWorkerCompletion=\(\)=>\{if\(!dataRef\.current\|\|lock\.current\|\|queue\.size>0\|\|pendingPhotos\(\)>0\)return;cancelRead\(\);readSnapshot\(\);\}/);
 assert.ok(dialog.includes("job.canCompleteInspection===true"));
 assert.match(dialog,/item=\{job\} refresh=\{refreshWorkerCompletion\}/);
 assert.match(completion,/v\.item\.completedAt!==v\.item\.updatedAt\)throw Error\("UNCONFIRMED"\)/);
 assert.match(completion,/setUncertain\(true\);setError\("Darbas užbaigtas\./);
 assert.match(completion,/toast\.success\("Darbas užbaigtas"\);refresh\(\)/);
 assert.match(completion,/lock\.current\|\|pendingPhotos\(\)\|\|uncertain/);
});
