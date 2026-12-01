// Offline migration preparation only. No network, DB writes, credentials or automatic migration.
// This is the core subset; auth, audit, messages, notifications and verified photo transfer are separate stages.
// Requires reviewed assignment schema and complete source snapshot. Real rows must never be committed.
export function transformLegacyCore(source) {
  const fail=(code)=>{throw new Error(`SA_MIGRATION_${code}`)};
  const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  const uuid=(v)=>{if(typeof v!=="string"||!UUID.test(v)||v!==v.toLowerCase())fail("ID_INVALID");return v};
  const optionalId=(v)=>v==null?null:uuid(v);
  const str=(v)=>{if(typeof v!=="string")fail("TEXT_INVALID");return v};
  const stamp=(v)=>{if(typeof v!=="string"||!/(?:Z|[+-]\d{2}:\d{2})$/i.test(v)||!Number.isFinite(Date.parse(v)))fail("TIMESTAMP_INVALID");return new Date(v).toISOString()};
  const optionalStamp=(v)=>v==null?null:stamp(v);
  const date=(v)=>{if(typeof v!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(v)||!Number.isFinite(Date.parse(v+"T00:00:00Z"))||new Date(v+"T00:00:00Z").toISOString().slice(0,10)!==v)fail("DATE_INVALID");return v};
  const optionalDate=(v)=>v==null?null:date(v);
  const one=(v,allowed)=>{if(!allowed.includes(v))fail("ENUM_INVALID");return v};
  const boolean=(v)=>{if(v!==true&&v!==false)fail("BOOLEAN_INVALID");return v?1:0};
  const json=(v)=>{if(v===null||typeof v!=="object"||Array.isArray(v))fail("DATA_INVALID");return JSON.stringify(v)};
  const arr=(v,allowed)=>{if(!Array.isArray(v)||v.some(x=>!allowed.includes(x))||new Set(v).size!==v.length)fail("ARRAY_INVALID");return JSON.stringify(v)};
  const tables=["sa_organizations","sa_memberships","sa_addresses","sa_people","sa_jobs","sa_address_assignments","sa_recruitment_links","sa_work_schedules"];
  if(!source||typeof source!=="object"||tables.some(t=>!Array.isArray(source[t])))fail("SNAPSHOT_INCOMPLETE");
  const out=Object.fromEntries(["sa_organizations","sa_people","sa_addresses","sa_recruitment_links","sa_person_accounts","sa_address_account_access","sa_schedule_rules","sa_jobs","sa_job_account_assignments","sa_schedule_occurrences"].map(t=>[t,[]]));
  const keys=(...values)=>values.join("/");
  const unique=(set,k)=>{if(set.has(k))fail("DUPLICATE");set.add(k)};
  const orgs=new Set(),members=new Set(),people=new Map(),addresses=new Map(),rules=new Map(),jobs=new Set(),recruitment=new Set(),accountPeople=new Set(),addressAccess=new Set(),occurrences=new Set();
  const org=(v)=>{uuid(v);if(!orgs.has(v))fail("ORGANIZATION_MISSING");return v};
  const member=(o,v)=>{uuid(v);if(!members.has(keys(o,v)))fail("MEMBERSHIP_MISSING");return v};
  const person=(o,v)=>{uuid(v);if(!people.has(keys(o,v)))fail("PERSON_MISSING");return v};
  const address=(o,v)=>{uuid(v);if(!addresses.has(keys(o,v)))fail("ADDRESS_MISSING");return v};
  const data=(r)=>{json(r.data);if(r.data.id!==r.id)fail("JSON_ID_MISMATCH");return r.data};
  for(const r of source.sa_organizations){const id=uuid(r.id);unique(orgs,id);out.sa_organizations.push({id,name:str(r.name),created_at:stamp(r.created_at)})}
  for(const r of source.sa_memberships){const o=org(r.organization_id),u=uuid(r.user_id);one(r.role,["admin","manager","worker"]);boolean(r.active);unique(members,keys(o,u))}
  const idsPeople=new Set(),idsAddresses=new Set();
  for(const r of source.sa_people){const id=uuid(r.id),o=org(r.organization_id),d=data(r);unique(idsPeople,id);people.set(keys(o,id),r);
    const status=one(d.status,["aktyvus","atostogos","nebedirba","kandidatas"]);one(d.role,["darbuotojas","vadybininkas","kandidatas"]);stamp(d.createdAt);
    out.sa_people.push({id,organization_id:o,data_json:json(d),status,updated_at:stamp(r.updated_at),deleted_at:optionalStamp(d.deletedAt)});
    if(r.auth_user_id!=null){const u=member(o,r.auth_user_id);unique(accountPeople,keys(o,u));out.sa_person_accounts.push({organization_id:o,person_id:id,user_id:u})}
  }
  for(const r of source.sa_addresses){const id=uuid(r.id),o=org(r.organization_id),d=data(r);unique(idsAddresses,id);addresses.set(keys(o,id),r);
    const status=one(d.status,["aktyvus","naujas","sustabdytas","nebeaptarnaujamas"]);stamp(d.createdAt);
    out.sa_addresses.push({id,organization_id:o,data_json:json(d),status,updated_at:stamp(r.updated_at),archived_at:optionalStamp(d.archivedAt),deleted_at:optionalStamp(d.deletedAt)})
  }
  for(const r of source.sa_recruitment_links){const id=uuid(r.id),o=org(r.organization_id),d=data(r);unique(recruitment,id);out.sa_recruitment_links.push({id,organization_id:o,data_json:json(d),created_at:stamp(r.created_at)})}
  for(const r of source.sa_address_assignments){const o=org(r.organization_id),a=address(o,r.address_id),u=member(o,r.user_id);unique(addressAccess,keys(o,a,u));out.sa_address_account_access.push({organization_id:o,address_id:a,user_id:u})}
  const scheduleIds=new Set();
  for(const r of source.sa_work_schedules){const id=uuid(r.id),o=org(r.organization_id),a=address(o,r.address_id),p=person(o,r.person_id);unique(scheduleIds,id);
    const recurrence=one(r.recurrence,["once","weekly"]),single=optionalDate(r.single_date),start=date(r.start_date);
    if(recurrence==="once"&&single===null)fail("SCHEDULE_SINGLE_DATE_MISSING");
    const travel=one(r.travel_mode,["self","public","company"]),pass=boolean(r.company_pass);
    if(pass&&travel!=="public")fail("SCHEDULE_PASS_INVALID");
    if(r.start_time!=null&&(typeof r.start_time!=="string"||!/^([01]\d|2[0-3]):[0-5]\d$/.test(r.start_time)))fail("SCHEDULE_TIME_INVALID");
    const rule={id,organization_id:o,address_id:a,person_id:p,recurrence,service_types:arr(r.service_types,["laiptine","teritorija"]),stair_days:arr(r.stair_days,[1,2,3,4,5,6,7]),yard_days:arr(r.yard_days,[1,2,3,4,5,6,7]),single_date:single,start_date:start,start_time:r.start_time??null,travel_mode:travel,company_pass:pass,pass_valid_until:optionalDate(r.pass_valid_until),notes:str(r.notes),active:boolean(r.active),created_at:stamp(r.created_at),updated_at:stamp(r.created_at)};
    out.sa_schedule_rules.push(rule);rules.set(keys(o,id),rule);
  }
  for(const r of source.sa_jobs){const id=uuid(r.id),o=org(r.organization_id),a=address(o,r.address_id),d=data(r);unique(jobs,id);
    if(d.addressId!==a)fail("JOB_ADDRESS_MISMATCH");stamp(d.createdAt);
    const p=optionalId(r.assigned_person_id),u=optionalId(r.assigned_user_id),m=optionalId(r.manager_user_id);
    if(d.assignedPersonId!=null&&d.assignedPersonId!==p)fail("JOB_PERSON_MISMATCH");
    if(p!==null)person(o,p);if(u!==null)member(o,u);if(m!==null)member(o,m);
    if(p===null&&(u!==null||m!==null))fail("JOB_PERSON_REQUIRED_FOR_ASSIGNMENT");
    if(p!==null)out.sa_job_account_assignments.push({organization_id:o,job_id:id,person_id:p,user_id:u,manager_user_id:m});
    const schedule=optionalId(r.schedule_id);
    if(d.scheduleId!=null&&d.scheduleId!==schedule)fail("JOB_SCHEDULE_MISMATCH");
    if(schedule!==null){const rule=rules.get(keys(o,schedule));if(!rule)fail("SCHEDULE_MISSING");if(rule.address_id!==a)fail("SCHEDULE_ADDRESS_MISMATCH");const workDate=date(r.schedule_date),service=one(r.schedule_service,["laiptine","teritorija"]);unique(occurrences,keys(o,schedule,workDate,service));out.sa_schedule_occurrences.push({organization_id:o,schedule_id:schedule,work_date:workDate,service,job_id:id})}
    else if(r.schedule_date!=null||r.schedule_service!=null)fail("SCHEDULE_TUPLE_INCOMPLETE");
    const status=one(d.status,["laukia","atlikta"]);
    out.sa_jobs.push({id,organization_id:o,address_id:a,data_json:json(d),status,scheduled_date:date(d.date),updated_at:stamp(r.updated_at),archived_at:optionalStamp(d.archivedAt),deleted_at:optionalStamp(d.deletedAt)})
  }
  return {version:"sa-v3-core-transform-v1",writeAuthorized:false,completeMigration:false,requiresIdentityStage:true,sourceCounts:Object.fromEntries(tables.map(t=>[t,source[t].length])),targetCounts:Object.fromEntries(Object.entries(out).map(([k,v])=>[k,v.length])),tables:out};
}
