// Owned by the existing application session provider; never persisted.
export function createSessionRouteMemory(now=()=>Date.now()){
 const entries=new Map(),pending=new Map(),metrics=[],listeners=new Set(),ttl=30000,max=6;
 let revision=0;
 const valid=k=>typeof k==="string"&&k.length>0&&k.length<=160;
 const record=(key,kind,ms)=>{metrics.push({module:key.startsWith("core:")?"core"+(key.slice(5).split("/").filter(Boolean)[0]?"/"+key.slice(5).split("/").filter(Boolean)[0]:"/"):key.split(":")[0],kind,ms:Math.max(0,Math.round(ms))});if(metrics.length>60)metrics.shift();};
 const get=key=>{if(!valid(key))return null;const item=entries.get(key);if(!item)return null;const age=now()-item.at;if(age<0||age>=ttl){entries.delete(key);return null;}return item;};
 const put=(key,value)=>{if(!valid(key)||value==null)return;const at=now();entries.delete(key);for(const [k,v] of entries)if(at-v.at>=ttl||at<v.at)entries.delete(k);while(entries.size>=max)entries.delete(entries.keys().next().value);entries.set(key,{value,at,measuredAt:new Date(at).toISOString()});};
 const invalidate=match=>{for(const key of entries.keys())if(match(key))entries.delete(key);for(const [key,p] of pending)if(match(key)){pending.delete(key);p.controller.abort();}revision++;for(const f of listeners)f();};
 const load=(key,reader,{freshMs=5000,force=false}={})=>{
  if(!valid(key))return Promise.reject(Error("ROUTE_KEY_INVALID"));
  const active=pending.get(key);if(active){record(key,"deduplicated",0);return active.promise;}
  const cached=get(key);if(!force&&cached&&now()-cached.at<freshMs){record(key,"memory",0);return Promise.resolve(cached.value);}
  if(pending.size>=6)return Promise.reject(Error("ROUTE_READ_LIMIT"));
  const controller=new AbortController(),started=now(),entry={controller,promise:null};
  const task=Promise.resolve().then(()=>{if(controller.signal.aborted)throw Error("ROUTE_READ_INVALIDATED");return reader(controller.signal);}).then(value=>{
   if(controller.signal.aborted||pending.get(key)!==entry)throw Error("ROUTE_READ_INVALIDATED");
   if(value==null)throw Error("ROUTE_RESPONSE_INVALID");put(key,value);record(key,"network",now()-started);return value;
  }).catch(error=>{if(pending.get(key)===entry){entries.delete(key);record(key,"error",now()-started);}throw error;}).finally(()=>{if(pending.get(key)===entry)pending.delete(key);});
  entry.promise=task;pending.set(key,entry);return task;
 };
 return Object.freeze({get,put,load,subscribe(fn){listeners.add(fn);return()=>listeners.delete(fn);},revision:()=>revision,measurements:()=>metrics.map(x=>({...x})),recordTiming(key,kind,ms){if(valid(key)&&["data-ready","frame","core-read"].includes(kind)&&Number.isFinite(ms))record(key,kind,ms);},
  drop(key){invalidate(k=>k===key);},dropPrefix(prefix){if(typeof prefix==="string"&&prefix)invalidate(k=>k.startsWith(prefix));},dropPrefixes(prefixes){const validPrefixes=prefixes.filter(p=>typeof p==="string"&&p.length>0);if(validPrefixes.length)invalidate(k=>validPrefixes.some(p=>k.startsWith(p)));},clear(){invalidate(()=>true);}
 });
}

const reportSource=v=>!!v&&["jobs","people","addresses","schedules"].every(k=>Array.isArray(v[k]))&&(v.manualWork===undefined||Array.isArray(v.manualWork));
export function validTabelisRead(v,month,version=""){
 return v?.ok===true&&v.month===month&&reportSource(v.source)&&typeof v.today==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(v.today)&&(!v.closed||typeof v.closed.id==="string"&&reportSource(v.closed.source))&&(!version||v.closed?.id===version);
}
