import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {scheduleTypeRepairDraft} from "../src/lib/schedule-type-repair.mjs";
import {planScheduleChange} from "../server/schedule-change-contract.mjs";
import {prepareAddress} from "../server/address-job-contract.mjs";
const old="2026-12-01T10:00:00.000Z",now="2026-12-28T10:00:00.000Z",today="2026-12-28";
const a={id:"a",street:"Test",city:"Kaunas",status:"aktyvus",type:"laiptine",entrances:2,updatedAt:old};
const p={id:"p",role:"darbuotojas",name:"TEST",status:"aktyvus",updatedAt:old};
const r={id:"r",address_id:"a",person_id:"p",active:true,created_at:old,updated_at:old,recurrence:"weekly",service_types:["teritorija"],stair_days:[],yard_days:[2,5],single_date:null,start_date:"2026-12-01",start_time:"08:30",travel_mode:"self",company_pass:false,pass_valid_until:null,notes:"Keep"};
test("type correction preserves worker, days, cadence, time and notes; future evidence blocks",()=>{
 const draft=scheduleTypeRepairDraft(r,a);
 assert.deepEqual(draft.stair_days,[2,5]);assert.deepEqual(draft.yard_days,[]);assert.equal(draft.person_id,"p");assert.equal(draft.notes,"Keep");assert.equal(draft.start_time,"08:30");assert.equal(draft.recurrence,"weekly");assert.equal(draft.start_date,r.start_date);
 const command={action:"change",operation:"edit",scope:"rule",id:r.id,expectedUpdatedAt:old,confirmed:true,data:draft};
 let i=0;
 const plan=opts=>planScheduleChange({command,rule:r,address:a,source:p,others:[r],rows:[],today,now,newId:"new-rule",jobId:()=>String(++i),assignmentId:"assignment",...opts});
 const result=plan();assert.equal(result.replacement.person_id,"p");assert.deepEqual(result.replacement.stair_days,[2,5]);assert.ok(result.occurrences.length>0&&result.occurrences.every(o=>o.service==="laiptine"&&o.work_date>today));
 assert.throws(()=>plan({rows:[{has_evidence:1}]}),/SCHEDULE_HISTORY_PROTECTED/);
 assert.equal(scheduleTypeRepairDraft({...r,service_types:["laiptine","teritorija"]},a),null);
 assert.equal(scheduleTypeRepairDraft(r,{...a,id:"other"}),null);
});
test("address type edit is metadata-only, keeps identity, old frequency and plan links",()=>{
 const previous={...a,type:"abu",stairwellVisitsPerWeek:3,territoryVisitsPerWeek:2,planPhotoIds:["photo-1"],createdAt:old};
 const data={street:a.street,city:a.city,type:"laiptine",entrances:2,status:"aktyvus"};
 const result=prepareAddress({action:"update",id:a.id,expectedUpdatedAt:old,data},[previous],"other",now,today);
 assert.equal(result.cascade,null);assert.equal(result.record.id,a.id);assert.equal(result.record.createdAt,old);assert.equal(result.record.territoryVisitsPerWeek,2);assert.equal(result.record.stairwellVisitsPerWeek,3);assert.deepEqual(result.record.planPhotoIds,["photo-1"]);
});
test("shared cards use one disclosure and no planning shortcut; login still accepts username",()=>{
 const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
 const card=read("src/components/app/AddressCard.tsx"),calendar=read("src/routes/calendar-candidate.tsx"),login=read("../site/index.html");
 assert.match(card,/aria-expanded=\{expanded\}/);assert.match(card,/matchMedia\("\(min-width: 768px\)"\)/);assert.doesNotMatch(card,/onOpenCalendar|Sukurti darbą|<Camera/);
 assert.equal((calendar.match(/<AssignedSchedules /g)||[]).length,1);assert.match(calendar,/dimension==="addresses"/);
 assert.match(login,/inputmode="email"/);
});
