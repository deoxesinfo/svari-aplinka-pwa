import test from "node:test";
import assert from "node:assert/strict";
import {clampZoom,panBounds,boundPan,swipeDirection,photoInfo} from "../src/lib/photo-viewer-contract.mjs";
test("zoom is finite and bounded 100–500%",()=>{assert.equal(clampZoom(.1),1);assert.equal(clampZoom(7),5);assert.equal(clampZoom(2.75),2.75);assert.equal(clampZoom(NaN),1);});
test("fit and pan preserve ratio without allowing blank edges",()=>{assert.deepEqual(panBounds(300,400,1200,1600,1),{x:0,y:0});assert.deepEqual(panBounds(300,400,1200,1600,5),{x:600,y:800});assert.deepEqual(boundPan(999,-999,{x:600,y:800}),{x:600,y:-800});});
test("swipe switches only at 100%, never during pan or vertical scroll",()=>{assert.equal(swipeDirection(-100,10,1),1);assert.equal(swipeDirection(100,10,1),-1);assert.equal(swipeDirection(-100,10,2),0);assert.equal(swipeDirection(100,90,1),0);assert.equal(swipeDirection(20,0,1),0);});
test("metadata reports stored format and dimensions, not original",()=>{assert.match(photoInfo({mimeType:"image/webp",byteSize:148600,width:1500,height:2000}),/^WebP · 148,6 KB · 1500 × 2000 px$/);assert.match(photoInfo({mimeType:"image/jpeg",byteSize:250000,width:800,height:600}),/^JPEG/);});
