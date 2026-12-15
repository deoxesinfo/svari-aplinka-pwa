import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {DatabaseSync} from "node:sqlite";
import {mediaCountsQuery} from "../server/media-read-sql.mjs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
const id=n=>"10000000-0000-4000-8000-"+String(n).padStart(12,"0");
test("on-demand count consumers share one existing session provider and preserve live changes",()=>{
 const s=read("src/lib/photo-counts.tsx");
 assert.match(s,/applicationView\(session,"photos"\)/);assert.match(s,/applicationSessionKey\(session\)/);
 assert.match(s,/useEffect\(\(\)=>subscribe\?\.\(\),\[subscribe\]\)/);
 assert.match(s,/createReadDemand/);assert.match(s,/if\(!active\|\|freshness.current!\.reusable\(Date.now\(\)\)\)return/);
 assert.match(s,/\[revision,active\]/);assert.match(s,/alive=false;running.current=false;queued.current=false;c.abort\(\)/);
 assert.match(s,/sa-photos-changed/);assert.match(s,/cache:"no-store"/);
 assert.equal((s.match(/await fetch\(mediaCountsPath/g)||[]).length,1);
});
test("restricted analytics retains its own scoped projection but no eager shared scan",()=>{
 const c=read("src/lib/core-data.tsx"),a=read("src/routes/analytics-candidate.tsx");
 const shared=c.slice(c.indexOf("async function readAll("),c.indexOf("export async function readScopedAnalytics("));
 assert.doesNotMatch(shared,/module:"analytics"/);
 const scoped=c.slice(c.indexOf("export async function readScopedAnalytics("),c.indexOf("const writePath"));
 assert.match(scoped,/!applicationView\(session,"analytics"\)/);assert.match(scoped,/module:"analytics"/);
 assert.match(scoped,/\["addresses","jobs","people"\]/);
 assert.match(a,/key=\{applicationSessionKey\(session\)\}/);
 assert.match(a,/useSessionRead<ChartData>\("analytics:scoped",signal=>readScopedAnalytics\(signal,session\)/);const h=readFileSync(new URL("../src/lib/session-read.ts",import.meta.url),"utf8");assert.match(h,/if\(alive\)\{memory.recordTiming/);assert.match(h,/return\(\)=>\{alive=false;\}/);
 assert.match(a,/session.role==="admin"\?<CoreReadGate required=/);
});
test("keyset count SQL matches previous cursor predicate across same-job addresses and isolates tenant",()=>{
 const db=new DatabaseSync(":memory:");try{
 db.exec("CREATE TABLE sa_photo_metadata(id TEXT PRIMARY KEY,organization_id TEXT NOT NULL,address_id TEXT NOT NULL,job_id TEXT NOT NULL,uploaded_by TEXT,mime_type TEXT,byte_size INTEGER,trashed_at TEXT,purged_at TEXT,object_key TEXT,thumbnail_key TEXT);CREATE INDEX sa_photo_job ON sa_photo_metadata(organization_id,job_id);CREATE TABLE sa_v4_media_uploads(id TEXT PRIMARY KEY,organization_id TEXT,address_id TEXT,job_id TEXT,user_id TEXT,state TEXT,mime_type TEXT,byte_size INTEGER);");
 const org=id(1),user=id(2),p=db.prepare("INSERT INTO sa_photo_metadata VALUES(?,?,?,?,?,?,?,NULL,NULL,?,?)"),u=db.prepare("INSERT INTO sa_v4_media_uploads VALUES(?,?,?,?,?,'committed',?,?)");
 for(let j=10;j<150;j++)for(let a=3;a<5;a++){const photo=id(j*10+a),job=id(j),address=id(a),key="sa-v3-prod/"+org+"/"+photo;p.run(photo,org,address,job,user,"image/jpeg",100,key+"/full",key+"/thumb");u.run(photo,org,address,job,user,"image/jpeg",100);}
 const foreign=id(9),foreignPhoto=id(9000),key="sa-v3-prod/"+foreign+"/"+foreignPhoto;p.run(foreignPhoto,foreign,id(3),id(99),user,"image/jpeg",100,key+"/full",key+"/thumb");u.run(foreignPhoto,foreign,id(3),id(99),user,"image/jpeg",100);
 const ctx={org,userId:user,role:"admin",sessionHash:"a".repeat(64),mediaMode:"production"},accessSQL="SELECT ? AS sessionHash,'"+user+"' AS userId,'"+org+"' AS organizationId,'admin' AS role";
 const cursor={jobId:id(100),addressId:id(3)},q=mediaCountsQuery(ctx,accessSQL,cursor),legacy=q.sql.replace("(m.job_id,m.address_id)>(?,?)","(m.job_id>? OR (m.job_id=? AND m.address_id>?))");
 const rows=db.prepare(q.sql).all(...q.args),old=db.prepare(legacy).all(...q.args.slice(0,-2),cursor.jobId,cursor.jobId,cursor.addressId);
 assert.deepEqual(rows,old);assert.equal(rows[0].jobId,id(100));assert.equal(rows[0].addressId,id(4));assert.ok(rows.every(r=>r.count===1));assert.equal(q.args.length,(q.sql.match(/\?/g)||[]).length);
 const first=mediaCountsQuery(ctx,accessSQL);assert.equal(db.prepare(first.sql).all(...first.args).length,201);
 }finally{db.close();}
});
