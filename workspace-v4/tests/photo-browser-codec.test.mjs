import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {imageInputAllowed,withDecodedPhoto,encodeCanvas,photoPreparationMessage,stripCanvasMetadata} from '../src/lib/photo-browser-codec.mjs';
import {inspectImage} from '../src/lib/photo-format.mjs';
function webp(w=10,h=10){const b=new Uint8Array(30),v=new DataView(b.buffer);for(const [i,s] of [[0,"RIFF"],[8,"WEBP"],[12,"VP8L"]])for(let n=0;n<s.length;n++)b[i+n]=s.charCodeAt(n);v.setUint32(4,22,true);v.setUint32(16,10,true);b[20]=47;v.setUint32(21,(w-1)|((h-1)<<14),true);return new Blob([b],{type:"image/webp"});}
function jpeg(){return new Blob([new Uint8Array([255,216,255,192,0,11,8,0,10,0,10,1,1,17,0,255,218,0,8,1,1,0,0,63,0,42,255,217])],{type:"image/jpeg"});}
const file={size:200,type:"image/heic",name:"IMG.HEIC"};
const data=async b=>"data:"+b.type+";base64,"+Buffer.from(await b.arrayBuffer()).toString("base64");
test("native HEIC and iPhone camera MIME variants allowed, oversized inputs denied",()=>{assert.equal(imageInputAllowed(file),true);assert.equal(imageInputAllowed({...file,type:"application/octet-stream"}),true);assert.equal(imageInputAllowed({...file,type:"application/octet-stream",name:"x.exe"}),false);assert.equal(imageInputAllowed({...file,size:31457281}),false);});
test("decode failure falls back to another browser decoder",async()=>{let closed=0;assert.equal(await withDecodedPhoto(file,[async()=>{throw Error("native failed")},async()=>({close:()=>closed++})],async()=>123),123);assert.equal(closed,1);});
test("render failure retries alternate decoder and closes both resources",async()=>{let closed=0;const decoders=[1,2].map(n=>async()=>({n,close:()=>closed++}));assert.equal(await withDecodedPhoto(file,decoders,async s=>{if(s.n===1)throw Error("render failed");return s.n}),2);assert.equal(closed,2);});
test("specific decode and encode errors do not claim upload",async()=>{await assert.rejects(withDecodedPhoto(file,[async()=>{throw Error("private")}],async()=>0),/PHOTO_DECODE_FAILED/);await assert.rejects(withDecodedPhoto(file,[async()=>({})],async()=>{throw Error("private")}),/PHOTO_ENCODE_FAILED/);assert.doesNotMatch(photoPreparationMessage("private"),/private/);});
test("WebP preferred over JPEG",async()=>{const c={width:10,height:10,toBlob:(cb,m)=>cb(m==="image/webp"?webp():jpeg())};assert.equal((await encodeCanvas(c,[.8],"full")).type,"image/webp");});
test("iOS null toBlob can use verified WebP data URL",async()=>{const url=await data(webp());const c={width:10,height:10,toBlob:cb=>cb(null),toDataURL:()=>url};assert.equal((await encodeCanvas(c,[.8],"full")).type,"image/webp");});
test("unsupported WebP encoder falls back only to verified JPEG",async()=>{const c={width:10,height:10,toBlob:(cb,m)=>cb(m==="image/webp"?new Blob(["png"],{type:"image/png"}):jpeg()),toDataURL:()=>"data:image/png;base64,AAAA"};assert.equal((await encodeCanvas(c,[.8],"full")).type,"image/jpeg");});
test("wrong dimensions and original unverified bytes are rejected",async()=>{const c={width:11,height:10,toBlob:cb=>cb(webp()),toDataURL:()=>"data:image/png;base64,AAAA"};await assert.rejects(encodeCanvas(c,[.8],"full"),/PHOTO_ENCODE_FAILED/);});
test("blob image decoding permitted only inside workspace; script CSP stays strict",()=>{const h=readFileSync(new URL("../../site/_headers",import.meta.url),"utf8");const [root,workspace]=h.split("/workspace/*");assert.doesNotMatch(root,/blob:/);assert.match(workspace,/img-src 'self' blob: data:/);assert.match(workspace,/script-src 'self' 'wasm-unsafe-eval'; style-src 'self';/);assert.doesNotMatch(root,/wasm-unsafe-eval/);assert.doesNotMatch(workspace,/script-src[^;]*'unsafe-eval'/);assert.doesNotMatch(workspace,/script-src[^;]*blob:/);});

