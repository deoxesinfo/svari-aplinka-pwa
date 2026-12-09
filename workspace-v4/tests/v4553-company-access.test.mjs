import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {scopedQuery} from "../server/scoped-core-contract.mjs";
import {galleryPageQueries,mediaReadQuery} from "../server/media-read-sql.mjs";
import {mediaObjectKeys} from "../server/media-environment.mjs";
const id=n=>"10000000-0000-4000-8000-"+String(n).padStart(12,"0"),org=id(1),user=id(2),person=id(3),other=id(4),foreign=id(5),job=id(6),addr=id(7),photo=id(8),hash="a".repeat(64),access="SELECT userId,organizationId,role,permissions_json FROM sessions WHERE token=?";
test("company list reads all own-tenant personnel for both roles; revoked, foreign and inactive are denied",()=>{
 const db=new DatabaseSync(":memory:");try{
 db.exec("CREATE TABLE sessions(token,userId,organizationId,role,permissions_json); CREATE TABLE sa_person_accounts(organization_id,user_id,person_id); CREATE TABLE sa_people(id,organization_id,data_json,status,updated_at,deleted_at);");
 const put=(t,...v)=>db.prepare("INSERT INTO "+t+" VALUES("+v.map(()=>"?").join(",")+")").run(...v);
 put("sa_person_accounts",org,user,person);
 for(const [p,o] of [[person,org],[other,org],[foreign,foreign]])put("sa_people",p,o,JSON.stringify({role:"darbuotojas"}),"aktyvus","rev",null);
 for(const role of ["worker","manager"]){
 db.exec("DELETE FROM sessions");put("sessions",hash,user,org,role,JSON.stringify({people:"view"}));
 db.prepare("UPDATE sa_people SET data_json=? WHERE id=?").run(JSON.stringify({role:role==="worker"?"darbuotojas":"vadybininkas"}),person);
 const principal={ok:true,role,user:{id:user},organization:{id:org},permissions:{people:"view"}},input={kind:"people",module:"people",after:null,id:null},q=scopedQuery(principal,input,hash,access,"2026-12-09");
 assert.deepEqual(db.prepare(q.sql).all(...q.args).map(x=>x.id),[person,other]);
 const fq=scopedQuery(principal,{...input,id:foreign},hash,access,"2026-12-09");assert.equal(db.prepare(fq.sql).all(...fq.args).length,0);
 assert.throws(()=>scopedQuery(principal,input,hash,access,"2026-12-09","edit"));
 db.exec("UPDATE sessions SET permissions_json='{}'");assert.equal(db.prepare(q.sql).all(...q.args).length,0);
 db.exec("UPDATE sessions SET permissions_json='{\"people\":\"view\"}'");db.prepare("UPDATE sa_people SET status='nebedirba' WHERE id=?").run(person);assert.equal(db.prepare(q.sql).all(...q.args).length,0);db.prepare("UPDATE sa_people SET status='aktyvus' WHERE id=?").run(person);
 }
 }finally{db.close();}
});
test("company gallery and binary photo read require photos right, not job or uploader; trash and other tenants denied",()=>{
 const db=new DatabaseSync(":memory:");try{
 db.exec("CREATE TABLE sessions(token,userId,organizationId,role,permissions_json);CREATE TABLE sa_person_accounts(organization_id,user_id,person_id);CREATE TABLE sa_people(id,organization_id,data_json,status,deleted_at);CREATE TABLE sa_photo_metadata(id,organization_id,address_id,job_id,uploaded_by,object_key,thumbnail_key,mime_type,byte_size,created_at,trashed_at,purged_at);CREATE TABLE sa_v4_media_uploads(id,organization_id,address_id,job_id,user_id,state,mime_type,byte_size,thumb_mime_type,thumb_byte_size,width,height,thumb_width,thumb_height,sha256,thumb_sha256,tag);");
 const put=(t,...v)=>db.prepare("INSERT INTO "+t+" VALUES("+v.map(()=>"?").join(",")+")").run(...v);
 put("sessions",hash,user,org,"worker",JSON.stringify({photos:"view"}));put("sa_person_accounts",org,user,person);put("sa_people",person,org,JSON.stringify({role:"darbuotojas"}),"aktyvus",null);
 for(const [o,p] of [[org,photo],[foreign,id(9)]]){const k=mediaObjectKeys("test",o,p);put("sa_photo_metadata",p,o,addr,job,other,k.full,k.thumb,"image/webp",100,"2026-12-09",null,null);put("sa_v4_media_uploads",p,o,addr,job,other,"committed","image/webp",100,"image/webp",10,10,10,2,2,hash,hash,"po");}
 const scope={org,userId:user,role:"worker",sessionHash:hash,mediaMode:"test",jobId:job,addressId:addr},g=galleryPageQueries(scope,access,{trash:false,page:1,size:24}),r=mediaReadQuery(scope,photo,access);
 assert.equal(db.prepare(g.count.sql).get(...g.count.args).total,1);assert.equal(db.prepare(g.page.sql).all(...g.page.args)[0].id,photo);assert.equal(db.prepare(r.sql).get(...r.args).uploaded_by,other);
 assert.throws(()=>galleryPageQueries(scope,access,{trash:true}));assert.throws(()=>mediaReadQuery({...scope,trashView:true},photo,access));
 db.exec("UPDATE sessions SET permissions_json='{}'");assert.equal(db.prepare(g.count.sql).get(...g.count.args).total,0);assert.equal(db.prepare(r.sql).get(...r.args),undefined);
 db.exec("UPDATE sessions SET permissions_json='{\"photos\":\"view\"}'");db.exec("UPDATE sa_photo_metadata SET trashed_at='now'");assert.equal(db.prepare(g.count.sql).get(...g.count.args).total,0);assert.equal(db.prepare(r.sql).get(...r.args),undefined);
 }finally{db.close();}
});
