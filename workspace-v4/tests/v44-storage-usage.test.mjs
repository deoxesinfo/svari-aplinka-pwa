import test from "node:test";
import assert from "node:assert/strict";
import {databaseSize,scopedR2Usage} from "../server/storage-usage.mjs";
const prefix="sa-v3-prod/10000000-0000-4000-8000-000000000001/";
test("D1 size is reported only from valid provider metadata",()=>{assert.equal(databaseSize({size_after:12345}),12345);assert.equal(databaseSize({}),null);assert.equal(databaseSize({size_after:-1}),null);});
test("R2 exact tenant prefix and complete bounded pagination",async()=>{const r=await scopedR2Usage({list:async o=>{assert.equal(o.prefix,prefix);return o.cursor?{objects:[{key:prefix+"b",size:5}],truncated:false}:{objects:[{key:prefix+"a",size:9}],truncated:true,cursor:"next"};}},prefix);assert.deepEqual(r,{bytes:14,objects:2});});
test("R2 unknown on truncated, foreign, invalid, duplicate or failed reads",async()=>{for(const r of [{objects:[{key:prefix+"a",size:9}],truncated:true,cursor:"next"},{objects:[{key:"other/a",size:9}],truncated:false},{objects:[{key:prefix+"a",size:-1}],truncated:false},{objects:[{key:prefix+"a",size:9},{key:prefix+"a",size:9}],truncated:false}])assert.equal(await scopedR2Usage({list:async()=>r},prefix,1),null);assert.equal(await scopedR2Usage({list:async()=>{throw Error("x")}},prefix),null);});
