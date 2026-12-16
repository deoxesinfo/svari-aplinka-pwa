// Staged V4.1 personnel command contract. Profile operations never grant account permissions.
import {validateResidence} from "./person-residence.mjs";
const personFields=["name","role","showPersonnelGroup","position","positionTitle","employeeCode","status","notes","phone","startedAt","endedAt","homeAddress","homeCity","homeCityOther"];
function object(v){return v!==null&&typeof v==="object"&&!Array.isArray(v);}
function day(v){if(typeof v!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(v))return false;const d=new Date(v+"T00:00:00Z");return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===v;}
function nameKey(v){return v.trim().normalize("NFC").toLocaleLowerCase("lt");}
function working(s){return s==="aktyvus"||s==="atostogos";}
function textField(v,max,required=false){if(v==null&&!required)return "";if(typeof v!=="string"||v.trim().length>max||(required&&!v.trim())||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(v))throw Error("PERSON_FIELD_INVALID");return v.trim();}
function dateField(v){if(v==null||v==="")return undefined;if(!day(v))throw Error("PERSON_DATE_INVALID");return v;}
export function validatePersonDraft(input,previous){
 if(!object(input)||Object.keys(input).some(k=>!personFields.includes(k)))throw Error("PERSON_FIELD_INVALID");
 const name=textField(input.name,150,true),role=input.role,status=input.status;
 if(!["darbuotojas","vadybininkas","kandidatas"].includes(role)||!["aktyvus","atostogos","nebedirba","kandidatas"].includes(status))throw Error("PERSON_ROLE_STATUS_INVALID");
 if((role==="kandidatas")!==(status==="kandidatas"))throw Error("PERSON_ROLE_STATUS_INVALID");
 if(input.showPersonnelGroup!==undefined&&typeof input.showPersonnelGroup!=="boolean")throw Error("PERSON_GROUP_INVALID");
 const position=input.position??"";
 if(!["valytojas","kiemsargis","valytojas_kiemsargis","vadybininkas","kita",""].includes(position))throw Error("PERSON_POSITION_INVALID");
 const employeeCode=textField(input.employeeCode,12),phone=textField(input.phone,22),positionTitle=textField(input.positionTitle,100);
 if(employeeCode&&!/^[0-9]{1,12}$/.test(employeeCode))throw Error("PERSON_CODE_INVALID");
 if(phone&&(!/^[+()0-9 .-]{6,22}$/.test(phone)||phone.replace(/\D/g,"").length<6))throw Error("PERSON_PHONE_INVALID");
 const startedAt=dateField(input.startedAt),endedAt=dateField(input.endedAt);
 if(working(status)&&!startedAt&&(previous?.startedAt||previous?.status==="nebedirba"))throw Error("PERSON_WORK_PERIOD_INVALID");
 // Original personnel form allows an unknown end date and active personnel may have a recorded end date.
 if(role==="kandidatas"&&(startedAt||endedAt))throw Error("PERSON_CANDIDATE_DATE_INVALID");
 if(startedAt&&endedAt&&endedAt<startedAt)throw Error("PERSON_WORK_PERIOD_INVALID");
 if(previous?.status==="nebedirba"&&working(status)&&previous.endedAt&&startedAt<=previous.endedAt)throw Error("PERSON_REHIRE_DATE_INVALID");
 return {name,role,status,showPersonnelGroup:input.showPersonnelGroup??true,position,positionTitle,employeeCode,phone,...validateResidence(input,previous),notes:textField(input.notes,5000),...(startedAt?{startedAt}:{}),...(endedAt?{endedAt}:{})};
}
export function derivePeriods(previous,input){
 const periods=previous?.employmentPeriods?.map(p=>({...p}))??(previous?.startedAt?[{startedAt:previous.startedAt,endedAt:previous.endedAt}]:[]);
 if(input.role==="kandidatas")return periods;
 const wasWorking=previous?working(previous.status):false,nowWorking=working(input.status),start=input.startedAt||"";
 if(nowWorking&&!wasWorking){if(start)periods.push({startedAt:start});}
 else if(nowWorking&&wasWorking){const last=periods.at(-1);if(last&&!last.endedAt&&start)last.startedAt=start;else if((!last||last.endedAt)&&start)periods.push({startedAt:start});}
 else if(!nowWorking&&wasWorking){const last=periods.at(-1);if(last&&!last.endedAt)last.endedAt=input.endedAt;else if(!last)periods.push({startedAt:start||undefined,endedAt:input.endedAt});}
 else if(!nowWorking&&periods.length){const last=periods.at(-1);if(last){if(input.endedAt)last.endedAt=input.endedAt;else delete last.endedAt;}}
 return periods;
}
export function preparePerson(command,people,id,now){
 if(!object(command)||!Array.isArray(people)||!["create","update","archive","purge"].includes(command.action)||typeof now!=="string"||!Number.isFinite(Date.parse(now)))throw Error("PERSON_COMMAND_INVALID");
 const creating=command.action==="create",archiving=command.action==="archive",purging=command.action==="purge";
 const keys=creating?["action","data"]:archiving?["action","id","expectedUpdatedAt","endedAt"]:purging?["action","id","expectedUpdatedAt","confirmation"]:["action","id","expectedUpdatedAt","data"];
 if(Object.keys(command).sort().join(",")!==keys.sort().join(","))throw Error("PERSON_COMMAND_INVALID");
 if(!creating&&(typeof command.id!=="string"||typeof command.expectedUpdatedAt!=="string"))throw Error("PERSON_COMMAND_INVALID");
 const previous=creating?null:people.find(p=>p.id===command.id);
 if(!creating&&(!previous||previous.updatedAt!==command.expectedUpdatedAt))throw Error("PERSON_CONFLICT");
 if(purging){
  if(previous.status!=="nebedirba"||command.confirmation!=="PAŠALINTI")throw Error("PERSON_PURGE_INVALID");
  return {id:previous.id,action:"purge",status:previous.status,updatedAt:new Date(Math.max(Date.parse(now),Date.parse(previous.updatedAt)+1)).toISOString(),expectedUpdatedAt:previous.updatedAt};
 }
 if(archiving&&(previous.status==="nebedirba"||previous.status==="kandidatas"||previous.role==="kandidatas"))throw Error("PERSON_ARCHIVE_INVALID");
 if(archiving&&!day(command.endedAt))throw Error("PERSON_END_REQUIRED");
 let input=command.data;
 if(archiving){input=Object.fromEntries(personFields.filter(k=>Object.hasOwn(previous,k)).map(k=>[k,previous[k]]));input={...input,status:"nebedirba",endedAt:command.endedAt};}
 if(previous&&working(previous.status)&&input?.status==="nebedirba"&&!input.endedAt){
  const today=new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Vilnius",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date(now));
  input={...input,endedAt:input.startedAt&&input.startedAt>today?input.startedAt:today};
 }
 const draft=validatePersonDraft(input,previous);
 const normalizedName=nameKey(draft.name);
 if(people.some(p=>p.id!==previous?.id&&nameKey(p.name)===normalizedName))throw Error("PERSON_DUPLICATE_NAME");
 if(draft.employeeCode&&people.some(p=>p.id!==previous?.id&&p.employeeCode===draft.employeeCode))throw Error("PERSON_DUPLICATE_CODE");
 const recordId=creating?id:previous.id;
 if(typeof recordId!=="string"||!recordId)throw Error("PERSON_ID_INVALID");
 if(creating&&people.some(p=>p.id===recordId))throw Error("PERSON_ID_INVALID");
 const updatedAt=new Date(Math.max(Date.parse(now),previous?Date.parse(previous.updatedAt)+1:0)).toISOString();
 const data={...draft,createdAt:previous?.createdAt??now,employmentPeriods:derivePeriods(previous,draft),normalizedName,...(previous?.temporaryWorker===true?{temporaryWorker:true,contactEmail:previous.contactEmail??""}:{})};
 return {id:recordId,status:draft.status,updatedAt,expectedUpdatedAt:previous?.updatedAt??null,data,action:command.action};
}

