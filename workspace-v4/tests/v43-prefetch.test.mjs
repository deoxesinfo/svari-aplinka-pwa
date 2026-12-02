import test from "node:test";
import assert from "node:assert/strict";
import {galleryPrefetchWindow,fullPhotoCacheKey} from "../src/lib/gallery-prefetch.mjs";
const photos=Array.from({length:6},(_,i)=>({id:String(i),jobId:"job",addressId:"address",mimeType:"image/webp",byteSize:100,trashedAt:null,purgePending:i===2}));
test("prefetch prioritizes selected and neighbors, never pending purge, max three",()=>{
 assert.deepEqual(galleryPrefetchWindow(photos,null).map(p=>p.id),["0","1","3"]);
 assert.deepEqual(galleryPrefetchWindow(photos,photos[3]).map(p=>p.id),["3","4","1"]);
});
test("active and trash cache keys cannot collide",()=>{const p=photos[0];assert.notEqual(fullPhotoCacheKey(p),fullPhotoCacheKey({...p,trashedAt:"2026-12-02"}));assert.notEqual(fullPhotoCacheKey(p),fullPhotoCacheKey({...p,byteSize:101}));});
