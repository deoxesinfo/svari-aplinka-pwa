import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {addressCardAccess,addressCardContext} from "../src/lib/address-card-access.mjs";
import {applicationProjection} from "../server/application-projection.mjs";
const address={id:"synthetic",type:"abu",accessCode:"LEGACY",entranceDetails:[{number:3,code:"THIRD",waterLocation:"rūsyje",toolLocation:"sandėlyje",floorCount:5},{number:1,code:"FIRST"}],territoryToolsLocation:"po laiptais",territoryAreaM2:0};
test("already authorized codes are visible with individual stairwell context and correct territory fallback",()=>{
 const v=addressCardAccess(address,true);assert.equal(v.stairs[0].number,3);assert.equal(v.stairs[0].code,"THIRD");assert.equal(v.stairs[0].water,"rūsyje");assert.equal(v.territory.code,"FIRST");assert.equal(v.territory.area,0);assert.equal(v.legacyCode,"LEGACY");
 assert.equal(addressCardAccess({...address,territoryAccessCode:"YARD"},true).territory.code,"YARD");
});
test("existing server scope is preserved, redacted, archived and unauthorized codes never appear",()=>{
 for(const a of [addressCardAccess(address,false),addressCardAccess({...address,archivedAt:"date"},true),addressCardAccess({...address,deletedAt:"date"},true),addressCardAccess(applicationProjection("addresses",address,{role:"worker",permissions:{addresses:"view"}},"addresses"),true)]){
 assert.doesNotMatch(JSON.stringify(a),/THIRD|FIRST|LEGACY|YARD/);
 }
 assert.equal(addressCardAccess({...address,type:"teritorija"},true).stairs.length,0);
 assert.equal(addressCardAccess({...address,type:"laiptine"},true).territory,null);
});
test("original shared card retains actions; inline summary has no fetch, edit, export or extra permission",()=>{
 const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
 const c=read("src/components/app/AddressCard.tsx"),r=read("src/routes/addresses-candidate.tsx");
 assert.match(c,/inlineAccess&&!selection&&<AddressAccessSummary/);
 assert.match(r,/inlineAccess=\{allowed\} showAccessCodes=\{applicationAddressAction\(session,"update"\)\}/);
 assert.doesNotMatch(c.slice(c.indexOf("function AddressAccessSummary")),/fetch\(|mutate\(|localStorage|sessionStorage/);
 assert.match(c,/<MapPinLink/);assert.match(c,/<MapsLink/);assert.match(c,/<Eye/);
});

test("assignment names and next scheduled job use only visible records; no fabricated names or dates",()=>{
 const people=[{id:"p",name:"Test A"},{id:"gone",name:"Hidden",deletedAt:"date"}],assignments=new Map([["a",new Set(["p","unknown","gone"])]]);
 const jobs=[{addressId:"a",status:"laukia",date:"2026-12-13",startTime:"09:00"},{addressId:"a",status:"laukia",date:"2026-12-12",startTime:"15:00"},{addressId:"a",status:"laukia",date:"2026-12-12",startTime:"08:00"},{addressId:"a",status:"laukia",date:"2026-12-11",archivedAt:"date"},{addressId:"a",status:"atlikta",date:"2026-12-11"},{addressId:"a",status:"laukia",date:"2026-12-10"}];
 const visible=addressCardContext(people,jobs,assignments,"2026-12-11",{showPeople:true,showJobs:true});
 assert.deepEqual(visible.names.get("a"),["Test A"]);assert.deepEqual(visible.next.get("a"),{date:"2026-12-12",time:"08:00"});
 const hidden=addressCardContext(people,jobs,assignments,"2026-12-11",{showPeople:false,showJobs:false});
 assert.equal(hidden.names.size,0);assert.equal(hidden.next.size,0);
});
