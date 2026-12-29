import {captureTabelis,captureCompletion,hasWorkEvidence,currentStairPlan} from "../src/lib/tabelis-snapshot.mjs";
import {isStairJob,normalizeJobEntrances,sameEntranceSelection} from "../src/lib/job-entrances.mjs";
import {normalizeEntranceDetails,normalizePlanPhotoIds,normalizeTerritoryInfo,preserveEntranceInfo} from "../src/lib/address-extensions.mjs";
import {workDay,dayOutcome,canActOnDay,canCancelOnDay,undoTarget} from "../src/lib/job-day-outcomes.mjs";
// V4.1 address/job commands. Candidate, never accepts tenant or authentication data from the caller.
const addressesFields=["street","city","type","entrances","entranceDetails","planPhotoIds","status","isPriority","stairwellVisitsPerWeek","territoryVisitsPerWeek","buildingFloorCount","stairMultiplier","territoryEntranceNumber","territoryAreaM2","propertyAdministrator","propertyAdministratorOther","territoryAreaOutdated","territoryObservations","territoryAccessCode","territoryInstructions","territoryToolsLocation","waterLocation","toolLocation","instructions","accessCode","notes","serviceStartedAt","serviceEndedAt","latitude","longitude","gpsLocationConfirmed","gpsReference","gpsProtectionEnabled"],jobFields=["addressId","type","jobName","worker","assignedPersonId","managerId","date","priority","instructions","status","notes","gpsRequired","gpsRadiusMeters","entranceNumbers"];
function obj(v){return v!==null&&typeof v==="object"&&!Array.isArray(v);}
function day(v){if(typeof v!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(v))return false;const d=new Date(v+"T00:00:00Z");return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===v;}
function dateOpt(v){if(v==null||v==="")return undefined;if(!day(v))throw Error("CORE_DATE_INVALID");return v;}
function txt(v,max,required=false){if(v==null&&!required)return "";if(typeof v!=="string"||v.trim().length>max||(required&&!v.trim())||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(v))throw Error("CORE_FIELD_INVALID");return v.trim();}
function optBool(v){if(v===undefined)return false;if(typeof v!=="boolean")throw Error("CORE_FIELD_INVALID");return v;}
function integer(v,min,max){if(!Number.isInteger(v)||v<min||v>max)throw Error("CORE_FIELD_INVALID");return v;}
function only(v,fields){if(!obj(v)||Object.keys(v).some(k=>!fields.includes(k)))throw Error("CORE_FIELD_INVALID");}
function one(v,choices){if(!choices.includes(v))throw Error("CORE_FIELD_INVALID");return v;}
function ref(street,city){return [street,city].map(v=>v.trim().toLocaleLowerCase("lt-LT").replace(/\s+/g," ")).join("|");}
function pin(a){return !!a?.gpsLocationConfirmed&&!!a.street&&!!a.city&&a.gpsReference===ref(a.street,a.city)&&Number.isFinite(a.latitude)&&Number.isFinite(a.longitude)&&Math.abs(a.latitude)<=90&&Math.abs(a.longitude)<=180;}
function available(a){return !!a&&!a.archivedAt&&!a.deletedAt;}
function statusActive(a){return available(a)&&a.status!=="sustabdytas"&&a.status!=="nebeaptarnaujamas";}
function checkRevision(previous,cmd){if(!previous||typeof cmd.expectedUpdatedAt!=="string"||previous.updatedAt!==cmd.expectedUpdatedAt)throw Error("CORE_CONFLICT");}
function timeOf(now,previous){if(typeof now!=="string"||!Number.isFinite(Date.parse(now)))throw Error("CORE_TIMESTAMP_INVALID");if(previous&&!Number.isFinite(Date.parse(previous.updatedAt)))throw Error("CORE_TIMESTAMP_INVALID");return new Date(Math.max(Date.parse(now),previous?Date.parse(previous.updatedAt)+1:0)).toISOString();}
function assertCommand(cmd,actions){
 if(!obj(cmd)||!actions.includes(cmd.action))throw Error("CORE_COMMAND_INVALID");
 const keys=cmd.action==="create"?["action","data"]:cmd.action==="update"?["action","id","expectedUpdatedAt","data"]:cmd.action==="status"?["action","id","expectedUpdatedAt","status",...(Object.hasOwn(cmd,"completedEntranceNumbers")?["completedEntranceNumbers"]:[]),...(Object.hasOwn(cmd,"territoryCompleted")?["territoryCompleted"]:[]),...(Object.hasOwn(cmd,"completionDay")?["completionDay"]:[])]:cmd.action==="comment"?["action","id","expectedUpdatedAt","text"]:cmd.action==="inspection"?["action","id","expectedUpdatedAt","inspection"]:(cmd.action==="missed"||cmd.action==="undoOutcome"||cmd.action==="cancelOverdue"&&Object.hasOwn(cmd,"day"))?["action","id","expectedUpdatedAt","day"]:cmd.action==="transfer"?["action","id","expectedUpdatedAt","personId"]:["action","id","expectedUpdatedAt"];
 if(Object.keys(cmd).sort().join(",")!==keys.sort().join(",")||cmd.action!=="create"&&(typeof cmd.id!=="string"||!cmd.id))throw Error("CORE_COMMAND_INVALID");
}
function history(job,at,text,extra={}){
 if(!Array.isArray(job.history)||job.history.length>=2000)throw Error("CORE_HISTORY_LIMIT");
 return {...job,history:[...job.history,{at,text,...extra}]};
}
function addressDraft(input){
 only(input,addressesFields);
 const street=txt(input.street,250,true),city=txt(input.city,100,true),type=one(input.type,["laiptine","teritorija","abu"]),status=one(input.status??"aktyvus",["aktyvus","naujas","sustabdytas","nebeaptarnaujamas"]);
 const serviceStartedAt=dateOpt(input.serviceStartedAt),serviceEndedAt=dateOpt(input.serviceEndedAt);
 if(status==="nebeaptarnaujamas"&&!serviceEndedAt||serviceStartedAt&&serviceEndedAt&&serviceEndedAt<serviceStartedAt)throw Error("ADDRESS_SERVICE_DATES_INVALID");
 const a={street,city,type,status,entrances:integer(input.entrances,0,10000),isPriority:optBool(input.isPriority),instructions:txt(input.instructions,8000),accessCode:txt(input.accessCode,250),notes:txt(input.notes,8000),gpsLocationConfirmed:optBool(input.gpsLocationConfirmed),gpsProtectionEnabled:optBool(input.gpsProtectionEnabled)};
 if(input.entranceDetails!==undefined){a.entranceDetails=normalizeEntranceDetails(input.entranceDetails);a.entrances=a.entranceDetails.length;}
 if(input.planPhotoIds!==undefined)a.planPhotoIds=normalizePlanPhotoIds(input.planPhotoIds);
 Object.assign(a,normalizeTerritoryInfo(input));
 if(serviceStartedAt)a.serviceStartedAt=serviceStartedAt;if(serviceEndedAt)a.serviceEndedAt=serviceEndedAt;
 for(const [k,allowed] of [["stairwellVisitsPerWeek",type!=="teritorija"],["territoryVisitsPerWeek",type!=="laiptine"]])if(allowed&&input[k]!=null)a[k]=integer(input[k],1,7);
 if(input.latitude!=null||input.longitude!=null){
  if(!Number.isFinite(input.latitude)||!Number.isFinite(input.longitude)||Math.abs(input.latitude)>90||Math.abs(input.longitude)>180)throw Error("ADDRESS_COORDINATES_INVALID");
  a.latitude=input.latitude;a.longitude=input.longitude;
 }
 if(a.gpsLocationConfirmed){a.gpsReference=txt(input.gpsReference,400,true);if(!pin(a))throw Error("ADDRESS_PIN_INVALID");}
 if(a.gpsProtectionEnabled&&!pin(a))throw Error("ADDRESS_PIN_INVALID");
 return a;
}
function personById(people,id,role,oldId){
 if(id===undefined||id===null||id==="")return undefined;
 if(typeof id!=="string")throw Error("JOB_ASSIGNEE_INVALID");
 const p=people.find(p=>p.id===id);
 if(!p||p.role!==role||(!["aktyvus","atostogos"].includes(p.status)&&id!==oldId))throw Error("JOB_ASSIGNEE_INVALID");
 return p;
}
function jobDraft(input,previous,addresses,people){
 only(input,jobFields);
 const address=addresses.find(a=>a.id===input.addressId);
 if(!available(address))throw Error("JOB_ADDRESS_UNAVAILABLE");
 const type=one(input.type,["laiptine","teritorija","patikrinimas","abu","kita"]),priority=one(input.priority,["zema","vidutine","auksta"]);
 const status=one(input.status,["laukia","atlikta"]),date=dateOpt(input.date);
 if(!date)throw Error("CORE_DATE_INVALID");
 const worker=txt(input.worker,150);
 let person;
 if(input.assignedPersonId)person=personById(people,input.assignedPersonId,"darbuotojas",previous?.assignedPersonId);
 else if(worker){
  const matches=people.filter(p=>p.name===worker&&p.role==="darbuotojas"&&(["aktyvus","atostogos"].includes(p.status)||p.id===previous?.assignedPersonId));
  if(matches.length!==1)throw Error("JOB_ASSIGNEE_INVALID");
  person=matches[0];
 }
 const manager=personById(people,input.managerId,"vadybininkas",previous?.managerId);
 const gpsRequired=address.gpsProtectionEnabled===true;
 if(gpsRequired&&!pin(address))throw Error("ADDRESS_PIN_INVALID");
 // Old job flags are accepted for compatibility but never control protection.
 let nextStatus=status;
 if(previous?.status==="atlikta"&&previous.priority!=="auksta"&&priority==="auksta")nextStatus="laukia";
 if(gpsRequired&&nextStatus==="atlikta"&&(!previous||previous.status!=="atlikta"||previous.addressId!==address.id))throw Error("JOB_GPS_PROOF_REQUIRED");
 const sameTarget=previous?.addressId===address.id&&previous?.type===type;
 const oldSelection=sameTarget?previous?.entranceNumbers:undefined;
 if(isStairJob(type)&&previous?.entranceNumbers!==undefined&&!sameTarget&&input.entranceNumbers===undefined)throw Error("JOB_ENTRANCES_INVALID");
 const entranceNumbers=isStairJob(type)?normalizeJobEntrances(input.entranceNumbers,address,type,oldSelection):undefined;
 if(!isStairJob(type)&&input.entranceNumbers!==undefined)throw Error("JOB_ENTRANCES_INVALID");
 return {addressId:address.id,type,...(type==="kita"?{jobName:txt(input.jobName,100,true)}:{}),worker:person?.name||"",assignedPersonId:person?.id,managerId:manager?.id,date,priority,instructions:txt(input.instructions,8000)||address.instructions||"",status:nextStatus,notes:txt(input.notes,8000),...(entranceNumbers!==undefined?{entranceNumbers}:{})};
}
export function prepareAddress(cmd,addresses,id,now,today){
 assertCommand(cmd,["create","update","archive","restore","delete","restoreDeleted"]);
 if(!Array.isArray(addresses)||!day(today))throw Error("CORE_STATE_INVALID");
 const create=cmd.action==="create",previous=create?null:addresses.find(a=>a.id===cmd.id);
 if(!create)checkRevision(previous,cmd);
 if(!create&&Boolean(previous.deletedAt)!==(cmd.action==="restoreDeleted"))throw Error("ADDRESS_DELETED");
 const updatedAt=timeOf(now,previous);
 let a,cascade=null,territoryPatch;
 // Metadata-only territory update: retain the complete authoritative record, including legacy fields.
 const territoryKeys=["territoryAreaM2","propertyAdministrator","propertyAdministratorOther","territoryAreaOutdated","territoryObservations"];
 if(cmd.action==="update"&&obj(cmd.data)&&Object.keys(cmd.data).length>0&&Object.keys(cmd.data).every(k=>territoryKeys.includes(k))){
  if(previous.archivedAt)throw Error("ADDRESS_STATE_INVALID");
  const patch=normalizeTerritoryInfo(cmd.data);
  if(Object.keys(patch).length!==Object.keys(cmd.data).length)throw Error("CORE_FIELD_INVALID");
  territoryPatch=patch;a={...previous,...patch};
  if(a.propertyAdministrator==="Kita"&&!a.propertyAdministratorOther?.trim())throw Error("ADDRESS_ADMINISTRATOR_INVALID");
 }else if(create||cmd.action==="update"){
  a={...addressDraft(cmd.data),id:create?id:previous.id,createdAt:previous?.createdAt??now};
  if(previous?.entranceDetails!==undefined&&cmd.data.entranceDetails===undefined){a.entranceDetails=previous.entranceDetails;a.entrances=previous.entranceDetails.length;}
  if(previous?.entranceDetails!==undefined&&cmd.data.entranceDetails!==undefined)a.entranceDetails=preserveEntranceInfo(previous.entranceDetails,a.entranceDetails);
  for(const k of ["buildingFloorCount","stairMultiplier","territoryEntranceNumber","territoryAreaM2","propertyAdministrator","propertyAdministratorOther","territoryAreaOutdated","territoryObservations","territoryAccessCode","territoryInstructions","territoryToolsLocation","waterLocation","toolLocation"])if(previous?.[k]!==undefined&&cmd.data[k]===undefined)a[k]=previous[k];
  if(a.propertyAdministrator==="Kita"&&!a.propertyAdministratorOther?.trim())throw Error("ADDRESS_ADMINISTRATOR_INVALID");
  if(previous?.planPhotoIds!==undefined&&cmd.data.planPhotoIds===undefined)a.planPhotoIds=previous.planPhotoIds;
  for(const [k,inactive] of [["stairwellVisitsPerWeek",a.type==="teritorija"],["territoryVisitsPerWeek",a.type==="laiptine"]])if(previous?.[k]!=null&&(inactive||previous.type!==a.type&&cmd.data[k]===undefined))a[k]=previous[k];
  if(previous?.archivedAt)a={...a,status:"sustabdytas",archivedAt:previous.archivedAt,preArchiveStatus:previous.preArchiveStatus};
 }else if(cmd.action==="archive"){
  if(previous.archivedAt)throw Error("ADDRESS_STATE_INVALID");
  a={...previous,status:"sustabdytas",archivedAt:updatedAt,preArchiveStatus:previous.status||"aktyvus"};
  cascade={mode:"suspend",at:updatedAt,today};
 }else if(cmd.action==="restore"){
  if(!previous.archivedAt)throw Error("ADDRESS_STATE_INVALID");
  a={...previous,status:previous.preArchiveStatus||"aktyvus",archivedAt:undefined,preArchiveStatus:undefined};
  cascade={mode:"restore",at:updatedAt,archiveAt:previous.archivedAt,today};
 }else if(cmd.action==="restoreDeleted"){
  const old=previous.preDeleteStatus??(previous.archivedAt?"sustabdytas":previous.preArchiveStatus??"sustabdytas");
  a={...previous,status:old,deletedAt:undefined,preDeleteStatus:undefined};
  if(!previous.archivedAt&&["aktyvus","naujas"].includes(old))cascade={mode:"restore",at:updatedAt,archiveAt:previous.deletedAt,today};
 }else{
  a={...previous,status:"sustabdytas",preDeleteStatus:previous.status,deletedAt:updatedAt};
  cascade={mode:"suspend",at:updatedAt,today};
 }
 if(typeof a.id!=="string"||!a.id||create&&addresses.some(x=>x.id===a.id))throw Error("CORE_ID_INVALID");
 return {entity:"addresses",action:cmd.action,expectedUpdatedAt:previous?.updatedAt??null,record:{...a,updatedAt},cascade,...(territoryPatch?{territoryPatch}:{})};
}
export function prepareJob(cmd,state,id,now,author=null){
 assertCommand(cmd,["create","update","archive","restore","delete","restoreDeleted","status","comment","inspection","missed","transfer","cancelOverdue","undoOutcome"]);
 if(!obj(state)||!Array.isArray(state.jobs)||!Array.isArray(state.addresses)||!Array.isArray(state.people))throw Error("CORE_STATE_INVALID");
 const create=cmd.action==="create",previous=create?null:state.jobs.find(j=>j.id===cmd.id);
 if(!create)checkRevision(previous,cmd);
 if(previous?.deletedAt&&cmd.action!=="restoreDeleted"||previous?.archivedAt&&!["restore","delete","restoreDeleted"].includes(cmd.action))throw Error("JOB_STATE_INVALID");
 const updatedAt=timeOf(now,previous);
 let j;
 if(create||cmd.action==="update"){
  const draft=jobDraft(cmd.data,previous,state.addresses,state.people);
  if(previous&&(previous.tabelisPlan||previous.tabelisCompletion)&&(hasWorkEvidence(previous)||previous.date<workDay(now))&&(["addressId","date","type","assignedPersonId"].some(k=>previous[k]!==draft[k])||!sameEntranceSelection(previous.entranceNumbers,draft.entranceNumbers)))throw Error("JOB_TABELIS_HISTORY_PROTECTED");
  if(create)j=history({...draft,id,createdAt:now,inspection:null,comments:[],history:[],completedAt:draft.status==="atlikta"?updatedAt:undefined},updatedAt,"Darbas sukurtas");
  else{
   j={...previous,...draft};if(draft.type!=="kita")delete j.jobName;if(draft.entranceNumbers===undefined)delete j.entranceNumbers;
   if(draft.status!==previous.status){
    j.completedAt=draft.status==="atlikta"?updatedAt:undefined;
    if(draft.status==="laukia")j.inspection=null;
   }
   j=history(j,updatedAt,previous.status==="atlikta"&&j.status==="laukia"?"Darbas atidarytas iš naujo":"Redaguota");
  }
 }else{
  j={...previous};
  const address=state.addresses.find(a=>a.id===j.addressId);
  if(cmd.action==="archive")j=history({...j,archivedAt:updatedAt,archivedByAddressAt:undefined},updatedAt,"Darbas perkeltas į archyvą");
  else if(cmd.action==="delete")j=history({...j,deletedAt:updatedAt},updatedAt,"Administratoriaus sprendimu darbas pašalintas iš aktyvių įrašų");
  else if(cmd.action==="restore"){
   if(!j.archivedAt||!available(address))throw Error("JOB_ADDRESS_UNAVAILABLE");
   j=history({...j,archivedAt:undefined,archivedByAddressAt:undefined},updatedAt,"Darbas grąžintas iš archyvo");
  }else if(cmd.action==="restoreDeleted"){
   if(!j.deletedAt||!available(address))throw Error("JOB_ADDRESS_UNAVAILABLE");
   j=history({...j,deletedAt:undefined},updatedAt,"Administratoriaus sprendimu darbas atkurtas iš pašalintų");
  }else if(cmd.action==="missed"){
   if(!author||author.role==="manager"&&!author.management&&cmd.day!==workDay(now)||!day(cmd.day)||!canActOnDay(j,cmd.day,workDay(now))||!statusActive(address))throw Error("JOB_STATE_INVALID");
   j=history(j,updatedAt,"Darbas neatliktas; perkeliamas į kitą dieną",{workAction:"missed",workDay:cmd.day,personId:j.assignedPersonId??null,personName:j.worker,actorId:author.id,originalDate:j.date});
  }else if(cmd.action==="undoOutcome"){
   const target=day(cmd.day)&&undoTarget(j,cmd.day,workDay(now));
   if(!author||!["admin","manager"].includes(author.role)&&author.management!==true||!target||!statusActive(address))throw Error("JOB_STATE_INVALID");
   const extra={workDay:cmd.day,personId:j.assignedPersonId??null,personName:j.worker,actorId:author.id,originalDate:j.date};
   j=target.kind==="done"?history({...j,status:"laukia",completedAt:undefined,inspection:null},updatedAt,"Atlikimo žyma atšaukta",{...extra,workAction:"reopened"}):history(j,updatedAt,"Neatlikimo žyma atšaukta",{...extra,workAction:"undoMissed",undoOf:target.at});
  }else if(cmd.action==="cancelOverdue"){
   const selectedDay=cmd.day??workDay(now);
   if(!author||!["admin","manager"].includes(author.role)&&author.management!==true||author.role==="manager"&&!author.management&&selectedDay!==workDay(now)||!day(selectedDay)||!canCancelOnDay(j,selectedDay,workDay(now))||!statusActive(address))throw Error("JOB_STATE_INVALID");
   j=history({...j,archivedAt:updatedAt,archivedByAddressAt:undefined},updatedAt,"Darbas atšauktas",{workAction:"cancelled",workDay:dayOutcome(j,selectedDay,workDay(now))==="pending"?selectedDay:workDay(now),personId:j.assignedPersonId??null,personName:j.worker,actorId:author.id,originalDate:j.date});
  }else if(cmd.action==="transfer"){
   const target=state.people.find(p=>p.id===cmd.personId&&p.role==="darbuotojas"&&p.status==="aktyvus");
   if(!author||!target||target.id===j.assignedPersonId||j.status!=="laukia"||!statusActive(address))throw Error("JOB_ASSIGNEE_INVALID");
   const originalPlan=j.tabelisPlan??(j.date>=workDay(now)&&!hasWorkEvidence(j)?captureTabelis(j,address,updatedAt):null);
   j=history({...j,tabelisPlan:originalPlan??undefined,worker:target.name,assignedPersonId:target.id},updatedAt,"Darbas perleistas: "+(previous.worker||"Nepriskirta")+" → "+target.name,{workAction:"transfer",workDay:workDay(now),fromPersonId:previous.assignedPersonId??null,fromPersonName:previous.worker,personId:target.id,personName:target.name,actorId:author.id,originalDate:j.date});
  }else if(cmd.action==="status"){
   const status=one(cmd.status,["laukia","atlikta"]);
   if(status===j.status||status!=="atlikta"&&(Object.hasOwn(cmd,"completedEntranceNumbers")||Object.hasOwn(cmd,"territoryCompleted")))throw Error("JOB_STATE_INVALID");
   if((author?.role==="manager"||author?.management===true)&&(!statusActive(address)||status==="laukia"&&!author.management||status==="atlikta"&&((author.management===true?!day(j.date):!canActOnDay(j,workDay(now),workDay(now)))||j.gpsRequired===true||["laiptine","abu"].includes(j.type)&&j.entranceNumbers?.length&&!Array.isArray(cmd.completedEntranceNumbers))))throw Error("JOB_STATE_INVALID");
   if(status==="atlikta"&&(address?.gpsProtectionEnabled===true||j.gpsRequired===true))throw Error("JOB_GPS_PROOF_REQUIRED");
   if(status==="atlikta"&&!available(address))throw Error("JOB_ADDRESS_UNAVAILABLE");
   const explicitDay=Object.hasOwn(cmd,"completionDay");
   if(explicitDay&&(status!=="atlikta"||!(author?.role==="admin"||author?.management===true)||!day(cmd.completionDay)||cmd.completionDay>workDay(now)||cmd.completionDay>=j.date||!statusActive(address)))throw Error("JOB_COMPLETION_DAY_INVALID");
   const actualDay=explicitDay?cmd.completionDay:workDay(now),completedAt=actualDay===workDay(now)?updatedAt:actualDay+"T12:00:00.000Z";
   j=history({...j,status,completedAt:status==="atlikta"?completedAt:undefined,inspection:status==="laukia"?null:j.inspection},updatedAt,status==="atlikta"?"Darbas užbaigtas":"Darbas atidarytas iš naujo",author?{workAction:status==="atlikta"?"completed":"reopened",workDay:actualDay,personId:j.assignedPersonId??null,personName:j.worker,actorId:author.id,originalDate:j.date}:{});
  }else if(cmd.action==="inspection"){
   const inspection=one(cmd.inspection,["patikrinta","taisyti"]);
   if(j.status!=="atlikta"||!statusActive(address)||j.inspection===inspection)throw Error("JOB_STATE_INVALID");
   j=history({...j,inspection},updatedAt,inspection==="patikrinta"?"Darbas patikrintas":"Reikia taisyti");
  }else if(cmd.action==="comment"){
   const text=txt(cmd.text,4000,true);
   if(!Array.isArray(j.comments)||j.comments.length>=1000)throw Error("CORE_COMMENT_LIMIT");
   const signed=author===null?{}:commentAuthor(author);
   j={...j,comments:[...j.comments,{id,at:updatedAt,text,...signed}]};
  }
 }
 const accountAddress=state.addresses.find(a=>a.id===j.addressId);
 if(create||cmd.action==="update"&&previous&&!hasWorkEvidence(previous)&&previous.date>=workDay(now)&&(["addressId","date","type","assignedPersonId"].some(k=>previous[k]!==j[k])||!sameEntranceSelection(previous.entranceNumbers,j.entranceNumbers)))j.tabelisPlan=captureTabelis(j,accountAddress,updatedAt)??undefined;
 if(j.status==="atlikta"&&(!previous||previous.status!=="atlikta")){
  if(previous?.status==="laukia"&&j.tabelisPlan===previous.tabelisPlan)j.tabelisPlan=currentStairPlan(previous,accountAddress,workDay(now));
  j.tabelisCompletion=captureCompletion(j,accountAddress,updatedAt,cmd.completedEntranceNumbers,cmd.territoryCompleted)??undefined;
  if(j.tabelisCompletion&&j.history?.length){const extra={workAction:"completed",workDay:workDay(j.completedAt),personId:j.assignedPersonId??null,personName:j.worker,originalDate:j.date,tabelis:j.tabelisCompletion};if(create)j=history(j,updatedAt,"Darbas užbaigtas",extra);else j.history=j.history.map((h,i)=>i===j.history.length-1?{...h,...extra}:h);}
 }
 if(!["comment","inspection"].includes(cmd.action)&&j.history?.length){const first=previous?.history?.length??0;j.history=j.history.map((h,i)=>i<first||!h.workAction&&(cmd.action==="create"||cmd.action==="update"&&previous?.status===j.status)?h:{...h,auditAction:h.auditAction??h.workAction??({update:previous?.status==="atlikta"&&j.status==="laukia"?"reopened":"edited",archive:"archived",delete:"deleted",restore:"restored",restoreDeleted:"restored",status:j.status==="atlikta"?"completed":"reopened"}[cmd.action]??cmd.action),personId:h.personId??j.assignedPersonId??null,personName:h.personName??j.worker,actorId:author?.id??h.actorId??null,actorName:author?.displayName??h.actorName??null,previousStatus:previous?.status??null,newStatus:j.status,quantity:h.tabelis?.stairs??j.tabelisPlan?.stairs??null});}
 if(typeof j.id!=="string"||!j.id||create&&state.jobs.some(x=>x.id===j.id))throw Error("CORE_ID_INVALID");
 // Proof fields can only come from the future dedicated GPS API, not this client command.
 if(!["comment","inspection"].includes(cmd.action)){delete j.gpsVerification;delete j.gpsOverride;delete j.gpsRequired;delete j.gpsRadiusMeters;}
 return {entity:"jobs",action:cmd.action,expectedUpdatedAt:previous?.updatedAt??null,record:{...j,updatedAt}};
}
// Author is server-supplied, never a client command field.
export function commentAuthor(author){
 if(!author||typeof author.id!=="string"||!author.id||!["admin","manager","worker"].includes(author.role)||typeof author.displayName!=="string")throw Error("CORE_COMMENT_AUTHOR_INVALID");
 return {authorId:author.id,authorName:author.displayName.trim().slice(0,150)||({admin:"Administratorius",manager:"Vadybininkas",worker:"Darbuotojas"})[author.role],authorRole:author.role};
}
export {day,ref,pin,available,statusActive};
