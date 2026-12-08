import test from "node:test";import assert from "node:assert/strict";
import {buildImportPlan} from "../server/bulk-import-plan.mjs";
import {importBatch,confirmImportBatch} from "../server/bulk-import-sql.mjs";
const today="2026-12-08",now=today+"T12:00:00.000Z",p={id:"p",name:"Test",role:"darbuotojas",status:"aktyvus",updatedAt:now,employeeCode:"",phone:""},state={people:[p],addresses:[],schedules:[]};
const a={street:"Testo g. 1",proposedCity:"Kaunas",tier:"primary",type:"abu",entranceDetails:[{number:2,code:"001",floorCount:5}],territoryAreaM2:null,nonNumberedEntranceSource:[],territoryScheduleSource:[]};
const r={street:a.street,proposedCity:a.proposedCity,personId:p.id,expectedName:p.name,service:"laiptine",state:"draft",startDate:null,weeklySourceDays:[1]};
const manifest={format:"sa-v4542-source-review-v1",stage:"READ_ONLY_DRAFT_NOT_EXECUTABLE",client:"svari-aplinka",personPatches:[{personId:p.id,expectedName:p.name,expectedUpdatedAt:now,employeeCode:"005",phone:"+37060000000"}],objects:[a],assignmentDrafts:[r],reviews:[]};
const make=(m=manifest,s=state)=>buildImportPlan(m,s,{includeAdditional:false,startDate:today},{today,now},(kind,key)=>kind+"_"+key);
test("eligible data produces a single plan; review rows do not become recurring work",()=>{const v=make();assert.deepEqual(v.counts,{people:1,phones:1,addresses:1,entrances:1,schedules:1,skipped:0});assert.equal(v.people[0].employeeCode,"005");assert.equal(v.schedules[0].start_date,today);assert.equal(make({...manifest,assignmentDrafts:[{...r,review:"conflict"}]}).schedules.length,0);});
test("existing address and nonempty personnel fields are preserved",()=>{assert.equal(make(manifest,{...state,addresses:[{id:"old",street:a.street,city:a.proposedCity}]}).addresses.length,0);assert.throws(()=>make(manifest,{...state,people:[{...p,phone:"+37061111111"}]}),/IMPORT_PERSON_NONEMPTY_CONFLICT/);});
test("atomic SQL contract rejects absent backup and checks all counts",()=>{const v=make(),ctx={org:"o",actor:"u",sessionHash:"s",auditId:"i",approvedDigest:"a".repeat(64),now};assert.throws(()=>importBatch(v,state,ctx,"SELECT ?"),/IMPORT_PRECONDITION/);const batch=importBatch(v,state,{...ctx,backupVerified:true},"SELECT ?");assert.equal(batch.length,5);const results=counts=>counts.map(changes=>({success:true,meta:{changes}}));assert.equal(confirmImportBatch(v,results([1,1,1,1,1])).conflict,false);assert.equal(confirmImportBatch(v,results([0,0,0,0,0])).conflict,true);assert.throws(()=>confirmImportBatch(v,results([1,1,0,1,1])));});

