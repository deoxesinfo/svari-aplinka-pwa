import test from "node:test";
import assert from "node:assert/strict";
import {parsePhotoList,photoListPath,photoReadPath,uploadForm,confirmUpload,confirmTrash,parseStorageSummary} from "../src/lib/media-client-contract.mjs";
const uid=n=>"10000000-0000-4000-8000-"+String(n).padStart(12,"0"),job=uid(1),address=uid(2),id=uid(3),request=uid(4),date="2026-12-02T10:00:00Z";
const image={full:new Blob(["synthetic"],{type:"image/webp"}),thumb:new Blob(["small"],{type:"image/jpeg"}),width:1600,height:1200};
const input={image,requestId:request,tag:"po",position:null};
const photo={id,jobId:job,addressId:address,tag:"po",mimeType:image.full.type,thumbMimeType:image.thumb.type,byteSize:image.full.size,thumbByteSize:image.thumb.size,width:image.width,height:image.height,createdAt:date,trashedAt:null};
const capture={address:{id:address,updatedAt:date,status:"aktyvus",gpsProtectionEnabled:false},job:{id:job,addressId:address,status:"laukia",updatedAt:date},remaining:14};
const list={ok:true,jobId:job,addressId:address,maxPhotos:15,canManage:true,photos:[photo],capture};
test("list binds exact job/address, roles and returns only approved fields",()=>{
 const value=parsePhotoList({...list,photos:[{...photo,object_key:"secret"}],capture:{...capture,address:{...capture.address,accessCode:"secret",latitude:54}}},job,address,"admin");
 assert.equal(value.photos[0].id,id);assert.ok(!JSON.stringify(value).includes("secret"));assert.ok(!Object.hasOwn(value.capture.address,"latitude"));
 for(const bad of [{...list,jobId:uid(8)},{...list,photos:[photo,photo]},{...list,photos:[{...photo,jobId:uid(9)}]},{...list,capture:{...capture,remaining:16}},{...list,capture:{...capture,address:{...capture.address,id:uid(9)}}},{...list,photos:Array.from({length:51},(_,i)=>({...photo,id:uid(i+10)}))}])assert.throws(()=>parsePhotoList(bad,job,address,"admin"));
});
test("staff read-only list has no manage or trashed rows",()=>{
 assert.equal(parsePhotoList({...list,canManage:false,capture:null},job,address,"worker").capture,null);
 assert.throws(()=>parsePhotoList(list,job,address,"worker"));
 assert.throws(()=>parsePhotoList({...list,canManage:false,photos:[{...photo,trashedAt:date}]},job,address,"manager"));
});
test("only fixed same-origin read/list URLs with validated IDs",()=>{
 assert.equal(photoListPath(job,address),"/api/workspace/photos/list?jobId="+job+"&addressId="+address);
 assert.equal(photoReadPath(job,address,id,"thumb"),"/api/workspace/photos/read?jobId="+job+"&addressId="+address+"&id="+id+"&kind=thumb");
 assert.throws(()=>photoReadPath(job,address,"https://evil.invalid","full"));assert.throws(()=>photoReadPath(job,address,id,"original"));
});
test("multipart contains processed full/thumb only and exact request identity",async()=>{
 const a=uploadForm(input,job,address),b=uploadForm(input,job,address);
 assert.deepEqual([...a.keys()].sort(),["full","meta","thumb"]);
 assert.deepEqual(JSON.parse(a.get("meta")),{jobId:job,addressId:address,requestId:request,tag:"po",width:1600,height:1200,position:null});
 assert.equal(a.get("meta"),b.get("meta"));assert.equal(await a.get("full").text(),await b.get("full").text());
 assert.throws(()=>uploadForm({...input,image:{...image,full:new Blob(["raw"],{type:"image/png"})}},job,address));
 const gps=JSON.parse(uploadForm({...input,position:{latitude:54,longitude:25,accuracy:5,private:"not sent"}},job,address).get("meta"));
 assert.deepEqual(gps.position,{latitude:54,longitude:25,accuracy:5});
});
test("upload success requires exact committed receipt, size, type and job",()=>{
 const receipt={ok:true,photo:{...photo,state:"committed"}};
 assert.equal(confirmUpload(receipt,input,job,address).id,id);
 for(const p of [{state:"pending"},{jobId:uid(7)},{addressId:uid(7)},{byteSize:100},{mimeType:"image/jpeg"},{tag:"pries"},{width:1}])assert.throws(()=>confirmUpload({...receipt,photo:{...receipt.photo,...p}},input,job,address));
});
test("trash and restore acknowledge metadata only; storage stats reconcile",()=>{
 assert.equal(confirmTrash({ok:true,id,trashedAt:date,physicalDeletion:false},id,"trash"),date);
 assert.equal(confirmTrash({ok:true,id,trashedAt:null,physicalDeletion:false},id,"restore"),null);
 assert.throws(()=>confirmTrash({ok:true,id,trashedAt:null,physicalDeletion:true},id,"restore"));
 const s={ok:true,recordedBytesOnly:true,physicalDeletionEnabled:false,summary:{records:2,active:1,trashed:1,recordedFullBytes:10,recordedThumbBytes:3}};
 assert.equal(parseStorageSummary(s).records,2);assert.throws(()=>parseStorageSummary({...s,summary:{...s.summary,records:3}}));
});

test("trash image URL explicit and only known parameters",()=>{
 assert.equal(photoReadPath(job,address,id,"full",true),"/api/workspace/photos/read?jobId="+job+"&addressId="+address+"&id="+id+"&kind=full&trash=1");
 assert.throws(()=>photoReadPath(job,address,id,"thumb","true"));
});

 test("rollback accepts 50 retained photos, and both prior/future write quotas, without disabling job or tenant validation",()=>{
 const photos=Array.from({length:50},(_,i)=>({...photo,id:uid(i+100)}));
 const prior=parsePhotoList({...list,photos,capture:{...capture,remaining:0}},job,address,"admin");
 assert.equal(prior.photos.length,50);assert.equal(prior.maxPhotos,15);assert.deepEqual(prior.photos.map(p=>p.id),photos.map(p=>p.id));
 const future=parsePhotoList({...list,maxPhotos:50,photos,capture:{...capture,remaining:0}},job,address,"admin");
 assert.equal(future.maxPhotos,50);assert.throws(()=>parsePhotoList({...list,maxPhotos:51,photos},job,address,"admin"));
 assert.throws(()=>parsePhotoList({...list,photos:[...photos,{...photo,id:uid(200)}]},job,address,"admin"));
 assert.throws(()=>parsePhotoList({...list,photos:photos.map((p,i)=>i===49?{...p,addressId:uid(99)}:p)},job,address,"admin"));
 });
