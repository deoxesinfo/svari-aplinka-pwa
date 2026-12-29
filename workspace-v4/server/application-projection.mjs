import {applicationView,fullAddressEdit,companyWorkEdit} from "../src/lib/application-access.mjs";
import {selectedEntranceInfo,isStairJob,territoryAccessInfo} from "../src/lib/job-entrances.mjs";
const pick=(v,keys)=>Object.fromEntries(keys.filter(k=>Object.hasOwn(v??{},k)).map(k=>[k,v[k]]));
const jobKeys=["id","addressId","type","jobName","priority","status","date","startTime","instructions","gpsRequired","gpsRadiusMeters","completedAt","updatedAt","assignedPersonId","worker","managerId","createdAt","archivedAt","deletedAt","entranceNumbers","scheduleId","scheduleService","occurrenceDate","parentJobId","archivedByAddressAt"];
const addressKeys=["id","street","city","type","entrances","status","instructions","latitude","longitude","gpsReference","gpsLocationConfirmed","gpsProtectionEnabled","isPriority","stairwellVisitsPerWeek","territoryVisitsPerWeek","updatedAt","createdAt","archivedAt","serviceStartedAt","serviceEndedAt","assignedPersonIds","buildingFloorCount","stairMultiplier","territoryEntranceNumber","territoryAreaM2","propertyAdministrator","propertyAdministratorOther","territoryAreaOutdated","territoryObservations","territoryInstructions","territoryToolsLocation","waterLocation","toolLocation","notes"];
const personKeys=["id","name","role","status","position","positionTitle","employeeCode","updatedAt","createdAt","startedAt","endedAt","employmentPeriods","temporaryWorker","showPersonnelGroup"];
const factKeys=["version","addressId","addressName","type","personId","personName","stairs","territory","entranceNumbers","stairWeights","partialEntrances","partialTerritory","capturedAt","verifiedAt"];
export function applicationProjection(kind,item,principal,module,row={}){
 if(kind==="jobs"){
  const operational=applicationView(principal,"jobs")||applicationView(principal,"calendar");
  const out=pick(item,operational?jobKeys:["id","addressId","type","jobName","status","date","updatedAt","createdAt","archivedAt","deletedAt"]);
  out.worker=operational?item.worker??"":"";
  out.instructions=operational?item.instructions??"":"";
  out.notes=operational?item.notes??"":"";
  out.comments=operational?(item.comments??[]).map(c=>pick(c,["id","at","text","authorName","authorRole"])):[];
  out.history=operational?(item.history??[]).map(h=>({...pick(h,["at","text","workAction","workDay","undoOf","originalDate","personId","personName","fromPersonId","fromPersonName","target"]),...(h.tabelis?{tabelis:pick(h.tabelis,factKeys)}:{})})):[];
  out.inspection=applicationView(principal,"inspections")?item.inspection??null:null;
  if(operational){for(const k of ["tabelisPlan","tabelisCompletion"])if(item[k])out[k]=pick(item[k],factKeys);}
  if(Object.hasOwn(row,"available_address"))out.availableAddress=row.available_address===1;
  if(applicationView(principal,"addresses")&&typeof row.visible_street==="string"){out.street=row.visible_street;out.city=row.visible_city;}
  if(row.completion_gps_required===1)out.gpsRequired=true;
  if(Object.hasOwn(row,"own_completion_scope"))out.canCompleteOwn=principal.role==="worker"&&row.own_completion_scope===1&&row.available_address===1;
  if(principal.role==="manager"&&row.inspection_completion_scope===1&&row.available_address===1&&principal.permissions?.jobs==="edit"&&principal.permissions?.photos==="edit")out.canCompleteInspection=true;
  if(out.canCompleteOwn&&module==="jobs"&&typeof row.assigned_address_json==="string"){
   const a=JSON.parse(row.assigned_address_json);if(isStairJob(item.type)&&Array.isArray(item.entranceNumbers))out.assignedEntrances=selectedEntranceInfo(a,item.entranceNumbers);const territory=territoryAccessInfo(a,item.type,item.entranceNumbers);if(territory)out.assignedTerritoryAccess=territory;
   if(typeof a.waterLocation==="string")out.assignedWaterLocation=a.waterLocation;if(typeof a.toolLocation==="string")out.assignedToolLocation=a.toolLocation;
  }
  return out;
 }
 if(kind==="addresses"){
  const out=pick(item,addressKeys);out.instructions=item.instructions??"";out.notes=item.notes??"";
  // Door codes are not silently exposed by the historical default worker view grant.
  // Explicit company-wide address editing receives the complete editable address, avoiding destructive redacted-form writes.
  const codes=fullAddressEdit(principal);
  out.accessCode=codes?item.accessCode??"":"";
  if(Array.isArray(item.entranceDetails))out.entranceDetails=item.entranceDetails.map(r=>({...pick(r,["number","floorCount","notes","waterLocation","toolLocation","instructions","stairMultiplier"]),code:codes?r.code??"":""}));
  if(codes)Object.assign(out,pick(item,["territoryAccessCode","planPhotoIds"]));
  return out;
 }
 if(kind==="people"){const out=pick(item,personKeys);out.notes="";if(applicationView(principal,"people")&&principal.permissions?.people==="edit")out.phone=item.phone??"";return out;}
 if(kind==="schedules")return pick(item,["id","address_id","person_id","recurrence","service_types","stair_days","yard_days","stair_entrance_numbers","single_date","start_date","start_time","travel_mode","company_pass","pass_valid_until","notes","active","updated_at","created_at"]);
 throw Error("APPLICATION_PROJECTION_INVALID");
}
