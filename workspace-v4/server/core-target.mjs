import {CORE_QUERIES,rowOf} from './core-contract.mjs';
export function targetQuery(kind,org,id){
 if(!Object.hasOwn(CORE_QUERIES,kind)||typeof org!=="string"||!org||typeof id!=="string"||!id||id.length>128)throw Error("TARGET_INVALID");
 const col=kind==="jobs"?"j.id":"id",base=CORE_QUERIES[kind],suffix=" ORDER BY "+col+" LIMIT ?";
 if(!base.endsWith(suffix))throw Error("TARGET_INVALID");
 return {sql:base.slice(0,-suffix.length)+" AND "+col+"=? LIMIT 2",args:[org,id]};
}
export function workerNameQuery(org,name){
 if(typeof org!=="string"||!org||typeof name!=="string"||!name||name.length>150)throw Error("TARGET_INVALID");
 return {sql:CORE_QUERIES.people.replace(" ORDER BY id LIMIT ?"," AND json_extract(data_json,'$.name')=? AND json_extract(data_json,'$.role')='darbuotojas' ORDER BY id LIMIT 3"),args:[org,name]};
}
export function unpackTarget(kind,result,max=1){
 if(result?.success!==true||!Array.isArray(result.results)||result.results.length>max)throw Error("TARGET_UNCONFIRMED");
 return result.results.map(r=>rowOf(kind,r));
}
async function runTarget(db,kind,q,max=1){return unpackTarget(kind,await db.prepare(q.sql).bind(...q.args).all(),max);}
export async function targetRow(db,kind,org,id){
 if(typeof id!=="string"||!id||id.length>128)return null;
 return (await runTarget(db,kind,targetQuery(kind,org,id)))[0]??null;
}
export async function loadMutationState(db,org,entity,command){
 const result={people:[],addresses:[],jobs:[],schedules:[]};
 if(!command||typeof command!=="object"||Array.isArray(command))return result;
 if(entity==="addresses"){if(command.action!=="create"){const a=command.action==="restoreDeleted"&&typeof command.id==="string"&&command.id.length<=128?(await runTarget(db,"addresses",{sql:"SELECT id,data_json,status,updated_at,archived_at,deleted_at FROM sa_addresses WHERE organization_id=? AND id=? AND deleted_at IS NOT NULL AND json_extract(data_json,'$._addressRemoved') IS NULL LIMIT 2",args:[org,command.id]}))[0]:await targetRow(db,"addresses",org,command.id);if(a)result.addresses.push(a);}return result;}
 if(entity!=="jobs")throw Error("TARGET_INVALID");
 const old=command.action!=="create"?await targetRow(db,"jobs",org,command.id):null;
 if(old)result.jobs.push(old);
 const data=command.action==="create"||command.action==="update"?command.data:null;
 const addr=await targetRow(db,"addresses",org,data?.addressId??old?.addressId);if(addr)result.addresses.push(addr);
 if(command.action==="transfer"){const p=await targetRow(db,"people",org,command.personId);if(p)result.people.push(p);}
 if(data&&typeof data==="object"&&!Array.isArray(data)){
  const ids=[data.assignedPersonId,data.managerId].filter(v=>typeof v==="string"&&v);
  for(const id of new Set(ids)){const p=await targetRow(db,"people",org,id);if(p)result.people.push(p);}
  if(!data.assignedPersonId&&typeof data.worker==="string"&&data.worker.trim()&&data.worker.trim().length<=150){
   const name=data.worker.trim(),matches=await runTarget(db,"people",workerNameQuery(org,name),3);
   // Three matching rows cannot be resolved safely by a display name.
   if(matches.length===3)throw Error("TARGET_AMBIGUOUS");
   for(const p of matches)if(!result.people.some(x=>x.id===p.id))result.people.push(p);
  }
 }
 return result;
}
