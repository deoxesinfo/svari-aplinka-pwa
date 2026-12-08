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
 if(kind==="recruitmentLinks"&&["delete","restore","purge","deletePermanent"].includes(command.action)){if(value.id!==command.id)throw Error("CORE_MUTATION_UNCONFIRMED");return value;}
 if(!validId(item?.id)||command.action!=="create"&&item.id!==command.id)throw Error("CORE_MUTATION_UNCONFIRMED");
 if(kind==="schedules"&&(!Number.isSafeInteger(value.generated)||value.generated<0||value.generated>56))throw Error("CORE_MUTATION_UNCONFIRMED");
 return value;
}
