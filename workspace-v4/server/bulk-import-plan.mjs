// Server-side import planning. No writes, caller-supplied SQL, or guessed dates.
// Only empty personnel fields and newly created addresses are eligible.
import {reviewSourceManifest,importAddressKey} from "../src/lib/bulk-import-preview.mjs";
import {prepareAddress} from "./address-job-contract.mjs";
import {validateScheduleDraft} from "./schedule-contract.mjs";
const date=v=>typeof v==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+"T00:00:00Z"))&&new Date(v+"T00:00:00Z").toISOString().slice(0,10)===v;
const pick=(v,keys)=>Object.fromEntries(keys.filter(k=>Object.hasOwn(v,k)).map(k=>[k,v[k]]));
const cleanText=v=>typeof v==="string"?v.trim():"";
const join=(v,max)=>{const s=v.filter(Boolean).join("\n");if(s.length>max)throw Error("IMPORT_NOTES_TOO_LONG");return s;};
function safeInfo(a){
 // Preserve uncertain source details as notes, rather than inventing physical entrance numbers or repeat patterns.
 const notes=[];
 for(const x of a.nonNumberedEntranceSource||[])notes.push("Nenumeruota laiptinė: "+JSON.stringify(pick(x,["number","code","floor","water_or_tools","region_or_note","extra"])));
 const territory=a.territoryScheduleSource||[];
 for(const x of territory){const n=cleanText(x.adjacent_code_or_note);if(n)notes.push("Teritorijos šaltinio pastaba: "+n);}
 return join([...new Set(notes)],8000);
}
export function buildImportPlan(manifest,state,options,clock,idFor){
 if(!options||Object.keys(options).sort().join(",")!=="includeAdditional,startDate"||typeof options.includeAdditional!=="boolean"||!date(options.startDate)||!date(clock.today)||options.startDate<clock.today||typeof idFor!=="function")throw Error("IMPORT_OPTIONS_INVALID");
 const review=reviewSourceManifest(manifest,state);if(review.errors.length)throw Error("IMPORT_REVIEW_ERRORS");
 const people=[],addresses=[],schedules=[],skipped=[],byKey=new Map(),peopleById=new Map(state.people.map(p=>[p.id,p])),reviewPeople=new Set();
 const existingAddressKeys=new Set(state.addresses.map(a=>importAddressKey(a.street,a.city)));
 for(const p of manifest.personPatches){
  if(p.review){reviewPeople.add(p.personId);skipped.push({kind:"person",reason:"SOURCE_REVIEW",personId:p.personId});continue;}
  const current=peopleById.get(p.personId);
  if(current.employeeCode&&current.employeeCode!==p.employeeCode||p.phone&&current.phone&&current.phone!==p.phone)throw Error("IMPORT_PERSON_NONEMPTY_CONFLICT");
  const patch={id:p.personId,expectedUpdatedAt:p.expectedUpdatedAt};
  if(!current.employeeCode)patch.employeeCode=p.employeeCode;
  if(p.phone&&!current.phone)patch.phone=p.phone;
  if(Object.keys(patch).length>2)people.push(patch);
 }
 for(const source of manifest.objects){
  const key=importAddressKey(source.street,source.proposedCity);
  if(source.tier==="additional_review"&&!options.includeAdditional){skipped.push({kind:"object",reason:"ADDITIONAL_REVIEW",key});continue;}
  if(existingAddressKeys.has(key)){skipped.push({kind:"object",reason:"EXISTING_ADDRESS_PRESERVED",key});continue;}
  const rows=source.entranceDetails.map(e=>{
   const r=pick(e,["number","code","floorCount","notes","waterLocation","toolLocation"]);
   if(Array.isArray(e.waterOrToolsSource)&&e.waterOrToolsSource.length){
    r.notes=join([r.notes,"Vandens / įrankių šaltinis: "+JSON.stringify(e.waterOrToolsSource)],2000);
   }
   return r;
  });
  const a=prepareAddress({action:"create",data:{street:source.street,city:source.proposedCity,type:source.type,status:source.tier==="additional_review"?"sustabdytas":"aktyvus",entrances:rows.length,entranceDetails:rows,territoryAreaM2:source.territoryAreaM2??null,notes:safeInfo(source),instructions:"",accessCode:"",gpsProtectionEnabled:false}},[],idFor("address",key),clock.now,clock.today).record;
  addresses.push(a);byKey.set(key,a);
 }
 for(const source of manifest.assignmentDrafts){
  const key=importAddressKey(source.street,source.proposedCity),target=byKey.get(key);
  if(!target||target.status!=="aktyvus"||source.review||reviewPeople.has(source.personId)||!source.weeklySourceDays?.length){
   skipped.push({kind:"assignment",reason:source.review||reviewPeople.has(source.personId)?"SOURCE_REVIEW":"OBJECT_OR_DAYS_UNAVAILABLE",key,personId:source.personId,service:source.service});continue;
  }
  const draft={address_id:target.id,person_id:source.personId,recurrence:"weekly",service_types:[source.service],stair_days:source.service==="laiptine"?source.weeklySourceDays:[],yard_days:source.service==="teritorija"?source.weeklySourceDays:[],single_date:null,start_date:options.startDate,start_time:null,travel_mode:"self",company_pass:false,pass_valid_until:null,notes:"Pagal pateiktus valymo grafikus."};
  const r=validateScheduleDraft(draft,{addresses:[target],people:state.people},clock.today);
  schedules.push({...r,id:idFor("schedule",JSON.stringify([key,source.personId,source.service])),assignmentId:idFor("assignment",JSON.stringify([key,source.personId]))});
 }
 if(new Set(addresses.map(a=>a.id)).size!==addresses.length||new Set(schedules.map(r=>r.id)).size!==schedules.length)throw Error("IMPORT_ID_CONFLICT");
 return {people,addresses,schedules,skipped,counts:{people:people.length,phones:people.filter(p=>p.phone).length,addresses:addresses.length,entrances:addresses.reduce((n,a)=>n+a.entrances,0),schedules:schedules.length,skipped:skipped.length}};
}
