import test from "node:test";import assert from "node:assert/strict";import {DatabaseSync} from "node:sqlite";import {readFileSync} from "node:fs";
const migration=readFileSync(new URL("../../research/sa-v4542-schedules/0019-candidate.sql",import.meta.url),"utf8");
const old=readFileSync(new URL("../../db/migrations/0005_sa_v3_assignment_relations.sql",import.meta.url),"utf8");
test("0019 copies old schedule and occurrence IDs, keeps tenant foreign keys and permits new cadence",()=>{
 const db=new DatabaseSync(":memory:");try{
 db.exec("PRAGMA foreign_keys=ON;CREATE TABLE sa_schema_versions(version TEXT PRIMARY KEY);CREATE TABLE sa_people(organization_id TEXT,id TEXT,PRIMARY KEY(organization_id,id));CREATE TABLE sa_addresses(organization_id TEXT,id TEXT,PRIMARY KEY(organization_id,id));CREATE TABLE sa_memberships(organization_id TEXT,user_id TEXT,PRIMARY KEY(organization_id,user_id));CREATE TABLE sa_jobs(organization_id TEXT,id TEXT,PRIMARY KEY(organization_id,id));CREATE TABLE sa_photo_metadata(organization_id TEXT,id TEXT PRIMARY KEY);");
 db.exec(old);
 db.exec("INSERT INTO sa_people VALUES('o','p');INSERT INTO sa_addresses VALUES('o','a');INSERT INTO sa_jobs VALUES('o','j');INSERT INTO sa_schedule_rules(id,organization_id,address_id,person_id,recurrence,service_types,stair_days,yard_days,start_date,travel_mode,company_pass) VALUES('r','o','a','p','weekly','[\"laiptine\"]','[1]','[]','2026-12-01','self',0);INSERT INTO sa_schedule_occurrences VALUES('o','r','2026-12-07','laiptine','j');");
 const rules=db.prepare("SELECT * FROM sa_schedule_rules").all(),occ=db.prepare("SELECT * FROM sa_schedule_occurrences").all();
 db.exec("BEGIN");try{db.exec(migration);db.exec("COMMIT");}catch(e){db.exec("ROLLBACK");throw e}
 assert.deepEqual(db.prepare("SELECT * FROM sa_schedule_rules").all(),rules);assert.deepEqual(db.prepare("SELECT * FROM sa_schedule_occurrences").all(),occ);assert.deepEqual(db.prepare("PRAGMA foreign_key_check").all(),[]);
 for(const recurrence of ["biweekly","monthly"])db.prepare("INSERT INTO sa_schedule_rules(id,organization_id,address_id,person_id,recurrence,service_types,stair_days,yard_days,start_date,travel_mode,company_pass) VALUES(?,'o','a','p',?,'[\"laiptine\"]','[1]','[]','2026-12-01','self',0)").run(recurrence,recurrence);
 assert.throws(()=>db.exec("INSERT INTO sa_schedule_occurrences VALUES('o','other','2026-12-07','laiptine','j')"));assert.deepEqual(db.prepare("PRAGMA foreign_key_check").all(),[]);
 assert.equal(db.prepare("SELECT version FROM sa_schema_versions WHERE version='0019'").get().version,"0019");
 }finally{db.close();}
});
