import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {validateAttendanceBatch} from "../src/lib/employee-tabelis.mjs";
import {sameVisitOverlap} from "../src/lib/schedule-conversion.mjs";
const read=p=>readFileSync(new URL(p,import.meta.url),"utf8");
test("range rejects repeated dates and mixed people",()=>{
 const a={personId:"person-a",day:"2026-12-07",code:"A",expectedId:null}, b={...a,day:"2026-12-08"};
 assert.equal(validateAttendanceBatch({commands:[a,b]},"2026-12-18").length,2);
 assert.throws(()=>validateAttendanceBatch({commands:[a,a]},"2026-12-18"));
 assert.throws(()=>validateAttendanceBatch({commands:[a,{...b,personId:"person-b"}]},"2026-12-18"));
});
test("both tables share day rendering and central archive route",()=>{
 for(const p of ["tabelis-candidate.tsx","employee-tabelis-candidate.tsx"])assert.match(read("../src/routes/"+p),/universal-tabelis-day/);
 assert.ok(read("../src/lib/navigation-groups.mjs").includes("/archyvas/adresai"));
 assert.ok(!read("../src/routes/addresses-candidate.tsx").includes("setArchived("));
});
test("distinct services and separate visit times are not duplicates",()=>{
 const a={active:true,address_id:"address",person_id:"worker",recurrence:"once",single_date:"2026-12-23",start_date:"2026-12-23",service_types:["laiptine"],start_time:"09:00"};
 assert.equal(sameVisitOverlap(a,{...a},"2026-12-18"),true);
 assert.equal(sameVisitOverlap(a,{...a,start_time:"10:00"},"2026-12-18"),false);
 assert.equal(sameVisitOverlap(a,{...a,service_types:["teritorija"]},"2026-12-18"),false);
});

import {makeTabelis} from "../src/lib/tabelis-report.mjs";
import {dayOutcome,predictJobOutcome} from "../src/lib/job-day-outcomes.mjs";
test("different workers on same address/day retain distinct planned rows",()=>{
 const people=["p","q"].map(id=>({id,name:id,role:"darbuotojas",status:"aktyvus",position:"valytojas"}));
 const addresses=[{id:"a",name:"Object",type:"abu",status:"aktyvus",entrances:2,assignedPersonIds:["p","q"]}];
 const schedules=people.map((p,i)=>({id:"r"+i,addressId:"a",personId:p.id,active:true,serviceTypes:["laiptine"],recurrence:"once",singleDate:"2026-12-23",startDate:"2026-12-23",stairDays:[],yardDays:[]}));
 const r=makeTabelis({people,addresses,schedules,jobs:[]},"2026-12","2026-12-18","laiptine",{positionFilter:true});
 assert.equal(r.rows.filter(x=>x.cells["2026-12-23"]?.length).length,2);assert.equal(r.stats.planned,4);
});
test("early completion is shown on actual date without moving planned date",()=>{
 const j={id:"j",date:"2026-12-23",status:"laukia",updatedAt:"2026-12-17T12:00:00.000Z",history:[]};
 const result=predictJobOutcome(j,{action:"status",status:"atlikta",completionDay:"2026-12-14"},"2026-12-18T12:00:00.000Z");
 assert.equal(result.date,j.date);assert.equal(dayOutcome(result,"2026-12-14","2026-12-18"),"done");assert.equal(dayOutcome(result,j.date,"2026-12-18"),null);
});

import {DatabaseSync} from "node:sqlite";
import {employeeBatchWrite,employeeBatchLatestQuery} from "../server/employee-tabelis-contract.mjs";
test("attendance range writes all selected days or none on stale revision",()=>{
 const db=new DatabaseSync(":memory:");
 try{
 db.exec("CREATE TABLE sa_people(id TEXT,organization_id TEXT,status TEXT,deleted_at TEXT,updated_at TEXT,data_json TEXT);CREATE TABLE sa_activity_log(id TEXT PRIMARY KEY,organization_id TEXT,actor_id TEXT,action TEXT,subject_type TEXT,subject_id TEXT,details_json TEXT,created_at TEXT);CREATE TABLE sa_account_lifecycle_events(organization_id TEXT,subject_user_id TEXT,event_type TEXT,details_json TEXT);CREATE TABLE sa_user_route_permissions(organization_id TEXT,user_id TEXT,route_key TEXT,access TEXT);CREATE TABLE sa_person_accounts(organization_id TEXT,user_id TEXT,person_id TEXT);");
 const p={id:"p",name:"Test",role:"darbuotojas",status:"aktyvus",updatedAt:"2026-12-18T00:00:00Z",employmentPeriods:[]};
 db.prepare("INSERT INTO sa_people VALUES(?,?,?,?,?,?)").run("p","o","aktyvus",null,p.updatedAt,"{}");
 const ctx={org:"o",actor:"u",sessionHash:"token",accessSQL:"SELECT 'o' organizationId,'u' userId,'admin' role,'{}' permissions_json WHERE ?='token'"};
 const commands=["2026-12-07","2026-12-08"].map(day=>({personId:"p",day,code:"A",expectedId:null}));
 const run=q=>db.prepare(q.sql).all(...q.args);
 assert.equal(run(employeeBatchLatestQuery(ctx,commands)).length,2);
 assert.equal(run(employeeBatchWrite(ctx,commands,p,["one","two"],"2026-12-18T10:00:00Z","2026-12-18")).length,2);
 assert.equal(run(employeeBatchWrite(ctx,[commands[0],{...commands[1],expectedId:"00000000-0000-0000-0000-000000000000"}],p,["three","four"],"2026-12-18T10:01:00Z","2026-12-18")).length,0);
 assert.equal(db.prepare("SELECT count(*) n FROM sa_activity_log").get().n,2);
 }finally{db.close();}
});
