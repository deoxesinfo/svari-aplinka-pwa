export const COLLECTIONS=Object.freeze(["people","addresses","jobs","recruitmentLinks","schedules"]);
export const MAX_PAGES=200;
function validId(id){return typeof id==="string"&&/^[A-Za-z0-9_-]{1,128}$/.test(id);}
export function acceptPage(kind,value,after){
 if(!COLLECTIONS.includes(kind)||value?.ok!==true||value.collection!==kind||!Array.isArray(value.items)||value.items.length>100)throw Error("CORE_PAGE_INVALID");
 let prev=after;
 for(const item of value.items){if(!validId(item?.id)||prev!==null&&item.id<=prev)throw Error("CORE_PAGE_INVALID");prev=item.id;}
 if(value.next!==null&&(value.items.length!==100||value.next!==prev))throw Error("CORE_CURSOR_INVALID");
 return {items:value.items,next:value.next};
}
export async function collectPages(kind,fetchPage,max=MAX_PAGES){
 if(!Number.isInteger(max)||max<1||max>MAX_PAGES)throw Error("CORE_PAGE_LIMIT");
 const items=[];let cursor=null;
 for(let i=0;i<max;i++){
  const page=acceptPage(kind,await fetchPage(kind,cursor),cursor);
  items.push(...page.items);cursor=page.next;
  if(cursor===null)return items;
 }
 throw Error("CORE_PAGE_LIMIT");
}
export function confirmMutation(kind,command,value){
 if(value?.ok!==true)throw Error("CORE_MUTATION_UNCONFIRMED");
 if(kind==="people"&&command.action==="createBatch"){if(!Array.isArray(command.rows)||!Array.isArray(value.people)||value.people.length!==command.rows.length||new Set(value.people.map(p=>p?.id)).size!==command.rows.length||value.people.some((p,i)=>!validId(p?.id)||p.name!==command.rows[i].name||p.positionTitle!==command.rows[i].positionTitle))throw Error("CORE_MUTATION_UNCONFIRMED");return value;}
 const item=kind==="people"?value.person:kind==="schedules"?value.schedule:value.item;
 if(kind==="people"&&["trash","restoreTrash"].includes(command.action)){if(value.id!==command.id)throw Error("CORE_MUTATION_UNCONFIRMED");return value;}
 if(["addresses","jobs"].includes(kind)&&command.action==="purge"){if(value.id!==command.id||value.removed!==true)throw Error("CORE_MUTATION_UNCONFIRMED");return value;}
 if(kind==="people"&&command.action==="purge"){if(value.id!==command.id||value.removed!==true)throw Error("CORE_MUTATION_UNCONFIRMED");return value;}
 if(kind==="recruitmentLinks"&&command.action==="rename"){if(value.id!==command.id||value.title!==command.title.trim())throw Error("CORE_MUTATION_UNCONFIRMED");return value;}
 if(kind==="recruitmentLinks"&&["activate","deactivate"].includes(command.action)){if(value.id!==command.id||value.active!==(command.action==="activate"))throw Error("CORE_MUTATION_UNCONFIRMED");return value;}
 if(kind==="recruitmentLinks"&&["delete","restore","purge","deletePermanent"].includes(command.action)){if(value.id!==command.id)throw Error("CORE_MUTATION_UNCONFIRMED");return value;}
 if(!validId(item?.id)||command.action!=="create"&&item.id!==command.id)throw Error("CORE_MUTATION_UNCONFIRMED");
 if(kind==="schedules"&&command.action==="change"&&command.scope==="assignment"){
  const originals=value.originals,replacements=value.replacements,ids=command.groupRules?.map(r=>r.id).sort(),chosen=command.service,person=command.operation==="transfer"?command.person_id:item.person_id;
  if(!Array.isArray(ids)||!Array.isArray(originals)||JSON.stringify(originals.map(r=>r.id).sort())!==JSON.stringify(ids)||originals.some(r=>r.address_id!==item.address_id||r.person_id!==item.person_id||r.active!==false&&(r.active!==true||r.service_types?.length!==1||r.service_types.includes(chosen)))||!Array.isArray(replacements)||replacements.length>8||command.operation==="remove"&&replacements.length!==0||command.operation==="edit"&&replacements.length!==1||new Set(replacements.map(r=>r.id)).size!==replacements.length||replacements.some(r=>!validId(r.id)||ids.includes(r.id)||r.active!==true||r.address_id!==item.address_id||r.person_id!==person||r.service_types?.length!==1||r.service_types[0]!==chosen)||!Number.isSafeInteger(value.generated)||value.generated<0||value.generated>216||![value.affected,value.preserved].every(n=>Number.isSafeInteger(n)&&n>=0&&n<=500))throw Error("CORE_MUTATION_UNCONFIRMED");
  return value;
 }
 if(kind==="schedules"&&(!Number.isSafeInteger(value.generated)||value.generated<0||value.generated>56))throw Error("CORE_MUTATION_UNCONFIRMED");
 if(kind==="schedules"&&command.action==="change"){if(command.mergeRules&&value.merged!==command.mergeRules.length||value.merged!==undefined&&(!Number.isSafeInteger(value.merged)||value.merged!==(command.mergeRules?.length??0)))throw Error("CORE_MUTATION_UNCONFIRMED");if(!Number.isSafeInteger(value.affected)||value.affected<0||value.affected>56)throw Error("CORE_MUTATION_UNCONFIRMED");if(command.scope==="rule"){if(item.active!==false||command.operation!=="remove"&&(!validId(value.replacement?.id)||value.replacement.id===item.id||value.replacement.active!==true||value.replacement.address_id!==item.address_id||value.replacement.person_id!==(command.operation==="transfer"?command.person_id:item.person_id))||command.operation==="remove"&&value.replacement!==null)throw Error("CORE_MUTATION_UNCONFIRMED");}else if(value.affected!==1||value.replacement!==null||value.generated!==0)throw Error("CORE_MUTATION_UNCONFIRMED");
 if(command.scope==="rule"&&command.service){const chosen=command.service,other=item.service_types?.filter(s=>s!==chosen)??[];if(!item.service_types?.includes(chosen)||value.replacement?.service_types?.length!==1||value.replacement.service_types[0]!==chosen)throw Error("CORE_MUTATION_UNCONFIRMED");if(other.length){const k=value.retained;if(other.length!==1||!validId(k?.id)||k.id===item.id||k.id===value.replacement.id||k.active!==true||k.address_id!==item.address_id||k.person_id!==item.person_id||k.service_types?.length!==1||k.service_types[0]!==other[0])throw Error("CORE_MUTATION_UNCONFIRMED");}else if(value.retained)throw Error("CORE_MUTATION_UNCONFIRMED");}
 }
 return value;
}
