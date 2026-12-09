import test from "node:test";
import assert from "node:assert/strict";
import {entranceNumbersFor,normalizeJobEntrances,selectedEntranceInfo} from "../src/lib/job-entrances.mjs";
import {captureTabelis} from "../src/lib/tabelis-snapshot.mjs";
import {makeTabelis} from "../src/lib/tabelis-report.mjs";
const now="2026-12-09T12:00:00Z",today="2026-12-09";
const address={id:"a",street:"Test",city:"Test",name:"Test",type:"laiptine",status:"aktyvus",entranceDetails:[{number:2,code:"TEST-ONLY"},{number:5,code:"TEST-ONLY-2"}]};
const person={id:"p",name:"Test worker",role:"darbuotojas",status:"aktyvus"};
const job={id:"j",addressId:"a",assignedPersonId:"p",worker:person.name,type:"laiptine",date:today,status:"laukia",entranceNumbers:[5],history:[]};
test("use actual numbered entrances instead of invented consecutive numbers",()=>assert.deepEqual(entranceNumbersFor(address),[2,5]));
test("reject unavailable and duplicate entrances",()=>{assert.throws(()=>normalizeJobEntrances([3],address,"laiptine"));assert.throws(()=>normalizeJobEntrances([5,5],address,"laiptine"));});
test("no door code in historical snapshot",()=>assert.ok(!JSON.stringify(captureTabelis(job,address,now)).includes("TEST-ONLY")));
test("selected quantity survives subsequent address edits",()=>{const fact=captureTabelis(job,address,now);assert.equal(fact.stairs,1);assert.equal(captureTabelis(job,{...address,entranceDetails:[]},now,fact).stairs,1);});
test("only selected current entrance code returned by selection helper",()=>{const selected=selectedEntranceInfo(address,[5]);assert.equal(selected.length,1);assert.equal(selected[0].code,"TEST-ONLY-2");});
const archived={...job,tabelisPlan:captureTabelis(job,address,now),archivedAt:now,history:[{at:now,auditAction:"archived",personId:"p",personName:person.name,actorId:"admin",quantity:1}]};
const source={jobs:[archived],people:[person],addresses:[address],schedules:[]};
test("archive history independent of active totals",()=>{const r=makeTabelis(source,"2026-12",today,"laiptine");assert.equal(r.stats.planned,0);assert.equal(r.rows.length,0);assert.equal(r.history.length,1);assert.equal(r.history[0].actorId,"admin");});
test("legacy report behavior remains versioned",()=>assert.equal(makeTabelis(source,"2026-12",today,"laiptine",{reportVersion:2}).history.length,0));

import {captureCompletion} from "../src/lib/tabelis-snapshot.mjs";
test("partial completion records selected subset and remaining quantity without double-counting",()=>{const j={...job,entranceNumbers:[2,5]},plan=captureTabelis(j,address,now),done=captureCompletion({...j,tabelisPlan:plan},address,now,[5]);assert.equal(done.stairs,1);assert.equal(done.partialEntrances,true);assert.throws(()=>captureCompletion({...j,tabelisPlan:plan},address,now,[3]));const r=makeTabelis({...source,jobs:[{...j,status:"atlikta",completedAt:now,tabelisPlan:plan,tabelisCompletion:done}]},"2026-12",today,"laiptine");assert.equal(r.stats.planned,2);assert.equal(r.stats.done,1);assert.equal(r.stats.missed,1);assert.equal(r.stats.percent,50);});

import {validateScheduleDraft,planOccurrences} from "../server/schedule-contract.mjs";
import {scheduleBatch} from "../server/schedule-write-sql.mjs";
test("recurring selected stairs, territory and SQL bindings are independent",()=>{const a={...address,type:"abu",updatedAt:now,entrances:2},p={...person,updatedAt:now},state={addresses:[a],people:[p]},draft={address_id:a.id,person_id:p.id,recurrence:"weekly",service_types:["laiptine","teritorija"],stair_days:[3],yard_days:[3],single_date:null,start_date:today,start_time:null,travel_mode:"self",company_pass:false,pass_valid_until:null,notes:"Keep notes",stair_entrance_numbers:[5]},rule={...validateScheduleDraft(draft,state,today),id:"r",active:true,updated_at:now,created_at:now},occ=planOccurrences(rule,state,[],today).map((o,i)=>({...o,id:"job"+i}));assert.equal(rule.notes,"Keep notes");assert.ok(occ.filter(o=>o.service==="laiptine").every(o=>o.entranceNumbers.length===1&&o.entranceNumbers[0]===5));assert.ok(occ.filter(o=>o.service==="teritorija").every(o=>o.entranceNumbers===undefined));const batch=scheduleBatch({rule,creating:true,occurrences:occ,now,addressAssignmentId:"aa"},{org:"o",actor:"u",sessionHash:"h",auditId:"audit",state},"SELECT ? AS token,'u' AS userId,'o' AS organizationId,'admin' AS role");assert.ok(batch.every(s=>(s.sql.match(/\?/g)||[]).length===s.args.length));assert.ok(batch[0].sql.includes("version='0021'"));});
test("combined cleaning records partial stairs and territory independently",()=>{const a={...address,type:"abu"},j={...job,type:"abu",entranceNumbers:[2,5]},plan=captureTabelis(j,a,now),done=captureCompletion({...j,tabelisPlan:plan},a,now,[5],false);assert.equal(done.stairs,1);assert.equal(done.territory,0);assert.equal(done.partialEntrances,true);assert.equal(done.partialTerritory,true);const s={...source,addresses:[a],jobs:[{...j,status:"atlikta",completedAt:now,tabelisPlan:plan,tabelisCompletion:done}]};assert.equal(makeTabelis(s,"2026-12",today,"teritorija").stats.missed,1);assert.equal(makeTabelis(s,"2026-12",today,"laiptine").stats.done,1);});
