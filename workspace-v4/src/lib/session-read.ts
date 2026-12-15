import {useEffect,useRef,useState,useSyncExternalStore} from "react";
import {useSessionRouteMemory} from "./core-data";
// Only validated GET projections are retained in the active provider. No persistent data.
// A route unmount detaches its consumer, not the shared bounded read. Invalidation aborts the producer.
export function useSessionRead<T>(key:string,reader:(signal:AbortSignal)=>Promise<T>,refresh=0,enabled=true){
 const memory=useSessionRouteMemory(),version=useSyncExternalStore(memory.subscribe,memory.revision,memory.revision);
 const readerRef=useRef(reader);readerRef.current=reader;
 const [result,setResult]=useState<{key:string;version:number;refresh:number;value:T|null;pending:boolean;error:string}|null>(null);
 const cached=enabled?memory.get(key):null;
 const exact=result?.key===key&&result.version===version;
 const value=enabled?(exact?result.value:(cached?.value as T??null)):null;
 const pending=enabled&&(!exact||result.refresh!==refresh||result.pending);
 const error=enabled&&exact?result.error:"";
 const prev=useRef({key,refresh});
 useEffect(()=>{
  if(!enabled)return;
  let alive=true;const force=prev.current.key===key&&prev.current.refresh!==refresh;prev.current={key,refresh};
  const stored=memory.get(key),started=performance.now();
  setResult({key,version,refresh,value:(stored?.value as T)??null,pending:true,error:""});
  void memory.load(key,signal=>readerRef.current(signal),{force}).then(v=>{
   if(alive)setResult({key,version,refresh,value:v as T,pending:false,error:""});
  }).catch(e=>{if(alive)setResult({key,version,refresh,value:null,pending:false,error:e instanceof Error?e.message:"Duomenys nepatvirtinti."});});
  // Measure time until the first verified data is available to the route, not browser paint.
  if(stored)memory.recordPaint(key,performance.now()-started);
  return()=>{alive=false;};
 },[memory,key,version,refresh,enabled]);
 return {value,pending,error};
}
