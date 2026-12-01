import test from 'node:test';
import {transformLegacyCore} from '../../server/migration/sa-v3-legacy-core.mjs';
function coreCases(transform){
 const check=(v)=>{if(!v)throw Error("assertion failed")};
 const rejects=(fn,code)=>{try{fn()}catch(e){if(e.message===`SA_MIGRATION_${code}`)return;throw e}throw Error("expected rejection")};
 const id=n=>`00000000-0000-4000-8000-${String(n).padStart(12,"0")}`,t="2026-01-01T10:00:00Z";
 const fixture=()=>({sa_organizations:[{id:id(1),name:"Synthetic",created_at:t}],sa_memberships:[{organization_id:id(1),user_id:id(2),role:"manager",active:true}],sa_people:[{id:id(3),organization_id:id(1),auth_user_id:id(2),data:{id:id(3),role:"darbuotojas",status:"aktyvus",createdAt:t,notes:"synthetic"},updated_at:t}],sa_addresses:[{id:id(4),organization_id:id(1),data:{id:id(4),status:"sustabdytas",createdAt:t,deletedAt:t},updated_at:t}],sa_recruitment_links:[],sa_address_assignments:[{organization_id:id(1),address_id:id(4),user_id:id(2),created_at:t}],sa_work_schedules:[{id:id(5),organization_id:id(1),address_id:id(4),person_id:id(3),recurrence:"weekly",service_types:["laiptine"],stair_days:[1],yard_days:[],single_date:null,start_date:"2026-01-01",start_time:"08:00",travel_mode:"public",company_pass:true,pass_valid_until:null,notes:"synthetic",active:true,created_at:t}],sa_jobs:[{id:id(6),organization_id:id(1),address_id:id(4),assigned_person_id:id(3),assigned_user_id:id(2),manager_user_id:null,schedule_id:id(5),schedule_date:"2026-01-05",schedule_service:"laiptine",data:{id:id(6),addressId:id(4),assignedPersonId:id(3),scheduleId:id(5),date:"2026-01-06",createdAt:t,status:"atlikta",deletedAt:t,history:[{text:"synthetic",at:t}]},updated_at:t}]});
 return [
 ["preserves IDs, exact JSON, tombstones and distinct occurrence date",()=>{const f=fixture(),before=JSON.stringify(f),v=transform(f);check(v.tables.sa_jobs[0].id===id(6));check(v.tables.sa_jobs[0].scheduled_date==="2026-01-06");check(v.tables.sa_schedule_occurrences[0].work_date==="2026-01-05");check(v.tables.sa_jobs[0].deleted_at==="2026-01-01T10:00:00.000Z");check(v.tables.sa_jobs[0].data_json===JSON.stringify(f.sa_jobs[0].data));check(before===JSON.stringify(f));check(v.writeAuthorized===false&&v.completeMigration===false)}],
 ["preserves explicit account relations and never infers an account",()=>{const f=fixture();f.sa_people[0].auth_user_id=null;const v=transform(f);check(v.tables.sa_person_accounts.length===0);check(v.tables.sa_address_account_access[0].user_id===id(2));check(v.tables.sa_job_account_assignments[0].user_id===id(2));check(v.requiresIdentityStage)}],
 ["rejects missing source table",()=>{const f=fixture();delete f.sa_memberships;rejects(()=>transform(f),"SNAPSHOT_INCOMPLETE")}],
 ["rejects cross-organization address",()=>{const f=fixture();f.sa_organizations.push({id:id(7),name:"Other",created_at:t});f.sa_addresses[0].organization_id=id(7);rejects(()=>transform(f),"ADDRESS_MISSING")}],
 ["rejects orphaned person account",()=>{const f=fixture();f.sa_people[0].auth_user_id=id(9);rejects(()=>transform(f),"MEMBERSHIP_MISSING")}],
 ["rejects differing JSON ID",()=>{const f=fixture();f.sa_jobs[0].data.id=id(9);rejects(()=>transform(f),"JSON_ID_MISMATCH")}],
 ["rejects duplicate schedule occurrence",()=>{const f=fixture(),j=JSON.parse(JSON.stringify(f.sa_jobs[0]));j.id=id(8);j.data.id=id(8);f.sa_jobs.push(j);rejects(()=>transform(f),"DUPLICATE")}],
 ["rejects partial schedule tuple",()=>{const f=fixture();f.sa_jobs[0].schedule_id=null;delete f.sa_jobs[0].data.scheduleId;rejects(()=>transform(f),"SCHEDULE_TUPLE_INCOMPLETE")}],
 ["rejects invalid date",()=>{const f=fixture();f.sa_jobs[0].data.date="2026-02-31";rejects(()=>transform(f),"DATE_INVALID")}],
 ["rejects conflicting assignment",()=>{const f=fixture();f.sa_jobs[0].data.assignedPersonId=id(9);rejects(()=>transform(f),"JOB_PERSON_MISMATCH")}],
 ["rejects an unsupported transport/pass combination",()=>{const f=fixture();f.sa_work_schedules[0].travel_mode="self";rejects(()=>transform(f),"SCHEDULE_PASS_INVALID")}],
 ["rejects unknown job status rather than resetting it",()=>{const f=fixture();f.sa_jobs[0].data.status="unknown";rejects(()=>transform(f),"ENUM_INVALID")}]
 ];
}
for(const [name,fn] of coreCases(transformLegacyCore))test(name,fn);
