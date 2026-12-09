import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import {purgeCoreRecord,planPayloadsAbsent} from "../server/core-record-purge.mjs";
import {prepareAddress} from "../server/address-job-contract.mjs";
import {planPrefix} from "../server/object-plan-contract.mjs";
const now="2026-12-06T15:00:00.000Z",id=n=>"10000000-0000-4000-8000-"+String(n).padStart(12,"0"),org=id(1),foreign=id(2),job=id(3),address=id(4),actor=id(5);
function fixture(){
 const sql=new DatabaseSync(":memory:");sql.exec("PRAGMA foreign_keys=ON;CREATE TABLE actors(session TEXT,organizationId TEXT,userId TEXT,role TEXT);CREATE TABLE sa_jobs(organization_id TEXT,id TEXT,updated_at TEXT,deleted_at TEXT,data_json TEXT,address_id TEXT,PRIMARY KEY(organization_id,id));CREATE TABLE sa_activity_log(id TEXT PRIMARY KEY,organization_id TEXT,actor_id TEXT,subject_type TEXT,subject_id TEXT,action TEXT,details_json TEXT);");
 for(const t of ["sa_photo_metadata","sa_photo_upload_intents","sa_v4_media_uploads","sa_schedule_occurrences","sa_inspections","sa_job_account_assignments"])sql.exec("CREATE TABLE "+t+"(organization_id TEXT,job_id TEXT)");
 sql.prepare("INSERT INTO actors VALUES('session',?,?,'admin')").run(org,actor);
 for(const o of [org,foreign]){sql.prepare("INSERT INTO sa_jobs VALUES(?,?,?,?,?,?)").run(o,job,now,now,"{}",address);sql.prepare("INSERT INTO sa_job_account_assignments VALUES(?,?)").run(o,job);}
 const db={prepare(q){return {bind(...args){const s=sql.prepare(q);return {first:async()=>s.get(...args),run(){const results=s.all(...args),changes=sql.prepare("SELECT changes() n").get().n;return {success:true,results,meta:{changes}}}}}}},async batch(stmts){sql.exec("BEGIN");try{const result=stmts.map(s=>s.run());sql.exec("COMMIT");return result;}catch(e){sql.exec("ROLLBACK");throw e;}}};
 return {sql,input:{db,entity:"jobs",command:{action:"purge",confirmed:true,id:job,expectedUpdatedAt:now},org,actor,sessionHash:"session",accessSQL:"SELECT organizationId,userId,role FROM actors WHERE session=?",auditId:id(6)}};
}
test("permanent job deletion refuses active records, stale revision, linked media and foreign access",async()=>{
 const {sql,input}=fixture();try{
 assert.equal((await purgeCoreRecord({...input,command:{...input.command,confirmed:false}})).status,400);
 assert.equal((await purgeCoreRecord({...input,org:foreign})).status,409);
 sql.prepare("UPDATE sa_jobs SET deleted_at=NULL WHERE organization_id=?").run(org);
 assert.equal((await purgeCoreRecord(input)).status,409);
 sql.prepare("UPDATE sa_jobs SET deleted_at=? WHERE organization_id=?").run(now,org);
 sql.prepare("INSERT INTO sa_photo_metadata VALUES(?,?)").run(org,job);
 assert.equal((await purgeCoreRecord(input)).body.code,"CORE_PURGE_LINKED");
 sql.prepare("DELETE FROM sa_photo_metadata WHERE organization_id=?").run(org);
 sql.prepare("INSERT INTO sa_schedule_occurrences VALUES(?,?)").run(org,job);
 assert.equal((await purgeCoreRecord(input)).status,409);
 sql.prepare("DELETE FROM sa_schedule_occurrences WHERE organization_id=?").run(org);
 assert.equal((await purgeCoreRecord({...input,command:{...input.command,expectedUpdatedAt:"2026-12-05T00:00:00Z"}})).status,409);
 assert.equal((await purgeCoreRecord(input)).status,200);
 assert.equal(sql.prepare("SELECT count(*) n FROM sa_jobs WHERE organization_id=?").get(org).n,0);
 assert.equal(sql.prepare("SELECT count(*) n FROM sa_job_account_assignments WHERE organization_id=?").get(org).n,0);
 assert.equal(sql.prepare("SELECT count(*) n FROM sa_jobs WHERE organization_id=?").get(foreign).n,1);
 assert.equal(sql.prepare("SELECT count(*) n FROM sa_job_account_assignments WHERE organization_id=?").get(foreign).n,1);
 }finally{sql.close();}
});
test("address purge blocks plan payloads, accepts only verified deletion fences",async()=>{
 const p=planPrefix("test",org,address),media=objects=>({mode:"test",bucket:{list:async()=>({objects,truncated:false})}});
 assert.equal(await planPayloadsAbsent(media([]),org,address),true);
 assert.equal(await planPayloadsAbsent(media([{key:p+"meta/"+id(7),customMetadata:{state:"deleted",createdAt:now}}]),org,address),true);
 assert.equal(await planPayloadsAbsent(media([{key:p+"images/"+id(7)+"/full"}]),org,address),false);
 assert.equal(await planPayloadsAbsent(null,org,address),false);
});
test("deleted address restores exact status and preexisting archive",()=>{
 const a={id:address,street:"A",city:"Kaunas",status:"aktyvus",createdAt:now,updatedAt:now};
 const d=prepareAddress({action:"delete",id:address,expectedUpdatedAt:now},[a],id(9),now,"2026-12-06").record;
 const r=prepareAddress({action:"restoreDeleted",id:address,expectedUpdatedAt:d.updatedAt},[d],id(9),now,"2026-12-06");
 assert.equal(r.record.status,"aktyvus");assert.equal(r.record.deletedAt,undefined);assert.equal(r.cascade.archiveAt,d.deletedAt);
 const old={...a,status:"sustabdytas",archivedAt:now,preArchiveStatus:"aktyvus"};
 const removed=prepareAddress({action:"delete",id:address,expectedUpdatedAt:now},[old],id(9),now,"2026-12-06").record;
 const restored=prepareAddress({action:"restoreDeleted",id:address,expectedUpdatedAt:removed.updatedAt},[removed],id(9),now,"2026-12-06");
 assert.equal(restored.record.archivedAt,now);assert.equal(restored.record.status,"sustabdytas");assert.equal(restored.cascade,null);
});
test("shared checkbox, original restore and complete central trash entry points",()=>{
 const read=p=>readFileSync(new URL(p,import.meta.url),"utf8"),css=read("../src/styles.css"),ui=read("../src/routes/photos-candidate.tsx"),record=read("../src/components/app/RecordTrash.tsx"),gallery=read("../src/components/app/PagedPhotoGallery.tsx"),plan=read("../src/components/app/ObjectPlanGallery.tsx");
 assert.ok(css.includes(".sa-object-photo-grid .sa-gallery-photo-check{left:6px;right:auto"));assert.ok(css.includes("input[type=checkbox]:checked"));assert.ok(css.includes("color-mix(in oklch,var(--border)"));
 for(const name of ["ObjectPlanTrash","InventoryMediaTrash","RecordTrash"])assert.ok(ui.includes("<"+name));
 assert.ok(record.includes("return <AvatarTrash"));assert.ok(record.includes("export function LegacyArchivedRecords"));assert.ok(record.includes("export function RemovedJobs"));assert.ok(!record.includes("<MessagesCandidate trashOnly"));
 assert.ok(gallery.includes("chosen.includes(p.id))&&!p.purgePending"));assert.ok(plan.includes('action:"trash",addressId,id,confirmed:true'));
});

