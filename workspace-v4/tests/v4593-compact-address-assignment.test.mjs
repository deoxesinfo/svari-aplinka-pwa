import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {addressServiceContext,addressCardAccess} from "../src/lib/address-card-access.mjs";
const today="2026-12-15",people=[{id:"p",name:"Test A"},{id:"q",name:"Test B"}];
const rules=[{id:"s",address_id:"a",person_id:"p",active:true,recurrence:"weekly",service_types:["laiptine"]},{id:"old",address_id:"a",person_id:"q",active:true,recurrence:"once",single_date:"2026-12-14",service_types:["teritorija"]}];
const jobs=[{addressId:"a",assignedPersonId:"p",type:"laiptine",status:"laukia",date:"2026-12-21"},{addressId:"a",assignedPersonId:"q",type:"teritorija",status:"atlikta",date:today}];
test("service workers are independent, completed and expired assignments never imply an active yard assignment",()=>{
 const a=addressServiceContext(people,jobs,rules,today,{showPeople:true,showJobs:true}).get("a");
 assert.deepEqual(a.laiptine.workers,[{id:"p",name:"Test A"}]);assert.equal(a.laiptine.next.date,"2026-12-21");assert.equal(a.teritorija.workers.length,0);assert.equal(a.teritorija.rules.length,0);
});
test("combined rule, multiple workers and future individual job are represented without duplicate names",()=>{
 const a=addressServiceContext(people,[...jobs,{addressId:"a",assignedPersonId:"q",type:"teritorija",status:"laukia",date:"2026-12-19",startTime:"08:00"}],[...rules,{...rules[0],id:"both",service_types:["laiptine","teritorija"]}],today,{showPeople:true,showJobs:true}).get("a");
 assert.equal(a.laiptine.workers.length,1);assert.deepEqual(a.teritorija.workers.map(w=>w.id),["p","q"]);assert.deepEqual(a.teritorija.next,{date:"2026-12-19",time:"08:00"});
});
test("missing permissions do not expose worker names or future visits",()=>{
 assert.equal(addressServiceContext(people,jobs,rules,today,{showPeople:false,showJobs:false}).size,0);
 const a=addressServiceContext(people,jobs,rules,today,{showPeople:false,showJobs:true}).get("a");assert.equal(a.laiptine.workers.length,0);assert.equal(a.laiptine.rules.length,0);
 assert.equal(addressCardAccess({type:"abu",entranceDetails:[{number:1,code:"private"}]},false).stairs[0].code,"");
});
test("one common staircase control, compact responsive service panels and explicit authorized actions",()=>{
 const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8"),form=read("src/components/app/forms.tsx"),card=read("src/components/app/AddressCard.tsx"),route=read("src/routes/addresses-candidate.tsx"),dialog=read("src/components/app/WorkAssignmentDialog.tsx"),plan=read("src/components/app/ObjectPlanGallery.tsx");
 assert.equal((form.match(/<StairCountControls\b/g)||[]).length,1);assert.doesNotMatch(form,/Individualus aukštų skaičius/);
 assert.match(card,/data-testid="compact-address-services"/);assert.match(card,/md:grid-cols-2/);assert.match(card,/assignments\("laiptine"\)/);assert.match(card,/assignments\("teritorija"\)/);assert.match(card,/Nepriskirta/);assert.match(card,/Priskyrimų peržiūra neprieinama/);assert.match(route,/ready&&canAssign&&!a.archivedAt/);assert.match(dialog,/disabled=\{!!service\}/);
 assert.match(plan,/IntersectionObserver/);assert.match(plan,/loading="lazy"/);
});
