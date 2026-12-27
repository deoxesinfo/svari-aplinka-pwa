// A session-owned, bounded FIFO. The caller's server revision/authorization checks remain authoritative.
// A queue is not an offline database. Never replay a command, or persist sensitive payloads.
export function createBackgroundQueue({limit=32,onChange=()=>{}}={}){
 let closed=false,running=false,items=[],keys=new Set(),active=null;
 const notify=()=>{try{onChange(keys.size);}catch{}};
 const rejectWaiting=(code)=>{const rest=items;items=[];for(const item of rest){keys.delete(item.key);item.reject(Error(code));}notify();};
 const pump=async()=>{
  if(running||closed)return;running=true;
  try{while(!closed&&items.length){
   const item=items.shift();active=item;
   try{item.resolve(await item.run());}catch(e){item.reject(e);}
   finally{keys.delete(item.key);active=null;notify();}
  }}finally{running=false;notify();}
 };
 return {
  get size(){return keys.size;},has(key){return keys.has(key);},
  enqueue(key,run,onAccepted){
   if(closed||typeof key!=="string"||!key||typeof run!=="function")return Promise.reject(Error("CORE_SESSION_CHANGED"));
   if(keys.has(key))return Promise.reject(Error("CORE_ACTION_PENDING"));
   if(keys.size>=limit)return Promise.reject(Error("CORE_QUEUE_FULL"));
   const result=new Promise((resolve,reject)=>{keys.add(key);items.push({key,run,resolve,reject});});
   notify();try{onAccepted?.();}catch{};void pump();return result;
  },
  halt(){rejectWaiting("CORE_REVIEW_REQUIRED");},
  close(){closed=true;rejectWaiting("CORE_SESSION_CHANGED");if(active){active.reject(Error("CORE_SESSION_CHANGED"));keys.delete(active.key);notify();}},
 };
}
export function coreActionKey(kind,command){
 if(typeof command?.id==="string"&&command.id)return kind+":"+command.id;
 // Two clicks on the same create draft are not two independent requests.
 return kind+":"+command.action+":"+JSON.stringify(command.data??command.rows??command);
}
export function isDefiniteCoreRejection(status,code){
 return [400,404,409,422].includes(status)&&code!=="CORE_RESPONSE_INVALID";
}
export function canShowCalendarJobs(snapshot,parts){
 return Array.isArray(snapshot?.jobs)||Array.isArray(parts?.jobs);
}

// UI-only disappearance of a card whose explicitly confirmed move/delete is queued.
// Never alter the canonical data snapshot, status counters or accounting until verified.
export function hideWhilePending(kind,command){
 if(typeof command?.id!=="string"||!command.id)return false;
 const actions={jobs:["archive","restore","restoreDeleted","purge","cancelOverdue"],addresses:["archive","restore","restoreDeleted","purge"],people:["archive","rehire","trash","restoreTrash","purge"],recruitmentLinks:["delete","restore","purge","deletePermanent"]};
 return Object.hasOwn(actions,kind)&&actions[kind].includes(command.action);
}