// Linked profiles can edit non-identity fields without invalidating existing assignments.
// Display-name edits retain the immutable person ID. Role, status and employment dates remain guarded.
export function linkedProfileEditAllowed(previous,plan){
 if(!previous||plan?.action!=="update"||plan.id!==previous.id||plan.expectedUpdatedAt!==previous.updatedAt||!plan.data)return false;
 return previous.status===plan.status&&["role","endedAt"].every(k=>(previous[k]??null)===(plan.data[k]??null))&&((previous.startedAt??null)===(plan.data.startedAt??null)||(!previous.startedAt&&working(previous.status)&&!!plan.data.startedAt&&!previous.employmentPeriods?.some(p=>p.startedAt&&!p.endedAt)));
}

// A status-only departure may suspend the linked login, not change identity.
export function linkedDeparture(previous,plan){
 return !!previous&&working(previous.status)&&plan?.status==="nebedirba"&&["archive","update"].includes(plan.action)&&plan.id===previous.id&&plan.expectedUpdatedAt===previous.updatedAt&&!!plan.data&&["name","role","startedAt"].every(k=>(previous[k]??null)===(plan.data[k]??null));
}
export function linkedRehire(previous,plan){
 return !!previous&&previous.status==="nebedirba"&&working(plan?.status)&&plan.action==="update"&&plan.id===previous.id&&plan.expectedUpdatedAt===previous.updatedAt&&!!plan.data&&["name","role"].every(k=>previous[k]===plan.data[k]);
}