// Real 10x10 synthetic Skia canvas output, including generated ICCP and EXIF blocks.
const encodedWithExif="UklGRlQCAABXRUJQVlA4WAoAAAAoAAAACQAACQAASUNDUMgBAAAAAAHIAAAAAAQwAABtbnRyUkdCIFhZWiAH4AABAAEAAAAAAABhY3NwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQAA9tYAAQAAAADTLQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAlkZXNjAAAA8AAAACRyWFlaAAABFAAAABRnWFlaAAABKAAAABRiWFlaAAABPAAAABR3dHB0AAABUAAAABRyVFJDAAABZAAAAChnVFJDAAABZAAAAChiVFJDAAABZAAAAChjcHJ0AAABjAAAADxtbHVjAAAAAAAAAAEAAAAMZW5VUwAAAAgAAAAcAHMAUgBHAEJYWVogAAAAAAAAb6IAADj1AAADkFhZWiAAAAAAAABimQAAt4UAABjaWFlaIAAAAAAAACSgAAAPhAAAts9YWVogAAAAAAAA9tYAAQAAAADTLXBhcmEAAAAAAAQAAAACZmYAAPKnAAANWQAAE9AAAApbAAAAAAAAAABtbHVjAAAAAAAAAAEAAAAMZW5VUwAAACAAAAAcAEcAbwBvAGcAbABlACAASQBuAGMALgAgADIAMAAxADZWUDggJgAAAHABAJ0BKgoACgABQCYloAJ0AXUAAP72EuHK/+Fa/rQ/t5ydAAAARVhJRjgAAABJSSoACAAAAAIAGgEFAAEAAAAoAAAAGwEFAAEAAAAwAAAAAAAAAAAASAAAAAEAAABIAAAAAQAAAA==";
test("real WebP canvas EXIF is removed and WebP is retained instead of JPEG",async()=>{const raw=Buffer.from(encodedWithExif,"base64");assert.throws(()=>inspectImage(raw,"image/webp","full"));const c={width:10,height:10,toBlob:cb=>cb(new Blob([raw],{type:"image/webp"}))};const out=await encodeCanvas(c,[.8],"full"),clean=Buffer.from(await out.arrayBuffer());assert.equal(out.type,"image/webp");assert.equal(clean.includes(Buffer.from("EXIF")),false);assert.equal(clean.includes(Buffer.from("ICCP")),true);assert.deepEqual(inspectImage(clean,"image/webp","full"),{width:10,height:10});assert.equal(raw.includes(Buffer.from("EXIF")),true);});
test("JPEG generated EXIF and comments are removed, image scan is preserved",async()=>{const raw=new Uint8Array(await jpeg().arrayBuffer());const input=new Uint8Array([255,216,255,225,0,6,69,88,73,70,255,254,0,4,65,66,...raw.slice(2)]);const clean=stripCanvasMetadata(input,"image/jpeg");assert.deepEqual(clean,raw);assert.deepEqual(inspectImage(clean,"image/jpeg","full"),{width:10,height:10});});
test("metadata cleanup never repairs corrupt length or animated WebP",()=>{const raw=Buffer.from(encodedWithExif,"base64");assert.throws(()=>stripCanvasMetadata(raw.subarray(0,-1),"image/webp"),/PHOTO_FORMAT_INVALID/);const changed=Buffer.from(raw);changed.write("ANIM",changed.indexOf("EXIF"),4,"ascii");assert.throws(()=>stripCanvasMetadata(changed,"image/webp"),/PHOTO_FORMAT_INVALID/);});

test("strict WebP on Safari-like JPEG/PNG fallback uses verified WASM output",async()=>{
 const c={width:10,height:10,toBlob:cb=>cb(jpeg()),toDataURL:()=> "data:image/png;base64,AAAA"};
 let n=0;const b=await encodeCanvas(c,[.9],"full",{webpOnly:true,wasmEncode:async(canvas,q)=>{n++;assert.equal(canvas,c);assert.equal(q,.9);return webp();}});
 assert.equal(n,1);assert.equal(b.type,"image/webp");
 await assert.rejects(encodeCanvas(c,[.9],"full",{webpOnly:true,wasmEncode:async()=>jpeg()}),/PHOTO_ENCODE_FAILED/);
});
test("strict WebP never calls fallback if browser produces verified WebP",async()=>{
 const c={width:10,height:10,toBlob:cb=>cb(webp())};
 assert.equal((await encodeCanvas(c,[.9],"thumb",{webpOnly:true,wasmEncode:async()=>{throw Error("must not run");}})).type,"image/webp");
});
