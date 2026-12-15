import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {automaticStairMultiplier,stairMultiplierFor,floorOptions,staircaseWeights,sumStairWeights} from "../src/lib/stair-multiplier.mjs";
import {normalizeEntranceDetails,normalizeTerritoryInfo,preserveEntranceInfo} from "../src/lib/address-extensions.mjs";
import {defaultCleaningServices} from "../src/lib/cleaning-defaults.mjs";
import {captureTabelis,captureCompletion,currentStairPlan,quantityOf} from "../src/lib/tabelis-snapshot.mjs";
import {makeTabelis} from "../src/lib/tabelis-report.mjs";
const now="2026-12-15T12:00:00Z",today="2026-12-15";
const a={id:"a",street:"Test",city:"Kaunas",name:"Test",type:"abu",buildingFloorCount:9,entrances:4,entranceDetails:[{number:1,code:"",floorCount:5},{number:2,code:""},{number:3,code:"",floorCount:12},{number:4,code:"",floorCount:5,stairMultiplier:3}]};
const j={id:"j",addressId:"a",type:"laiptine",assignedPersonId:"p",worker:"Test",date:today,status:"laukia",entranceNumbers:[1,2,3,4],history:[]};
test("floor threshold and overrides for the common house only",()=>{
 for(let n=1;n<=16;n++)assert.equal(automaticStairMultiplier(n),n>=9?2:1);
 assert.deepEqual(floorOptions(null),Array.from({length:16},(_,i)=>i+1));assert.equal(floorOptions(20).at(-1),20);
 assert.equal(stairMultiplierFor({...a,stairMultiplier:1}),1);assert.equal(stairMultiplierFor({...a,stairMultiplier:3},{stairMultiplier:2}),3);
 assert.equal(stairMultiplierFor({...a,stairMultiplier:3},{floorCount:5,stairMultiplier:null}),3);
 assert.deepEqual(staircaseWeights(a).map(x=>x.units),[2,2,2,2]);assert.equal(sumStairWeights(staircaseWeights(a)),8);assert.equal(quantityOf(a,"laiptine",[2,4]),4);assert.equal(quantityOf(a,"teritorija"),1);
});
test("validated optional weights preserve old clients and explicit resets",()=>{
 for(const v of [null,1,2,3]){assert.equal(normalizeTerritoryInfo({stairMultiplier:v}).stairMultiplier,v);assert.equal(normalizeEntranceDetails([{number:1,code:"",stairMultiplier:v}])[0].stairMultiplier,v);}
 for(const v of [0,4,"2",2.5,true])assert.throws(()=>normalizeTerritoryInfo({stairMultiplier:v}));
 assert.equal(preserveEntranceInfo([{number:1,code:"",stairMultiplier:3}],[{number:1,code:"new"}])[0].stairMultiplier,3);
 assert.equal(preserveEntranceInfo([{number:1,code:"",stairMultiplier:3}],[{number:1,code:"new",stairMultiplier:null}])[0].stairMultiplier,null);
});
test("trusted weighted snapshots and partial completion remain immutable",()=>{
 const plan=captureTabelis(j,a,now);assert.equal(plan.stairs,8);assert.deepEqual(plan.stairWeights.map(w=>w.units),[2,2,2,2]);
 const changed={...a,buildingFloorCount:5,stairMultiplier:1,entranceDetails:a.entranceDetails.map(r=>({...r,stairMultiplier:1}))};
 const full=captureCompletion({...j,tabelisPlan:plan},changed,now);assert.equal(full.stairs,8);
 const partial=captureCompletion({...j,tabelisPlan:plan},changed,now,[2,4]);assert.equal(partial.stairs,4);assert.equal(partial.partialEntrances,true);
 const both={...j,type:"abu"};const p=captureTabelis(both,a,now);const territoryOnly=captureCompletion({...both,tabelisPlan:p},a,now,[],true);assert.equal(territoryOnly.stairs,0);assert.equal(territoryOnly.territory,1);
 assert.throws(()=>captureCompletion({...j,tabelisPlan:plan},a,now,[9]));
});
test("only untouched open work can receive weights, old completed history is unchanged",()=>{
 const legacy={...j,tabelisPlan:{version:1,addressId:"a",type:"laiptine",stairs:4,entranceNumbers:[1,2,3,4]}};
 assert.equal(currentStairPlan(legacy,a,today).stairs,8);
 for(const old of [{...legacy,status:"atlikta"},{...legacy,date:"2026-12-14"},{...legacy,history:[{workAction:"transfer"}]}])assert.equal(currentStairPlan(old,a,today),legacy.tabelisPlan);
});
test("tabelis reports weighted actual and partial remainder without double count",()=>{
 const plan=captureTabelis(j,a,now),completion=captureCompletion({...j,tabelisPlan:plan},a,now,[2,4]);
 const source={jobs:[{...j,status:"atlikta",completedAt:now,tabelisPlan:plan,tabelisCompletion:completion}],addresses:[a],people:[{id:"p",name:"Test",role:"darbuotojas",status:"aktyvus"}],schedules:[]};
 const report=makeTabelis(source,"2026-12",today,"laiptine");
 assert.equal(report.stats.done,4);assert.equal(report.stats.planned,8);assert.equal(report.stats.missed,4);
});
test("personnel defaults apply only to new schedule and keep manual selection",()=>{
 const both=["laiptine","teritorija"];assert.deepEqual(defaultCleaningServices(both,"valytojas"),["laiptine"]);assert.deepEqual(defaultCleaningServices(both,"kiemsargis"),["teritorija"]);assert.deepEqual(defaultCleaningServices(both,"valytojas_kiemsargis"),both);assert.deepEqual(defaultCleaningServices(["teritorija"],"valytojas"),["teritorija"]);
 const s=readFileSync(new URL("../src/components/app/WorkAssignmentDialog.tsx",import.meta.url),"utf8");assert.ok(s.indexOf("if(editRule)")<s.indexOf("const types=service&&available.includes(service)"));assert.match(s,/const toggleService=/);
});
test("document editor is in profile, summary is admin scoped, history actions remain guarded",()=>{
 const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8"),p=read("src/routes/people-candidate.tsx"),d=read("server/driver-document-handler.ts"),a=read("src/components/app/EmployeeAssignments.tsx");
 assert.match(p,/editOpen onBusyChange=\{setDriverBusy\} saveRef=\{driverSaveRef\}/);assert.match(p,/driverLicense=\{privateAdmin&&driverComplete.includes\(p.id\)\}/);assert.doesNotMatch(p,/<DriverDocumentsCard key=\{p.id\}/);
 assert.match(d,/WHERE a.role='admin'/);assert.match(d,/current\?\.org!==who.org/);assert.match(a,/disabled=\{busy\|\|!\(canRule\(row\)\|\|canDate\(row\)\)\}/);assert.match(a,/Istorinis arba neaktyvus grafikas/);assert.match(a,/Redaguoti būsimą grafiką/);
});

test("common triple and explicit single apply to every physical staircase, completed facts unchanged",()=>{const triple={...a,stairMultiplier:3},p=captureTabelis(j,triple,now);assert.equal(p.stairs,12);assert.equal(captureCompletion({...j,tabelisPlan:p},{...a,stairMultiplier:1},now).stairs,12);assert.equal(currentStairPlan({...j,tabelisPlan:p},{...a,stairMultiplier:1},today).stairs,4);});
