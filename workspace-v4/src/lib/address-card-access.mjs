import {commonBuildingFloors} from "./address-extensions.mjs";
import {territoryAccessInfo} from "./job-entrances.mjs";
const value=v=>typeof v==="string"?v.trim():"";
// Presentation only: the server's existing address projection remains authoritative.
export function addressCardAccess(address,canShowCodes){
 const a=address??{},codes=canShowCodes===true&&!a.archivedAt&&!a.deletedAt;
 const stairs=a.type!=="teritorija"&&Array.isArray(a.entranceDetails)?a.entranceDetails.filter(r=>Number.isSafeInteger(r?.number)&&r.number>0).map(r=>({number:r.number,code:codes?value(r.code):"",water:value(r.waterLocation),tools:value(r.toolLocation),notes:value(r.notes),...(r.instructions?{instructions:value(r.instructions)}:{}),floorCount:Number.isSafeInteger(r.floorCount)&&r.floorCount>0?r.floorCount:null})):[];
 const territory=a.type==="laiptine"?null:{entranceNumber:Number.isSafeInteger(a.territoryEntranceNumber)&&a.territoryEntranceNumber>=1&&a.territoryEntranceNumber<=10000?a.territoryEntranceNumber:null,code:codes?territoryAccessInfo(a,"teritorija",undefined)?.code??"":"",tools:value(a.territoryToolsLocation),area:Number.isFinite(a.territoryAreaM2)&&a.territoryAreaM2>=0?a.territoryAreaM2:null};
 return {stairs,territory,buildingFloors:commonBuildingFloors(a),legacyCode:codes&&a.type!=="teritorija"?value(a.accessCode):"",water:value(a.waterLocation),tools:value(a.toolLocation),notes:value(a.notes),codes};
}

 // Use only completed, already authorized collections. No inference from absent schedules.
export function addressCardContext(people,jobs,assignments,today,{showPeople,showJobs}){
 const names=new Map(),next=new Map();
 if(showPeople){
  const authorized=new Map(people.filter(p=>!p.deletedAt&&typeof p.name==="string"&&p.name.trim()).map(p=>[p.id,p.name.trim()]));
  for(const [id,ids] of assignments){
   const list=[...new Set([...ids].map(x=>authorized.get(x)).filter(Boolean))].sort((a,b)=>a.localeCompare(b,"lt"));
   if(list.length)names.set(id,list);
  }
 }
 if(showJobs)for(const j of jobs){
  if(j.deletedAt||j.archivedAt||j.status!=="laukia"||typeof j.addressId!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(j.date)||j.date<today)continue;
  const time=typeof j.startTime==="string"&&/^([01]\d|2[0-3]):[0-5]\d$/.test(j.startTime)?j.startTime:"";
  const old=next.get(j.addressId);
  if(!old||j.date<old.date||j.date===old.date&&time&&(!old.time||time<old.time))next.set(j.addressId,{date:j.date,time});
 }
 return {names,next};
}

// Shared authorized service-level view, no new requests or assignments inferred from address-wide links.
export function addressServiceContext(people,jobs,schedules,today,{showPeople,showJobs}){
 const result=new Map(),names=new Map(people.filter(p=>!p.deletedAt&&typeof p.name==="string"&&p.name.trim()).map(p=>[p.id,p.name]));
 const get=(id,service)=>{let item=result.get(id);if(!item){item={laiptine:{rules:[],workers:[],next:null},teritorija:{rules:[],workers:[],next:null}};result.set(id,item);}return item[service];};
 const addWorker=(item,id)=>{const name=names.get(id);if(name&&!item.workers.some(p=>p.id===id))item.workers.push({id,name});};
 if(showPeople)for(const r of schedules){if(!r.active||r.recurrence==="once"&&r.single_date<today)continue;for(const service of ["laiptine","teritorija"]){if(!r.service_types.includes(service))continue;const item=get(r.address_id,service);addWorker(item,r.person_id);item.rules.push({rule:r,name:names.get(r.person_id)??"Darbuotojas nepasiekiamas"});}}
 if(showJobs)for(const j of jobs){if(j.deletedAt||j.archivedAt||j.status!=="laukia"||typeof j.addressId!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(j.date)||j.date<today)continue;for(const service of ["laiptine","teritorija"]){if(j.type!==service&&j.type!=="abu")continue;const item=get(j.addressId,service);if(showPeople)addWorker(item,j.assignedPersonId);const time=typeof j.startTime==="string"&&/^([01]\d|2[0-3]):[0-5]\d$/.test(j.startTime)?j.startTime:"";if(!item.next||j.date<item.next.date||j.date===item.next.date&&time&&(!item.next.time||time<item.next.time))item.next={date:j.date,time};}}
 return result;
}
