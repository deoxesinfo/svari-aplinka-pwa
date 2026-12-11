// Owned by the existing application session provider; never persisted.
export function createSessionRouteMemory(now=()=>Date.now()){
 const entries=new Map(),ttl=30000,max=6;
 const valid=k=>typeof k==="string"&&k.length>0&&k.length<=160;
 return Object.freeze({
  get(key){if(!valid(key))return null;const item=entries.get(key);if(!item)return null;const age=now()-item.at;if(age<0||age>=ttl){entries.delete(key);return null;}return item;},
  put(key,value){if(!valid(key)||value==null)return;const at=now();entries.delete(key);for(const [k,v] of entries)if(at-v.at>=ttl||at<v.at)entries.delete(k);while(entries.size>=max)entries.delete(entries.keys().next().value);entries.set(key,{value,at,measuredAt:new Date(at).toISOString()});},
  drop(key){entries.delete(key);},
  dropPrefix(prefix){if(typeof prefix!=="string"||!prefix)return;for(const k of entries.keys())if(k.startsWith(prefix))entries.delete(k);},
  clear(){entries.clear();}
 });
}
const reportSource=v=>!!v&&["jobs","people","addresses","schedules"].every(k=>Array.isArray(v[k]));
export function validTabelisRead(v,month,version=""){
 return v?.ok===true&&v.month===month&&reportSource(v.source)&&typeof v.today==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(v.today)&&(!v.closed||typeof v.closed.id==="string"&&reportSource(v.closed.source))&&(!version||v.closed?.id===version);
}