import {DatabaseSync} from "node:sqlite";
test("bulk import SQL applies one transaction, preserves other tenants and rejects stale snapshots",()=>{
 const db=new DatabaseSync(":memory:");
 try{
 db.exec("PRAGMA foreign_keys=ON;CREATE TABLE actors(session TEXT,organizationId TEXT,userId TEXT,role TEXT);CREATE TABLE sa_people(id TEXT PRIMARY KEY,organization_id TEXT,data_json TEXT,status TEXT,updated_at TEXT,deleted_at TEXT,UNIQUE(organization_id,id));CREATE TABLE sa_addresses(id TEXT PRIMARY KEY,organization_id TEXT,data_json TEXT,status TEXT,updated_at TEXT,archived_at TEXT,deleted_at TEXT,UNIQUE(organization_id,id));CREATE TABLE sa_schedule_rules(id TEXT PRIMARY KEY,organization_id TEXT,address_id TEXT,person_id TEXT,recurrence TEXT,service_types TEXT,stair_days TEXT,yard_days TEXT,single_date TEXT,start_date TEXT,start_time TEXT,travel_mode TEXT,company_pass INTEGER,pass_valid_until TEXT,notes TEXT,active INTEGER,created_at TEXT,updated_at TEXT,FOREIGN KEY(organization_id,address_id) REFERENCES sa_addresses(organization_id,id),FOREIGN KEY(organization_id,person_id) REFERENCES sa_people(organization_id,id));CREATE TABLE sa_address_assignments(id TEXT PRIMARY KEY,organization_id TEXT,address_id TEXT,person_id TEXT,UNIQUE(organization_id,address_id,person_id),FOREIGN KEY(organization_id,address_id) REFERENCES sa_addresses(organization_id,id),FOREIGN KEY(organization_id,person_id) REFERENCES sa_people(organization_id,id));CREATE TABLE sa_activity_log(id TEXT PRIMARY KEY,organization_id TEXT,actor_id TEXT,action TEXT,subject_type TEXT,subject_id TEXT,details_json TEXT);");
 db.prepare("INSERT INTO actors VALUES('s','o','u','admin')").run();
 db.prepare("INSERT INTO sa_people VALUES('p','o',?,'aktyvus',?,NULL)").run(JSON.stringify({name:"Test",employeeCode:"",phone:"",privateNote:"preserve"}),now);
 db.prepare("INSERT INTO sa_people VALUES('other','foreign',?,'aktyvus',?,NULL)").run(JSON.stringify({employeeCode:"999",privateNote:"unchanged"}),now);
 const plan=make(),ctx={org:"o",actor:"u",sessionHash:"s",auditId:"i",approvedDigest:"a".repeat(64),backupVerified:true,now},access="SELECT organizationId,userId,role FROM actors WHERE session=?";
 const run=(override={})=>{db.exec("BEGIN");try{const out=importBatch(plan,state,{...ctx,...override},access).map(q=>{const r=db.prepare(q.sql).run(...q.args);return{success:true,meta:{changes:Number(r.changes)}}});const result=confirmImportBatch(plan,out);db.exec("COMMIT");return result;}catch(e){db.exec("ROLLBACK");throw e;}};
 db.exec("CREATE TRIGGER reject_schedule BEFORE INSERT ON sa_schedule_rules BEGIN SELECT RAISE(ABORT,'fixture failure'); END;");
 assert.throws(run);
 assert.equal(db.prepare("SELECT count(*) n FROM sa_addresses").get().n,0);
 assert.equal(db.prepare("SELECT count(*) n FROM sa_activity_log").get().n,0);
 assert.equal(JSON.parse(db.prepare("SELECT data_json FROM sa_people WHERE id='p'").get().data_json).employeeCode,"");
 db.exec("DROP TRIGGER reject_schedule");
 db.prepare("UPDATE sa_people SET updated_at='stale' WHERE id='p'").run();
 assert.equal(run().conflict,true);
 db.prepare("UPDATE sa_people SET updated_at=? WHERE id='p'").run(now);
 db.exec("UPDATE sa_people SET status='atostogos' WHERE id='p'");
 assert.equal(run().conflict,true);
 assert.equal(db.prepare("SELECT count(*) n FROM sa_addresses").get().n,0);
 assert.equal(db.prepare("SELECT count(*) n FROM sa_activity_log").get().n,0);
 db.exec("UPDATE sa_people SET status='aktyvus' WHERE id='p'");
 assert.equal(run().conflict,false);
 const updated=JSON.parse(db.prepare("SELECT data_json FROM sa_people WHERE id='p'").get().data_json);
 assert.equal(updated.employeeCode,"005");assert.equal(updated.privateNote,"preserve");
 assert.equal(JSON.parse(db.prepare("SELECT data_json FROM sa_people WHERE id='other'").get().data_json).employeeCode,"999");
 assert.equal(db.prepare("SELECT count(*) n FROM sa_addresses WHERE organization_id='o'").get().n,1);
 assert.equal(db.prepare("SELECT count(*) n FROM sa_schedule_rules WHERE organization_id='o'").get().n,1);
 assert.deepEqual(db.prepare("PRAGMA foreign_key_check").all(),[]);
 assert.throws(()=>run()); // an old audit ID cannot authorize a second batch
 assert.equal(run({auditId:"i2"}).conflict,true);
 assert.equal(db.prepare("SELECT count(*) n FROM sa_activity_log").get().n,1);
 }finally{db.close();}
});

import {importSnapshotQueries,unpackImportSnapshot} from "../server/bulk-import-snapshot.mjs";
test("import snapshot includes deleted rows and fails closed on incomplete or duplicate results",()=>{
 const q=importSnapshotQueries("o");
 assert.equal(q.length,3);assert.ok(q.every(x=>!x.sql.includes("deleted_at IS NULL")&&x.args[0]==="o"));
 const raw={id:"p",data_json:JSON.stringify({name:"Test",role:"darbuotojas",createdAt:now}),status:"aktyvus",updated_at:now,deleted_at:now};
 const result=rows=>({success:true,results:rows});
 assert.equal(unpackImportSnapshot([result([raw]),result([]),result([])]).people[0].deletedAt,now);
 assert.throws(()=>unpackImportSnapshot([result([raw,raw]),result([]),result([])]));
 assert.throws(()=>unpackImportSnapshot([result([]),{success:false},result([])]));
});
test("person source review prevents both personnel edits and related recurring assignments",()=>{
 const v=make({...manifest,personPatches:[{...manifest.personPatches[0],review:"unconfirmed"}]});
 assert.equal(v.people.length,0);assert.equal(v.schedules.length,0);assert.ok(v.skipped.some(x=>x.kind==="person"));
});
