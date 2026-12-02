import test from 'node:test';
import {fitImage,inspectImage,verifyImagePair,preferEncoded} from '../src/lib/photo-format.mjs';
function sampleWebp(w,h){const b=new Uint8Array(30),v=new DataView(b.buffer);for(const [i,s] of [[0,"RIFF"],[8,"WEBP"],[12,"VP8L"]])for(let n=0;n<s.length;n++)b[i+n]=s.charCodeAt(n);v.setUint32(4,22,true);v.setUint32(16,10,true);b[20]=47;v.setUint32(21,(w-1)|((h-1)<<14),true);return b;}
function sampleJpeg(w,h){return new Uint8Array([255,216,255,192,0,11,8,h>>8,h&255,w>>8,w&255,1,1,17,0,255,218,0,8,1,1,0,0,63,0,42,255,217]);}
function expect(x){if(!x)throw Error("assertion failed");}
function fails(fn,code){let e;try{fn()}catch(err){e=err}expect(e?.message===code);}
test("no upscaling",()=>expect(fitImage(200,100,400).width===200));
test("preserve portrait ratio",()=>expect(fitImage(3000,4000,2000).height===2000&&fitImage(3000,4000,2000).width===1500));
test("tiny aspect dimension never zero",()=>expect(fitImage(1,10000,400).width===1));
test("unreasonable decoded pixels rejected",()=>fails(()=>fitImage(10000,10000,2000),"PHOTO_DIMENSIONS_INVALID"));
test("webp actual dimensions",()=>expect(inspectImage(sampleWebp(1600,1200),"image/webp","full").width===1600));
test("jpeg actual dimensions",()=>expect(inspectImage(sampleJpeg(1600,1200),"image/jpeg","full").height===1200));
test("wrong declared MIME rejected",()=>fails(()=>inspectImage(sampleJpeg(400,300),"image/webp","thumb"),"PHOTO_FORMAT_INVALID"));
test("invalid RIFF size rejected",()=>{const b=sampleWebp(400,300);b[4]=0;fails(()=>inspectImage(b,"image/webp","thumb"),"PHOTO_FORMAT_INVALID")});
test("thumb dimension bound enforced",()=>fails(()=>inspectImage(sampleWebp(401,300),"image/webp","thumb"),"PHOTO_DIMENSIONS_INVALID"));
test("full dimension bound enforced",()=>fails(()=>inspectImage(sampleWebp(2001,1500),"image/webp","full"),"PHOTO_DIMENSIONS_INVALID"));
test("truncated file rejected",()=>fails(()=>inspectImage(sampleWebp(400,300).slice(0,-1),"image/webp","thumb"),"PHOTO_FORMAT_INVALID"));
test("reject unsupported MIME",()=>fails(()=>inspectImage(sampleWebp(400,300),"image/png","thumb"),"PHOTO_FORMAT_INVALID"));
test("pair matches actual size and aspect",()=>expect(verifyImagePair({bytes:sampleWebp(1600,1200),type:"image/webp"},{bytes:sampleWebp(400,300),type:"image/webp"},{width:1600,height:1200}).thumbWidth===400));
test("mismatched declared dimension rejected",()=>fails(()=>verifyImagePair({bytes:sampleWebp(1600,1200),type:"image/webp"},{bytes:sampleWebp(400,300),type:"image/webp"},{width:1601,height:1200}),"PHOTO_DIMENSIONS_MISMATCH"));
test("webp prioritized even on equal byte budget",()=>expect(preferEncoded({type:"image/webp",size:300},{type:"image/jpeg",size:200},400).type==="image/webp"));
test("jpeg fallback explicit",()=>expect(preferEncoded({type:"image/png",size:200},{type:"image/jpeg",size:300},400).type==="image/jpeg"));
test("oversize fallback denied",()=>expect(preferEncoded({type:"image/webp",size:500},{type:"image/jpeg",size:501},400)===null));
