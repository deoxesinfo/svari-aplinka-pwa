import {normalizeEntranceDetails,normalizeTerritoryInfo} from "./address-extensions.mjs";
// Read-only source review. No execution commands, auth claims, persistence or private payload logging.
const text=(v,max)=>typeof v==="string"&&v.trim().length>0&&v.length<=max;
export function importAddressKey(street,city){
 if(!text(street,250)||!text(city,100))throw Error("IMPORT_ADDRESS_INVALID");
 const normalize=v=>v.normalize("NFC").toLocaleLowerCase("lt-LT").replace(/[.,]/g," ").replace(/\s+/g," ").trim().replace(/(\d)\s+([a-z])$/i,"$1$2");
 return normalize(city)+"|"+normalize(street);
}
const date=v=>typeof v==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+"T00:00:00Z"))&&new Date(v+"T00:00:00Z").toISOString().slice(0,10)===v;
const array=(v,max)=>{if(!Array.isArray(v)||v.length>max)throw Error("IMPORT_MANIFEST_INVALID");return v};
export function reviewSourceManifest(manifest,snapshot){
 if(manifest?.format!=="sa-v4542-source-review-v1"||manifest.stage!=="READ_ONLY_DRAFT_NOT_EXECUTABLE"||manifest.client!=="svari-aplinka")throw Error("IMPORT_MANIFEST_INVALID");
 const people=array(snapshot?.people,10000),addresses=array(snapshot?.addresses,10000),schedules=array(snapshot?.schedules,10000);
 const personById=new Map(people.map(p=>[p.id,p]));
 const patches=array(manifest.personPatches,100),objects=array(manifest.objects,500),assignments=array(manifest.assignmentDrafts,1000),sourceReviews=array(manifest.reviews,5000);
 const errors=[],warnings=[],personIds=new Set(),codes=new Map(),objectByKey=new Map(),scheduleKeys=new Set(),existingByKey=new Map(),counts={people:0,phones:0,primary:0,additional:0,existing:0,archived:0,entrances:0,withCode:0,withFloor:0,assignments:0,reviewAssignments:0,sourceReviews:sourceReviews.length};
 for(const a of addresses){const k=importAddressKey(a.street,a.city),group=existingByKey.get(k)||[];group.push(a);existingByKey.set(k,group)}
 for(const p of people){const c=String(p.employeeCode||"").trim();if(c){const group=codes.get(c)||new Set();group.add(p.id);codes.set(c,group)}}
 for(let i=0;i<patches.length;i++){
  const p=patches[i],live=personById.get(p?.personId);
  if(!live||live.deletedAt||live.status!=="aktyvus"||live.name!==p.expectedName||live.updatedAt!==p.expectedUpdatedAt||personIds.has(p.personId)||typeof p.employeeCode!=="string"||!/^\d{3,12}$/.test(p.employeeCode)||p.phone!==undefined&&(typeof p.phone!=="string"||!/^\+370\d{8}$/.test(p.phone))){errors.push({section:"people",index:i,code:"PERSON_STALE_OR_INVALID"});continue}
  const owners=codes.get(p.employeeCode)||new Set();
  if([...owners].some(id=>id!==p.personId)){errors.push({section:"people",index:i,code:"PERSON_CODE_DUPLICATE"});continue}
  owners.add(p.personId);codes.set(p.employeeCode,owners);personIds.add(p.personId);counts.people++;if(p.phone)counts.phones++;if(p.review)warnings.push({section:"people",index:i,code:"PERSON_SOURCE_REVIEW"});
 }
 for(let i=0;i<objects.length;i++){
  const a=objects[i];try{
   const k=importAddressKey(a.street,a.proposedCity);
   if(objectByKey.has(k)||!["primary","additional_review"].includes(a.tier)||!["laiptine","teritorija","abu"].includes(a.type))throw Error("OBJECT_DUPLICATE_OR_INVALID");
   const rows=array(a.entranceDetails,100).map(row=>Object.fromEntries(["number","code","floorCount","notes","waterLocation","toolLocation"].filter(k=>Object.hasOwn(row,k)).map(k=>[k,row[k]])));
   const validated=normalizeEntranceDetails(rows);normalizeTerritoryInfo({territoryAreaM2:a.territoryAreaM2});
   const prior=existingByKey.get(k)||[];if(prior.length>1)throw Error("LIVE_ADDRESS_AMBIGUOUS");
   objectByKey.set(k,{a,prior:prior[0]});counts[a.tier==="primary"?"primary":"additional"]++;counts.entrances+=validated.length;counts.withCode+=validated.filter(x=>x.code).length;counts.withFloor+=validated.filter(x=>x.floorCount!=null).length;
   if(prior.length){counts.existing++;if(prior[0].archivedAt||prior[0].deletedAt){counts.archived++;warnings.push({section:"objects",index:i,code:"EXISTING_ARCHIVED_DO_NOT_RESTORE"})}}
   if(a.tier==="additional_review"||a.nonNumberedEntranceSource?.length)warnings.push({section:"objects",index:i,code:"OBJECT_SOURCE_REVIEW"});
  }catch(e){errors.push({section:"objects",index:i,code:e instanceof Error&&/^[A-Z_]+$/.test(e.message)?e.message:"OBJECT_INVALID"})}
 }
 for(let i=0;i<assignments.length;i++){
  const r=assignments[i];try{
   const k=importAddressKey(r.street,r.proposedCity),target=objectByKey.get(k),person=personById.get(r.personId),key=JSON.stringify([k,r.personId,r.service]);
   if(!target||!personIds.has(r.personId)||!person||person.role!=="darbuotojas"||person.status!=="aktyvus"||person.name!==r.expectedName||r.state!=="draft"||!["laiptine","teritorija"].includes(r.service)||target.a.type!=="abu"&&target.a.type!==r.service||scheduleKeys.has(key))throw Error("ASSIGNMENT_INVALID_OR_DUPLICATE");
   const days=array(r.weeklySourceDays||[],7);if(new Set(days).size!==days.length||days.some(d=>!Number.isInteger(d)||d<1||d>7))throw Error("ASSIGNMENT_DAYS_INVALID");
   scheduleKeys.add(key);counts.assignments++;
   const prior=target.prior;
   if(r.review||!days.length||!date(r.startDate)||target.a.tier!=="primary"||prior?.archivedAt||prior?.deletedAt||prior&&schedules.some(s=>s.active&&s.address_id===prior.id&&s.person_id===person.id&&s.service_types.includes(r.service))){counts.reviewAssignments++;warnings.push({section:"assignments",index:i,code:"ASSIGNMENT_REVIEW_OR_START_DATE_REQUIRED"})}
  }catch(e){errors.push({section:"assignments",index:i,code:e instanceof Error&&/^[A-Z_]+$/.test(e.message)?e.message:"ASSIGNMENT_INVALID"})}
 }
 return {readOnly:true,executable:false,counts,errors,warnings};
}

// A transport or proxy failure is not proof that an import was never committed.
// Only known server-side pre-write/atomic conflict responses are definitive.
export function importRejectedBeforeWrite(status,body){
 if(body?.ok!==false)return false;
 const codes={400:["IMPORT_BODY_INVALID"],401:["LOGIN_REQUIRED"],403:["ORIGIN_DENIED","CORE_ACCESS_DENIED"],405:["METHOD_NOT_ALLOWED"],409:["IMPORT_REVIEW_ERRORS","IMPORT_PLAN_INVALID_OR_CHANGED","IMPORT_EMPTY","IMPORT_CONFLICT"],503:["ACCESS_UNAVAILABLE","IMPORT_EXECUTION_DISABLED","IMPORT_SNAPSHOT_UNCONFIRMED","IMPORT_BACKUP_UNVERIFIED"]};
 return codes[status]?.includes(body.code)===true;
}
export function importCountsConfirmed(expected,actual){
 return !!expected&&!!actual&&["people","addresses","schedules"].every(k=>Number.isSafeInteger(expected[k])&&expected[k]>=0&&actual[k]===expected[k])&&Number.isSafeInteger(actual.assignments)&&actual.assignments>=0&&actual.assignments<=actual.schedules;
}
