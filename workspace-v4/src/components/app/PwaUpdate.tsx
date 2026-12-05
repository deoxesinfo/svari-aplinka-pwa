import {useEffect,useRef} from "react";
import {validBuildId,mayAutoReload,updateHeld} from "@/lib/pwa-update-contract.mjs";
const current=import.meta.env.VITE_SA_BUILD_ID;
// Conservative guard: after user interaction, do not force reload this document.
// Covers unsaved forms, mutation requests and unconfirmed writes beyond the photo screen.
export function PwaUpdate(){
 const dirty=useRef(false),last=useRef(0),running=useRef(false);
 useEffect(()=>{
  if(!validBuildId(current))return;
  let alive=true,controller:AbortController|null=null;
  const mark=()=>{dirty.current=true;};
  const click=(event:Event)=>{if(event.target instanceof Element&&event.target.closest("button,input,textarea,select,[contenteditable=true],[role=button]"))mark();};
  const check=async()=>{
   if(!alive||document.visibilityState!=="visible"||running.current||Date.now()-last.current<15000)return;
   last.current=Date.now();running.current=true;const c=new AbortController();controller=c;const timer=setTimeout(()=>c.abort(),8000);
   try{
    const r=await fetch("/workspace/version.json",{signal:c.signal,cache:"no-store",credentials:"same-origin",redirect:"error",referrerPolicy:"no-referrer"});
    if(!r.ok)return;const v=await r.json();if(!alive||!validBuildId(v?.buildId)||v.buildId===current)return;
    const dialog=Boolean(document.querySelector('[role="dialog"],[aria-modal="true"]'));
    if(mayAutoReload({current,remote:v.buildId,visible:document.visibilityState==="visible",held:updateHeld(),dirty:dirty.current,dialog,busy:Boolean(document.querySelector('[aria-busy="true"]'))})){location.reload();return;}
    // A dirty or busy document is left intact. A new clean launch loads the current bundle.
   }catch{/* Offline or missing marker: do not reload. */}
   finally{clearTimeout(timer);running.current=false;if(controller===c)controller=null;}
  };
  document.addEventListener("input",mark,true);document.addEventListener("change",mark,true);document.addEventListener("click",click,true);
  window.addEventListener("focus",check);window.addEventListener("pageshow",check);document.addEventListener("visibilitychange",check);const interval=setInterval(()=>void check(),60000);void check();
  return()=>{alive=false;clearInterval(interval);controller?.abort();document.removeEventListener("input",mark,true);document.removeEventListener("change",mark,true);document.removeEventListener("click",click,true);window.removeEventListener("focus",check);window.removeEventListener("pageshow",check);document.removeEventListener("visibilitychange",check);};
 },[]);
 return null;
}
