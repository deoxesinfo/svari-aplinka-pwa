// Presentation only: never mutate records or persist access information.
const collator=new Intl.Collator("lt",{numeric:true,sensitivity:"base"});
export const ADDRESS_SORTS=Object.freeze({az:"A–Ž",za:"Ž–A",new:"Naujausi",old:"Seniausi",jobs:"Daugiausia darbų",entrances:"Daugiausia laiptinių",priority:"Prioritetiniai pirmiausia"});
export const DEFAULT_ADDRESS_FILTERS=Object.freeze({city:"",type:"",person:"",code:"",assigned:"",status:""});
const nonempty=v=>typeof v==="string"&&v.trim().length>0;
const nameCompare=(a,b)=>collator.compare(a.street,b.street)||collator.compare(a.city,b.city)||String(a.id).localeCompare(String(b.id));
export function addressListContext(addresses,jobs,schedules,today){
 const counts=new Map(),assignments=new Map();
 const assign=(id,person)=>{if(!nonempty(person))return;let people=assignments.get(id);if(!people)assignments.set(id,people=new Set());people.add(person);};
 for(const a of addresses)for(const person of a.assignedPersonIds??[])assign(a.id,person);
 for(const s of schedules)if(s.active===true&&(s.recurrence!=="once"||s.single_date>=today))assign(s.address_id,s.person_id);
 for(const j of jobs){if(!j.deletedAt){counts.set(j.addressId,(counts.get(j.addressId)||0)+1);if(!j.archivedAt&&j.date>=today)assign(j.addressId,j.assignedPersonId);}}
 return {counts,assignments};
}
export function addressListView(addresses,{term="",addressId="",priorityOnly=false,archived=false,sort="az",filters=DEFAULT_ADDRESS_FILTERS,counts=new Map(),assignments=new Map()}={}){
 const q=term.trim().toLocaleLowerCase("lt");
 const rows=addresses.filter(a=>{
  if(addressId&&a.id!==addressId||a.deletedAt||Boolean(a.archivedAt)!==archived||!(a.street+" "+a.city).toLocaleLowerCase("lt").includes(q)||priorityOnly&&!a.isPriority)return false;
  const people=assignments.get(a.id),hasAssigned=Boolean(people?.size);
  if(filters.city&&a.city!==filters.city||filters.type&&a.type!==filters.type||filters.status&&(a.status||"aktyvus")!==filters.status||filters.person&&!people?.has(filters.person))return false;
  if(filters.assigned==="yes"&&!hasAssigned||filters.assigned==="no"&&hasAssigned)return false;
  if(filters.code){
   if(a.type==="teritorija")return false;
   const hasCode=nonempty(a.accessCode)||(a.entranceDetails??[]).some(e=>nonempty(e.code));
   if(filters.code==="yes"&&!hasCode||filters.code==="no"&&hasCode)return false;
  }
  return true;
 });
 const count=a=>counts.get(a.id)||0;
 const timestamp=a=>typeof a.createdAt==="string"&&Number.isFinite(Date.parse(a.createdAt))?Date.parse(a.createdAt):null;
 return rows.sort((a,b)=>{
  let n=0;
  if(sort==="za")return -nameCompare(a,b);
  if(sort==="jobs")n=count(b)-count(a);
  if(sort==="entrances")n=(Number(b.entrances)||0)-(Number(a.entrances)||0);
  if(sort==="priority")n=Number(Boolean(b.isPriority))-Number(Boolean(a.isPriority));
  if(sort==="new"||sort==="old"){const x=timestamp(a),y=timestamp(b);n=x===null?(y===null?0:1):y===null?-1:sort==="new"?y-x:x-y;}
  return n||nameCompare(a,b);
 });
}