test("non-accounting archived and removed jobs can purge past occurrence only; current and future occurrences remain protected",async()=>{
 const {sql,input}=fixture();try{
 sql.exec("ALTER TABLE sa_jobs ADD COLUMN archived_at TEXT;ALTER TABLE sa_jobs ADD COLUMN status TEXT DEFAULT 'laukia';ALTER TABLE sa_jobs ADD COLUMN scheduled_date TEXT DEFAULT '2026-12-06';ALTER TABLE sa_schedule_occurrences ADD COLUMN work_date TEXT");
 sql.prepare("UPDATE sa_jobs SET deleted_at=NULL,archived_at=? WHERE organization_id=?").run(now,org);
 sql.prepare("INSERT INTO sa_schedule_occurrences VALUES(?,?,?)").run(org,job,"2026-12-07");
 const next={...input,today:"2026-12-07",allowArchive:true};
 assert.equal((await purgeCoreRecord(next)).status,409);
 sql.prepare("UPDATE sa_schedule_occurrences SET work_date='2026-12-06' WHERE organization_id=?").run(org);
 sql.prepare("UPDATE sa_jobs SET data_json=? WHERE organization_id=?").run(JSON.stringify({type:"laiptine"}),org);
 assert.equal((await purgeCoreRecord(next)).status,409);
 sql.prepare("UPDATE sa_jobs SET data_json=? WHERE organization_id=?").run(JSON.stringify({type:"patikra"}),org);
 assert.equal((await purgeCoreRecord(next)).status,200);
 assert.equal(sql.prepare("SELECT count(*) n FROM sa_schedule_occurrences WHERE organization_id=?").get(org).n,0);
 assert.equal(sql.prepare("SELECT count(*) n FROM sa_jobs WHERE organization_id=?").get(foreign).n,1);
 }finally{sql.close();}
});
