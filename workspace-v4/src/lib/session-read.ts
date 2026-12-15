import {useEffect,useRef,useState,useSyncExternalStore} from "react";
import {useSessionRouteMemory} from "./core-data";
// Only validated GET projections are retained in the active provider. No persistent data.
// A route unmount detaches its consumer, not the shared bounded read. Invalidation aborts the producer.
export function useSessionRead<T>(key:string,reader:(signal:AbortSignal)=>Promise<T>,refresh=0,enabled=true){
 const memory=useSessionRouteMemory(),version=useSyncExternalStore(memory.subscribe,memory.revision,memory.revision);
 const readerRef=useRef(reader);readerRef.current=reader;
 const [result,setResult]=useState<{key:string;version:number;refresh:number;value:T|null;pending:boolean;error:string}|null>(null);
 const cached=enabled?memory.get(key):null;
 const exact=result!==null&&result.key===key&&result.version===version;
 const value=enabled?(exact?result.value:((cached?.value as T)??null)):null;
 const pending=enabled&&(!exact||result.refresh!==refresh||result.pending);
 const error=enabled&&exact?result.error:"";
 const prev=useRef({key,refresh}),last=useRef(0),[wakeRevision,setWakeRevision]=useState(0);
 useEffect(()=>{if(!enabled)return;const wake=()=>{if(document.visibilityState==="visible"&&Date.now()-last.current>=15000){last.current=Date.now();setWakeRevision(n=>n+1);}};window.addEventListener("focus",wake);document.addEventListener("visibilitychange",wake);return()=>{window.removeEventListener("focus",wake);document.removeEventListener("visibilitychange",wake);};},[enabled,key]);
 useEffect(()=>{
  if(!enabled)return;
  let alive=true;last.current=Date.now();const force=prev.current.key===key&&prev.current.refresh!==refresh;prev.current={key,refresh};
  const stored=memory.get(key),started=performance.now(),read=readerRef.current;
  setResult({key,version,refresh,value:(stored?.value as T)??null,pending:true,error:""});
  void memory.load(key,read,{force}).then(v=>{
   if(alive){memory.recordTiming(key,"data-ready",performance.now()-started);setResult({key,version,refresh,value:v as T,pending:false,error:""});}
  }).catch(e=>{if(alive)setResult({key,version,refresh,value:null,pending:false,error:e instanceof Error?e.message:"Duomenys nepatvirtinti."});});
  // Measure availability separately from a subsequent browser frame; never claim full render time.
  if(stored)memory.recordTiming(key,"data-ready",performance.now()-started);
  return()=>{alive=false;};
 },[memory,key,version,refresh,enabled,wakeRevision]);
 useEffect(()=>{if(!enabled||value===null)return;const start=performance.now();let next=0;const frame=requestAnimationFrame(()=>{next=requestAnimationFrame(()=>memory.recordTiming(key,"frame",performance.now()-start));});return()=>{cancelAnimationFrame(frame);if(next)cancelAnimationFrame(next);};},[memory,key,enabled,value]);
 return {value,pending,error};
}
