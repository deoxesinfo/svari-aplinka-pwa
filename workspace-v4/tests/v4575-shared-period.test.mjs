import test from "node:test";import assert from "node:assert/strict";
import {validPeriodCommand,parseSharedPeriod,sharedPeriodQuery,sharedPeriodStatement} from "../server/tabelis-shared-period.mjs";
import {DatabaseSync} from "node:sqlite";
const today="2026-12-11",month="2026-12",id=n=>"12345678-1234-4234-8234-"+String(n).padStart(12,"0"),org=id(1),actor=id(2);
const cmd={action:"setViewPeriod",confirmed:true,month,start:today,previousId:null};
test("shared setting accepts only current-month valid date, exact command and explicit confirmation",()=>{assert.equal(validPeriodCommand(cmd,today),true);assert.equal(validPeriodCommand({...cmd,start:null},today),true);for(const c of [{...cmd,start:"2026-12-12"},{...cmd,start:"2026-12-99"},{...cmd,confirmed:false},{...cmd,month:"2026-11"},{...cmd,previousId:"bad"},{...cmd,role:"admin"}])assert.equal(validPeriodCommand(c,today),false);});
test("atomic append only, current revision, closed month and organization isolation",()=>{const db=new DatabaseSync(":memory:");try{db.exec("CREATE TABLE sa_activity_log(id TEXT PRIMARY KEY,organization_id TEXT,actor_id TEXT,action TEXT,subject_type TEXT,subject_id TEXT,details_json TEXT,created_at TEXT); CREATE TABLE sa_person_accounts(organization_id TEXT,user_id TEXT,person_id TEXT);CREATE TABLE sa_people(organization_id TEXT,id TEXT,deleted_at TEXT,status TEXT,data_json TEXT);CREATE TABLE sa_user_route_permissions(organization_id TEXT,user_id TEXT,route_key TEXT,access TEXT);");const accessSQL="SELECT ? AS sessionHash,'"+actor+"' AS userId,'"+org+"' AS organizationId,'admin' AS role",ctx={org,actor,sessionHash:"synthetic",accessSQL,staff:false,month,today},write=(command,n,override={})=>{const q=sharedPeriodStatement({...ctx,command,id:id(n),now:today+"T10:00:0"+n+".000Z",...override});return db.prepare(q.sql).all(...q.args)};assert.equal(write(cmd,3).length,1);assert.equal(write(cmd,4).length,0);const q=sharedPeriodQuery(ctx),current=parseSharedPeriod(db.prepare(q.sql).get(...q.args),month,today);assert.deepEqual(current,{id:id(3),start:today});assert.equal(write({...cmd,previousId:id(3),start:null},4).length,1);assert.equal(db.prepare("SELECT count(*) n FROM sa_activity_log").get().n,2);assert.equal(write(cmd,5,{org:id(9)}).length,0);db.prepare("INSERT INTO sa_activity_log VALUES(?,?,?,?,?,?,?,?)").run(id(6),org,actor,"tabelis.confirm","tabelis",month,"{}",today);assert.equal(write({...cmd,previousId:id(4)},7).length,0);}finally{db.close()}});

test("eligible director can save a display preference, ordinary manager and view-only staff cannot",()=>{
 const db=new DatabaseSync(":memory:");try{
 db.exec("CREATE TABLE sa_activity_log(id TEXT PRIMARY KEY,organization_id TEXT,actor_id TEXT,action TEXT,subject_type TEXT,subject_id TEXT,details_json TEXT,created_at TEXT); CREATE TABLE sa_person_accounts(organization_id TEXT,user_id TEXT,person_id TEXT); CREATE TABLE sa_people(organization_id TEXT,id TEXT,deleted_at TEXT,status TEXT,data_json TEXT);CREATE TABLE sa_user_route_permissions(organization_id TEXT,user_id TEXT,route_key TEXT,access TEXT);");
 const person=id(10);
 db.prepare("INSERT INTO sa_person_accounts VALUES(?,?,?)").run(org,actor,person);
 db.prepare("INSERT INTO sa_people VALUES(?,?,NULL,'aktyvus',?)").run(org,person,JSON.stringify({role:"vadybininkas",positionTitle:"Vadybininkas"}));
 db.prepare("INSERT INTO sa_user_route_permissions VALUES(?,?,?,?)").run(org,actor,"tabelis","edit");
 const accessSQL="SELECT ? AS sessionHash,'"+actor+"' AS userId,'"+org+"' AS organizationId,'manager' AS role,'{\"addresses\":\"view\"}' AS permissions_json";
 const ctx={org,actor,sessionHash:"synthetic",accessSQL,staff:true,today,month},write=(command,n)=>{const q=sharedPeriodStatement({...ctx,command,id:id(n),now:today+"T10:00:00.000Z"});return db.prepare(q.sql).all(...q.args)};
 assert.equal(write(cmd,3).length,0);
 db.prepare("UPDATE sa_people SET data_json=? WHERE id=?").run(JSON.stringify({role:"vadybininkas",positionTitle:"Direktorė"}),person);
 assert.equal(write(cmd,3).length,1);
 db.prepare("UPDATE sa_user_route_permissions SET access='view' WHERE user_id=?").run(actor);
 assert.equal(write({...cmd,previousId:id(3),start:null},4).length,0);
 const q=sharedPeriodQuery(ctx);assert.deepEqual(parseSharedPeriod(db.prepare(q.sql).get(...q.args),month,today),{id:id(3),start:today});
 db.prepare("UPDATE sa_user_route_permissions SET access='none' WHERE user_id=?").run(actor);
 assert.equal(db.prepare(q.sql).get(...q.args),undefined);
 assert.equal(db.prepare("SELECT count(*) n FROM sa_activity_log").get().n,1);
 }finally{db.close()}
});

import {readFileSync} from "node:fs";
test("partial exports retain an explicit period label and cannot be mistaken for an official full month",()=>{const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");assert.match(read("src/lib/tabelis-report.mjs"),/Dalinė laikotarpio peržiūra nuo/);assert.match(read("src/lib/tabelis-export.mjs"),/Dalinė suvestinė nuo/);assert.match(read("src/routes/tabelis-candidate.tsx"),/viewStart\?"-nuo-"\+viewStart/);assert.match(read("src/routes/tabelis-candidate.tsx"),/blocked\|\|viewStart\|\|!view\?\.eligible/);});
