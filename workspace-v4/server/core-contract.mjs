import {validEntranceSelection} from "../src/lib/job-entrances.mjs";
import {normalizeEntranceDetails,normalizePlanPhotoIds,normalizeTerritoryInfo} from "../src/lib/address-extensions.mjs";
// ŠA V4.1 core data contract. No Supabase, local demo data or unverified photo counts.
import {validateResidence} from "./person-residence.mjs";
export const CORE_MODULES=Object.freeze(["people","addresses","jobs","recruitmentLinks","schedules"]);
const modules=CORE_MODULES;
export const CORE_QUERIES=Object.freeze({
  "people": "SELECT id,data_json,status,updated_at,deleted_at FROM sa_people WHERE organization_id=? AND deleted_at IS NULL ORDER BY id LIMIT ?",
  "addresses": "SELECT id,data_json,status,updated_at,archived_at,deleted_at,(SELECT json_group_array(aa.person_id) FROM sa_address_assignments aa WHERE aa.organization_id=sa_addresses.organization_id AND aa.address_id=sa_addresses.id) AS assigned_person_ids FROM sa_addresses WHERE organization_id=? AND deleted_at IS NULL ORDER BY id LIMIT ?",
  "jobs": "SELECT j.id,j.address_id,j.data_json,j.status,j.scheduled_date,j.updated_at,j.archived_at,j.deleted_at,a.person_id AS assigned_person_id,o.schedule_id AS schedule_id,o.service AS schedule_service,o.work_date AS occurrence_date FROM sa_jobs j LEFT JOIN sa_job_account_assignments a ON a.organization_id=j.organization_id AND a.job_id=j.id LEFT JOIN sa_schedule_occurrences o ON o.organization_id=j.organization_id AND o.job_id=j.id WHERE j.organization_id=? AND json_extract(j.data_json,'$._addressRemoved') IS NULL ORDER BY j.id LIMIT ?",
  "recruitmentLinks": "SELECT id,data_json,created_at FROM sa_recruitment_links WHERE organization_id=? AND json_type(data_json,'$._trashedAt') IS NULL ORDER BY id LIMIT ?",
  "schedules": "SELECT * FROM sa_schedule_rules WHERE organization_id=? ORDER BY id LIMIT ?"
});
const fields={
  "people": [
    "name",
    "role",
    "showPersonnelGroup",
    "position",
    "positionTitle",
    "employeeCode",
    "notes",
    "phone",
    "homeAddress",
    "homeCity",
    "homeCityOther",
    "createdAt",
    "startedAt",
    "endedAt",
    "temporaryWorker",
    "contactEmail",
    "employmentPeriods"
  ],
  "addresses": [
    "street",
    "city",
    "type",
    "entrances",
    "entranceDetails",
    "planPhotoIds",
    "stairwellVisitsPerWeek",
    "territoryVisitsPerWeek",
    "buildingFloorCount",
    "stairMultiplier",
    "territoryEntranceNumber",
    "territoryAreaM2",
    "propertyAdministrator",
    "propertyAdministratorOther",
    "territoryAreaOutdated",
    "territoryObservations",
    "territoryAccessCode",
    "territoryInstructions",
    "territoryToolsLocation",
    "waterLocation",
    "toolLocation",
    "instructions",
    "accessCode",
    "notes",
    "createdAt",
    "latitude",
    "longitude",
    "gpsLocationConfirmed",
    "gpsReference",
    "gpsProtectionEnabled",
    "isPriority",
    "serviceStartedAt",
    "serviceEndedAt",
    "preArchiveStatus",
    "preDeleteStatus"
  ],
  "jobs": [
    "type",
    "jobName",
    "worker",
    "managerId",
    "priority",
    "instructions",
    "notes",
    "inspection",
    "completedAt",
    "createdAt",
    "comments",
    "history",
    "parentJobId",
    "archivedByAddressAt",
    "gpsRequired",
    "gpsRadiusMeters",
    "startTime",
    "tabelisPlan",
    "tabelisCompletion",
    "entranceNumbers"
  ],
  "recruitmentLinks": [
    "title",
    "url",
    "notes"
  ]
};
export const CORE_LIMIT=1000;
const limit=CORE_LIMIT;
function record(v){return v!==null&&typeof v==="object"&&!Array.isArray(v);}
function nonempty(v){return typeof v==="string"&&v.trim().length>0;}
function dateOnly(v){if(typeof v!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(v))return false;const d=new Date(v+"T00:00:00Z");return !Number.isNaN(d.getTime())&&d.toISOString().slice(0,10)===v;}
function parseJSON(s){if(typeof s!=="string"||s.length>262144)throw Error("CORE_JSON_INVALID");return JSON.parse(s);}
function optionalText(v){return v==null||typeof v==="string";}
function stamp(v){return typeof v==="string"&&Number.isFinite(Date.parse(v));}
function allow(value,values){return values.includes(value);}
export function rowOf(kind,row){
 if(!modules.includes(kind)||!record(row)||!nonempty(row.id))throw Error("CORE_ROW_INVALID");
 if(kind==="schedules"){
  const serviceTypes=parseJSON(row.service_types),stairDays=parseJSON(row.stair_days),yardDays=parseJSON(row.yard_days);
  const dayList=v=>Array.isArray(v)&&new Set(v).size===v.length&&v.every(d=>Number.isInteger(d)&&d>=1&&d<=7);
  if(!nonempty(row.address_id)||!nonempty(row.person_id)||!allow(row.recurrence,["once","weekly","biweekly","monthly"])||!Array.isArray(serviceTypes)||serviceTypes.length<1||new Set(serviceTypes).size!==serviceTypes.length||!serviceTypes.every(t=>allow(t,["laiptine","teritorija","kita"]))||!dayList(stairDays)||!dayList(yardDays)||!dateOnly(row.start_date)||(row.recurrence==="once"&&!dateOnly(row.single_date))||!allow(row.travel_mode,["self","public","company"])||!allow(row.company_pass,[0,1])||!allow(row.active,[0,1])||(row.company_pass===1&&row.travel_mode!=="public")||!optionalText(row.notes)||!stamp(row.updated_at)||!stamp(row.created_at))throw Error("CORE_SCHEDULE_INVALID");
  const selected=row.stair_entrance_numbers==null?undefined:parseJSON(row.stair_entrance_numbers);if(selected!==undefined&&(!serviceTypes.includes("laiptine")||!validEntranceSelection(selected)))throw Error("CORE_SCHEDULE_INVALID");
  return {id:row.id,address_id:row.address_id,person_id:row.person_id,recurrence:row.recurrence,...(selected?{stair_entrance_numbers:selected}:{}),service_types:serviceTypes,stair_days:stairDays,yard_days:yardDays,single_date:row.single_date,start_date:row.start_date,start_time:row.start_time,travel_mode:row.travel_mode,company_pass:row.company_pass===1,pass_valid_until:row.pass_valid_until,notes:row.notes||"",active:row.active===1,created_at:row.created_at,updated_at:row.updated_at};
 }
 const data=parseJSON(row.data_json);if(!record(data))throw Error("CORE_DATA_INVALID");
 const out={id:row.id};
 for(const k of fields[kind])if(Object.hasOwn(data,k))out[k]=data[k];
 if(kind==="recruitmentLinks"){
  if(!nonempty(out.title)||!nonempty(out.url)||!stamp(row.created_at))throw Error("CORE_LINK_INVALID");
  let u;try{u=new URL(out.url)}catch{throw Error("CORE_LINK_INVALID")}
  if(u.protocol!=="https:"||u.username||u.password)throw Error("CORE_LINK_INVALID");
  return {...out,notes:out.notes??"",active:!Object.hasOwn(data,"_inactiveAt"),createdAt:row.created_at};
 }
 if(!stamp(row.updated_at)||!stamp(out.createdAt))throw Error("CORE_TIMESTAMP_INVALID");
 out.status=row.status;out.updatedAt=row.updated_at;
 if(kind==="people"){
  if(!nonempty(out.name)||!allow(out.role,["darbuotojas","vadybininkas","kandidatas"])||!allow(out.status,["aktyvus","atostogos","nebedirba","kandidatas"])||!optionalText(out.notes)||!optionalText(out.phone)||!optionalText(out.employeeCode))throw Error("CORE_PERSON_INVALID");
  if(out.employmentPeriods!==undefined&&(!Array.isArray(out.employmentPeriods)||out.employmentPeriods.some(p=>!record(p)||(p.startedAt!=null&&!dateOnly(p.startedAt))||(p.endedAt!=null&&!dateOnly(p.endedAt)))))throw Error("CORE_EMPLOYMENT_INVALID");
  const residence=validateResidence(out);for(const key of ["homeAddress","homeCity","homeCityOther"])delete out[key];Object.assign(out,residence);
  out.notes??="";
 }else if(kind==="addresses"){
  if(!nonempty(out.street)||!nonempty(out.city)||!allow(out.type,["laiptine","teritorija","abu"])||!allow(out.status,["aktyvus","naujas","sustabdytas","nebeaptarnaujamas"])||!Number.isInteger(out.entrances)||out.entrances<0||!optionalText(out.accessCode)||!optionalText(out.instructions)||!optionalText(out.notes))throw Error("CORE_ADDRESS_INVALID");
  if(out.latitude!==undefined&&(!Number.isFinite(out.latitude)||Math.abs(out.latitude)>90)||out.longitude!==undefined&&(!Number.isFinite(out.longitude)||Math.abs(out.longitude)>180))throw Error("CORE_COORDINATES_INVALID");
  if(out.gpsLocationConfirmed===true&&(!Number.isFinite(out.latitude)||!Number.isFinite(out.longitude)||!nonempty(out.gpsReference)))throw Error("CORE_COORDINATES_INVALID");
  out.archivedAt=row.archived_at||undefined;out.deletedAt=row.deleted_at||undefined;
  if(row.assigned_person_ids!==undefined){const ids=parseJSON(row.assigned_person_ids);if(!Array.isArray(ids)||ids.some(id=>!nonempty(id))||new Set(ids).size!==ids.length)throw Error("CORE_ASSIGNMENTS_INVALID");out.assignedPersonIds=ids;}
  if(out.entranceDetails!==undefined){out.entranceDetails=normalizeEntranceDetails(out.entranceDetails);out.entrances=out.entranceDetails.length;}
  if(out.planPhotoIds!==undefined)out.planPhotoIds=normalizePlanPhotoIds(out.planPhotoIds);
  Object.assign(out,normalizeTerritoryInfo(out));
  out.notes??="";out.instructions??="";out.accessCode??="";
 }else if(kind==="jobs"){
  if(!nonempty(row.address_id)||!dateOnly(row.scheduled_date)||!allow(out.status,["laukia","atlikta"])||!allow(out.type,["laiptine","teritorija","patikrinimas","abu","kita"])||!allow(out.priority,["zema","vidutine","auksta"])||!optionalText(out.worker)||!optionalText(out.notes)||!optionalText(out.instructions)||!allow(out.inspection??null,[null,"patikrinta","taisyti"]))throw Error("CORE_JOB_INVALID");
  if(out.completedAt!==undefined&&!stamp(out.completedAt))throw Error("CORE_COMPLETION_INVALID");
  if(out.history!==undefined&&(!Array.isArray(out.history)||out.history.some(h=>!record(h)||!stamp(h.at)||typeof h.text!=="string")))throw Error("CORE_HISTORY_INVALID");
  if(out.comments!==undefined&&(!Array.isArray(out.comments)||out.comments.some(h=>!record(h)||!nonempty(h.id)||!stamp(h.at)||typeof h.text!=="string"||(h.authorName!==undefined&&(typeof h.authorName!=="string"||!h.authorName.trim()||h.authorName.length>150))||(h.authorId!==undefined&&(typeof h.authorId!=="string"||!h.authorId))||(h.authorRole!==undefined&&!["admin","manager","worker"].includes(h.authorRole)))))throw Error("CORE_COMMENT_INVALID");
  if(out.type==="kita"&&(!nonempty(out.jobName)||out.jobName.length>100))throw Error("CORE_JOB_INVALID");
  if(nonempty(row.schedule_id)){if(!allow(row.schedule_service,["laiptine","teritorija","kita"])||!dateOnly(row.occurrence_date))throw Error("CORE_OCCURRENCE_INVALID");out.scheduleId=row.schedule_id;out.scheduleService=row.schedule_service;out.occurrenceDate=row.occurrence_date;}
  out.addressId=row.address_id;out.date=row.scheduled_date;out.assignedPersonId=row.assigned_person_id||undefined;out.archivedAt=row.archived_at||undefined;out.deletedAt=row.deleted_at||undefined;out.worker??="";out.notes??="";out.instructions??="";out.history??=[];out.comments??=[];out.inspection??=null;
 }
 return out;
}
export function buildCoreSnapshot(results){
 if(!Array.isArray(results)||results.length!==modules.length)throw Error("CORE_BATCH_INVALID");
 const collections={};
 for(let i=0;i<modules.length;i++){
  const result=results[i],kind=modules[i];
  if(!record(result)||result.success!==true||!Array.isArray(result.results)||result.results.length>limit)throw Error("CORE_COLLECTION_UNCONFIRMED");
  const rows=result.results.map(r=>rowOf(kind,r));
  if(new Set(rows.map(r=>r.id)).size!==rows.length)throw Error("CORE_DUPLICATE_ID");
  collections[kind]=rows;
 }
 const workers=[...new Set(collections.people.filter(p=>p.role==="darbuotojas"&&allow(p.status,["aktyvus","atostogos"])).map(p=>p.name))];
 // No name-based assignment authorization. The relational person ID is authoritative.
 return {ok:true,...collections,workers,photoAvailability:"not_migrated"};
}
