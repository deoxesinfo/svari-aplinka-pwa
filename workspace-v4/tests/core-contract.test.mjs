import test from 'node:test';
import {rowOf,buildCoreSnapshot} from '../server/core-contract.mjs';
const stampValue="2026-12-01T10:00:00.000Z";
const person={"id":"p1","status":"aktyvus","updated_at":"2026-12-01T10:00:00.000Z","deleted_at":null,"data_json":"{\"id\":\"forged\",\"name\":\"Test worker\",\"role\":\"darbuotojas\",\"status\":\"nebedirba\",\"createdAt\":\"2026-12-01T10:00:00.000Z\",\"notes\":\"\",\"password\":\"must not leak\",\"employeeCode\":\"0012\"}"},address={"id":"a1","status":"naujas","updated_at":"2026-12-01T10:00:00.000Z","archived_at":null,"deleted_at":null,"data_json":"{\"street\":\"Test\",\"city\":\"Vilnius\",\"type\":\"abu\",\"entrances\":2,\"createdAt\":\"2026-12-01T10:00:00.000Z\",\"notes\":\"\",\"accessCode\":\"test\",\"instructions\":\"\"}"},job={"id":"j1","address_id":"a1","status":"laukia","scheduled_date":"2026-12-01","updated_at":"2026-12-01T10:00:00.000Z","archived_at":null,"deleted_at":null,"assigned_person_id":"p1","data_json":"{\"addressId\":\"fake\",\"date\":\"2000-01-01\",\"type\":\"laiptine\",\"priority\":\"vidutine\",\"worker\":\"Test worker\",\"createdAt\":\"2026-12-01T10:00:00.000Z\",\"gpsVerification\":{\"fake\":true},\"assignedPersonId\":\"fake\"}"},rule={"id":"s1","address_id":"a1","person_id":"p1","recurrence":"weekly","service_types":"[\"laiptine\"]","stair_days":"[1,3]","yard_days":"[]","single_date":null,"start_date":"2026-12-01","start_time":"08:00","travel_mode":"public","company_pass":1,"pass_valid_until":null,"notes":"","active":1,"created_at":"2026-12-01T10:00:00.000Z","updated_at":"2026-12-01T10:00:00.000Z"};
function fixture(){return [[person],[address],[job],[],[rule]].map(results=>({success:true,results}));}
function expect(v){if(!v)throw Error("assertion failed");}
function rejects(fn){let thrown=false;try{fn()}catch{thrown=true;}expect(thrown);}
test("empty confirmed batch",()=>expect(buildCoreSnapshot(Array.from({length:5},()=>({success:true,results:[]}))).people.length===0));
test("authoritative person id/status and leading zero",()=>{const p=buildCoreSnapshot(fixture()).people[0];expect(p.id==="p1"&&p.status==="aktyvus"&&p.employeeCode==="0012"&&!Object.hasOwn(p,"password"));});
test("address fields preserved",()=>expect(buildCoreSnapshot(fixture()).addresses[0].accessCode==="test"));
test("job relation/date canonical; GPS proof excluded",()=>{const j=buildCoreSnapshot(fixture()).jobs[0];expect(j.addressId==="a1"&&j.date==="2026-12-01"&&j.assignedPersonId==="p1"&&!Object.hasOwn(j,"gpsVerification"));});
test("schedule arrays and booleans",()=>{const s=buildCoreSnapshot(fixture()).schedules[0];expect(s.company_pass===true&&s.stair_days.join(",")==="1,3");});
test("unknown photo state is not a fabricated count",()=>expect(buildCoreSnapshot(fixture()).photoAvailability==="not_migrated"));
test("partial batch denied",()=>rejects(()=>buildCoreSnapshot(fixture().slice(0,3))));
test("failed collection denied",()=>{const f=fixture();f[1].success=false;rejects(()=>buildCoreSnapshot(f));});
test("oversized collection denied",()=>{const f=fixture();f[0].results=Array.from({length:1001},()=>person);rejects(()=>buildCoreSnapshot(f));});
test("duplicate row rejected",()=>{const f=fixture();f[0].results=[person,person];rejects(()=>buildCoreSnapshot(f));});
test("invalid person status rejected",()=>rejects(()=>rowOf("people",{...person,status:"admin"})));
test("malformed JSON rejected",()=>rejects(()=>rowOf("addresses",{...address,data_json:"{"})));
test("impossible date rejected",()=>rejects(()=>rowOf("jobs",{...job,scheduled_date:"2026-02-31"})));
test("invalid company travel pass rejected",()=>rejects(()=>rowOf("schedules",{...rule,travel_mode:"self"})));
test("duplicate schedule day rejected",()=>rejects(()=>rowOf("schedules",{...rule,stair_days:"[1,1]"})));
test("dangerous recruitment URL rejected",()=>rejects(()=>rowOf("recruitmentLinks",{id:"l1",created_at:stampValue,data_json:JSON.stringify({title:"bad",url:"javascript:alert(1)"})})));

test("recruitment links retain original HTTPS-only rule",()=>rejects(()=>rowOf("recruitmentLinks",{id:"l1",created_at:stampValue,data_json:JSON.stringify({title:"bad",url:"http://example.invalid"})})));
