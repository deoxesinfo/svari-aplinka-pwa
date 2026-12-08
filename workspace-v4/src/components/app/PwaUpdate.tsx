import {useEffect,useRef,useSyncExternalStore} from "react";
import {validBuildId,mayAutoReload,updateHeld,parseVersionMarker,reloadDecision} from "@/lib/pwa-update-contract.mjs";
import {SA_RELEASE_VERSION} from "@/lib/release-version";
import {toast} from "sonner";
const current=import.meta.env.VITE_SA_BUILD_ID;
export type PwaVersionState={phase:"idle"|"checking"|"current"|"available"|"error"|"wait"|"confirm";remote:string|null;remoteVersion:string|null;checkedAt:number|null};
let state:PwaVersionState={phase:"idle",remote:null,remoteVersion:null,checkedAt:null};
const listeners=new Set<()=>void>();const subscribe=(cb:()=>void)=>{listeners.add(cb);return()=>{listeners.delete(cb);}};const snapshot=()=>state;
const publish=(patch:Partial<PwaVersionState>)=>{state={...state,...patch};for(const cb of listeners)cb();};
let checkNow:()=>void=()=>{},reloadNow:(confirmed?:boolean)=>void=()=>{};
export function useVersionState(){return useSyncExternalStore(subscribe,snapshot,snapshot);}
export const PWA_BUILD_ID=current;
export const checkPwaNow=()=>checkNow();
export const reloadPwaNow=(confirmed=false)=>reloadNow(confirmed);
export const deferPwaUpdate=()=>publish({phase:"available"});
export function PwaUpdate(){
 const dirty=useRef(false),last=useRef(0),running=useRef(false);
 useEffect(()=>{
  if(!validBuildId(current)){publish({phase:"error"});return;}
  let alive=true,controller:AbortController|null=null;
  const mark=()=>{dirty.current=true;};
  const click=(event:Event)=>{if(event.target instanceof Element&&!event.target.closest("[data-sa-update-control],a[href]")&&event.target.closest("button,input,textarea,select,[contenteditable=true],[role=button]"))mark();};
  const safety=()=>({current,remote:state.remote,visible:document.visibilityState==="visible",held:updateHeld(),dirty:dirty.current,dialog:Boolean(document.querySelector('[role="dialog"],[role="alertdialog"],[aria-modal="true"],[data-sa-editing="true"]')),busy:Boolean(document.querySelector('[aria-busy="true"]'))});
  const reload=(confirmed=false)=>{const decision=reloadDecision({...safety(),confirmed});if(decision==="reload"){location.reload();return;}if(decision==="wait"||decision==="confirm")publish({phase:decision});};
  // Keep the existing clean/idle automatic guard. Explicit reload still checks holds,
  // active dialogs and busy state, and requires a separate dirty-form confirmation.
  const check=async(force=false)=>{
   if(!alive||document.visibilityState!=="visible"||running.current||!force&&Date.now()-last.current<15000)return;
   last.current=Date.now();running.current=true;const c=new AbortController();controller=c;const timer=setTimeout(()=>c.abort(),8000);
   if(force)publish({phase:"checking"});
   try{
    const r=await fetch("/workspace/version.json",{signal:c.signal,cache:"no-store",credentials:"same-origin",redirect:"error",referrerPolicy:"no-referrer"});
    if(!r.ok)throw Error("VERSION_UNAVAILABLE");const v=parseVersionMarker(await r.json());if(!v)throw Error("VERSION_INVALID");if(!alive)return;
    const previous=state.remote;publish({remote:v.buildId,remoteVersion:v.version??(v.buildId===current?SA_RELEASE_VERSION:null),checkedAt:Date.now(),phase:v.buildId===current?"current":previous===v.buildId&&state.phase==="confirm"?"confirm":"available"});
    if(mayAutoReload(safety()))location.reload();
    else if(v.buildId!==current&&previous!==v.buildId)toast.info("Pasiekiamas programėlės atnaujinimas",{description:"Atidarykite Nustatymus → Programėlės atnaujinimai, kai baigsite darbą.",duration:8000});
   }catch{if(alive)publish({phase:"error"});}
   finally{clearTimeout(timer);running.current=false;if(controller===c)controller=null;}
  };
  checkNow=()=>void check(true);reloadNow=reload;
  const wake=()=>void check();
  document.addEventListener("input",mark,true);document.addEventListener("change",mark,true);document.addEventListener("click",click,true);
  window.addEventListener("focus",wake);window.addEventListener("pageshow",wake);document.addEventListener("visibilitychange",wake);const interval=setInterval(wake,60000);void check();
  return()=>{alive=false;clearInterval(interval);controller?.abort();checkNow=()=>{};reloadNow=()=>{};document.removeEventListener("input",mark,true);document.removeEventListener("change",mark,true);document.removeEventListener("click",click,true);window.removeEventListener("focus",wake);window.removeEventListener("pageshow",wake);document.removeEventListener("visibilitychange",wake);};
 },[]);
 return null;
}
