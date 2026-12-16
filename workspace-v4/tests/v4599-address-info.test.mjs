import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {serviceScheduleDetails} from "../src/lib/service-assignment.mjs";
import {addressServiceContext} from "../src/lib/address-card-access.mjs";
import {applicationProjection} from "../server/application-projection.mjs";
const rule={id:"r1",address_id:"a",person_id:"e",active:true,recurrence:"weekly",service_types:["laiptine"],stair_days:[1],yard_days:[],start_date:"2026-12-17",start_time:"08:00",travel_mode:"public",company_pass:true,pass_valid_until:"2027-01-01",notes:"  Synthetic instructions\nSecond line  "};
test("read-only authorized schedule projection retains all filled assignment terms",()=>{
 const projected=applicationProjection("schedules",rule,{role:"admin"},"calendar");
 const [d]=serviceScheduleDetails([projected],"laiptine");
 assert.equal(d.notes,"Synthetic instructions\nSecond line");assert.equal(d.startDate,"2026-12-17");
 assert.equal(d.travel,"Viešasis transportas");assert.equal(d.companyPass,true);assert.equal(d.passUntil,"2027-01-01");assert.match(d.label,/08:00/);
 assert.equal(rule.notes,"  Synthetic instructions\nSecond line  ");
});
test("multiple distinct schedule notes, transport, date and staircase scope retain correct context",()=>{
 const r2={...rule,id:"r2",stair_days:[3],notes:"Other notes",travel_mode:"company",company_pass:false,pass_valid_until:null,stair_entrance_numbers:[3]};
 const [a,b]=serviceScheduleDetails([rule,r2],"laiptine");
 assert.equal(a.notes,"Synthetic instructions\nSecond line");assert.equal(b.notes,"Other notes");assert.equal(b.travel,"Įmonės automobilis");assert.equal(b.passUntil,"");assert.match(b.label,/Laiptinės 3/);
 const same=serviceScheduleDetails([rule,{...rule,id:"r3",stair_days:[2]}],"laiptine");assert.equal(same.length,1);assert.match(same[0].label,/Pr.*An/);
});
test("empty optional notes omitted; one-time date is not duplicated as start date; no phantom pass",()=>{
 const [d]=serviceScheduleDetails([{...rule,recurrence:"once",single_date:"2026-12-18",notes:"   ",travel_mode:"self",company_pass:true}],"laiptine");
 assert.equal(d.notes,"");assert.equal(d.startDate,"");assert.equal(d.travel,"Savo transportu");assert.equal(d.companyPass,false);assert.equal(d.passUntil,"");assert.match(d.label,/2026-12-18/);
 assert.deepEqual(serviceScheduleDetails([],"laiptine"),[]);
});
test("restricted context exposes no schedule notes, inactive and expired schedules remain excluded",()=>{
 const rules=[rule,{...rule,id:"inactive",active:false,notes:"inactive"},{...rule,id:"expired",recurrence:"once",single_date:"2026-12-15",notes:"expired"}];
 const people=[{id:"e",name:"Synthetic"}];
 assert.equal(addressServiceContext(people,[],rules,"2026-12-16",{showPeople:false,showJobs:false}).size,0);
 const permitted=addressServiceContext(people,[],rules,"2026-12-16",{showPeople:true,showJobs:true}).get("a").laiptine;
 assert.deepEqual(permitted.rules.map(x=>x.rule.id),["r1"]);
 assert.equal(serviceScheduleDetails(permitted.rules.map(x=>x.rule),"laiptine").length,1);
});
test("list, eye quick view and full detail share the same visible assignment details without new fetches or writes",()=>{
 const read=p=>readFileSync(new URL("../src/"+p,import.meta.url),"utf8");
 const panel=read("components/app/ServiceAssignmentPanel.tsx");
 assert.match(panel,/<ScheduleDetails rules=\{g.rules\} service=\{service\}/);
 assert.match(panel,/Papildoma informacija:/);assert.match(panel,/Transportas:/);assert.match(panel,/Grafiko pradžia:/);assert.match(panel,/Įmonės bilietas/);
 assert.doesNotMatch(panel,/\bfetch\(|\bmutate\(|<details/);
 for(const p of ["components/app/AddressCard.tsx","components/app/AddressQuickView.tsx","components/app/AssignedSchedules.tsx"])assert.match(read(p),/<ServiceAssignmentPanel/);
 for(const p of ["components/app/AddressCard.tsx","components/app/AddressQuickView.tsx","routes/address-detail-candidate.tsx"]){const s=read(p);assert.match(s,/stairMultiplierFor/);assert.match(s,/floorCount/);assert.match(s,/serviceStartedAt/);assert.match(s,/serviceEndedAt/);assert.match(s,/gpsProtectionEnabled/);}
 assert.match(read("components/app/AddressQuickView.tsx"),/editable=\{false\}/);
});
