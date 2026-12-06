import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import {avatarKey,avatarContext,avatarQuery,readAvatarBody,verifiedAvatar,writeAvatarObject} from "../server/person-avatar.mjs";
const org="10000000-0000-4000-8000-000000000001",other="10000000-0000-4000-8000-000000000002",person="employee_1";
const hash=async b=>createHash("sha256").update(b).digest("hex");
const bytes=Uint8Array.from([82,73,70,70,18,0,0,0,87,69,66,80,86,80,56,76,5,0,0,0,47,0,0,0,0,0]);
function bucket(){let value=null,seq=0;return {async get(){return value},async put(key,bytes,options){const before=value;const m=options.onlyIf.get("if-match"),n=options.onlyIf.get("if-none-match");if(m&&m!==before?.httpEtag||n==="*"&&before)return null;const tag=String(++seq),b=Uint8Array.from(bytes);value={etag:tag,httpEtag:'"'+tag+'"',size:b.length,httpMetadata:options.httpMetadata,customMetadata:options.customMetadata,arrayBuffer:async()=>b.buffer};return value}}}
test("profile photo namespace is separate, environment and tenant cannot be supplied by request",()=>{
 assert.notEqual(avatarKey("test",org,person),avatarKey("production",org,person));assert.notEqual(avatarKey("production",org,person),avatarKey("production",other,person));assert.throws(()=>avatarKey("test",org,"../other"));
 const b=bucket(),db={};assert.equal(avatarContext({SA_DB:db,SA_TEST_R2:b},true,false).mode,"test");assert.equal(avatarContext({SA_DB:db,SA_PHOTOS:b},false,true).mode,"production");assert.equal(avatarContext({SA_DB:db,SA_PHOTOS:b,SA_TEST_R2:b},true,false),null);assert.equal(avatarContext({SA_DB:db,SA_PHOTOS:b},true,false),null);
});
test("current admin session and exact tenant person enforced in SQL",()=>{
 const db=new DatabaseSync(":memory:");try{db.exec("CREATE TABLE a(session TEXT,organizationId TEXT,role TEXT);CREATE TABLE sa_people(id TEXT,organization_id TEXT,deleted_at TEXT);");
 const put=db.prepare("INSERT INTO a VALUES(?,?,?)");put.run("admin",org,"admin");put.run("worker",org,"worker");put.run("foreign",other,"admin");
 db.prepare("INSERT INTO sa_people VALUES(?,?,NULL)").run(person,org);const q=db.prepare(avatarQuery("SELECT organizationId,role FROM a WHERE session=?"));
 assert.equal(q.get("admin",person).org,org);assert.equal(q.get("worker",person),undefined);assert.equal(q.get("foreign",person),undefined);db.exec("UPDATE sa_people SET deleted_at='now'");assert.equal(q.get("admin",person),undefined);
 }finally{db.close();}
});
test("only bounded WebP raster and exact remove command accepted",async()=>{
 const req=(body,type)=>new Request("https://example.invalid/",{method:"POST",headers:{"content-type":type},body});
 assert.equal((await readAvatarBody(req(bytes,"image/webp"))).remove,false);
 assert.equal((await readAvatarBody(req('{"action":"remove"}',"application/json"))).remove,true);
 await assert.rejects(readAvatarBody(req("bad","image/webp")));await assert.rejects(readAvatarBody(req("bad","image/svg+xml")));await assert.rejects(readAvatarBody(req('{"action":"remove","org":"other"}',"application/json")));
 await assert.rejects(readAvatarBody(req(new Uint8Array(524289),"image/webp")));
});
test("verified replace, remove and unauthorized write fail closed",async()=>{
 const b=bucket(),key=avatarKey("test",org,person),input={remove:false,bytes};
 await assert.rejects(writeAvatarObject({bucket:b,key,input,hash,authorized:async()=>false}));assert.equal(await verifiedAvatar(b,key,hash),null);
 await writeAvatarObject({bucket:b,key,input,hash,authorized:async()=>true});assert.deepEqual(await verifiedAvatar(b,key,hash),bytes);
 await writeAvatarObject({bucket:b,key,input:{remove:true,bytes:new Uint8Array()},hash,authorized:async()=>true});assert.equal(await verifiedAvatar(b,key,hash),null);assert.deepEqual(await verifiedAvatar(b,key,hash,true),bytes);
 await assert.rejects(writeAvatarObject({bucket:b,key,input,hash,authorized:async()=>true}),/AVATAR_TRASH_FIRST/);
 await writeAvatarObject({bucket:b,key,input:{action:"restore",bytes:new Uint8Array()},hash,authorized:async()=>true});assert.deepEqual(await verifiedAvatar(b,key,hash),bytes);
 await writeAvatarObject({bucket:b,key,input:{remove:true,bytes:new Uint8Array()},hash,authorized:async()=>true});await writeAvatarObject({bucket:b,key,input:{action:"purge",bytes:new Uint8Array()},hash,authorized:async()=>true});assert.equal((await b.get(key)).size,0);assert.equal(await verifiedAvatar(b,key,hash,true),null);
 await writeAvatarObject({bucket:b,key,input,hash,authorized:async()=>true});assert.deepEqual(await verifiedAvatar(b,key,hash),bytes);
});
test("personnel fields and access remain unchanged; optional photo only after confirmed save",()=>{
 const s=readFileSync(new URL("../src/routes/people-candidate.tsx",import.meta.url),"utf8"),a=readFileSync(new URL("../src/components/app/PersonAvatar.tsx",import.meta.url),"utf8");
 assert.ok(s.indexOf("<PersonAvatarEditor key=")<s.indexOf('label="Vardas ir pavardė"'));assert.doesNotMatch(s,/Cloudflare D1|privačią R2 saugyklą/);
 assert.match(s,/readOnly className=\{inputCls\} value=\{registeredEmail\(editing\)\}/);assert.match(s,/await mutate\("people",/);assert.match(s,/savePersonAvatar\(saved.person.id,avatarDraft\)/);assert.match(a,/Neprivaloma/);
});

test("editor portrait and landscape images are confined to the fixed circle; add badge stays outside",()=>{
 const a=readFileSync(new URL("../src/components/app/PersonAvatar.tsx",import.meta.url),"utf8"),css=readFileSync(new URL("../src/styles.css",import.meta.url),"utf8");
 const editor=a.slice(a.indexOf("export function PersonAvatarEditor"));
 assert.match(editor,/className="sa-person-avatar-editor[^"]*"/);
 assert.match(editor,/<span className="sa-person-avatar-frame border">\{displayed\?<img src=\{displayed\}[^>]*\/>/);
 assert.match(editor,/<\/span><span className="absolute -bottom-1 -right-1/);
 assert.match(css,/\.sa-person-avatar-editor\{[^}]*width:80px;height:80px;min-width:80px;max-width:80px;min-height:80px;max-height:80px;flex:0 0 80px/);
 assert.match(css,/\.sa-person-avatar-frame\{position:absolute;inset:0;[^}]*overflow:hidden;border-radius:50%/);
 assert.match(css,/\.sa-person-avatar-frame>img\{position:absolute;inset:0;display:block;width:100%;height:100%;max-width:100%;max-height:100%;object-fit:cover/);
 assert.match(editor,/Pakeisti nuotrauką/);assert.match(editor,/Pašalinti/);
});
