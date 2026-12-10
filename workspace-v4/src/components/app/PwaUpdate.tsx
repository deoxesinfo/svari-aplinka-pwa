import {useEffect,useRef,useSyncExternalStore} from "react";
import {validBuildId,mayAutoReload,updateHeld,parseVersionMarker,reloadDecision,createUpdateDraftTracker} from "@/lib/pwa-update-contract.mjs";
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
  const drafts=createUpdateDraftTracker();let lastInteraction=Date.now(),reloadStarted=false;
  const control=(event:Event)=>{const el=event.target;return el instanceof HTMLElement&&el.matches("input,textarea,select,[contenteditable=true]")&&!el.closest('[role="dialog"],[role="alertdialog"],[aria-modal="true"],[data-sa-update-control]')&&!el.closest('[data-sa-editing]')&&el.closest('form')?el:null;};
  const focus=(event:Event)=>{const el=control(event);if(el)drafts.begin(el);};
  const mark=(event:Event)=>{const el=control(event);if(el)drafts.change(el);lastInteraction=Date.now();};
  const click=()=>{lastInteraction=Date.now();};
  const reset=(event:Event)=>{if(event.target instanceof HTMLElement)drafts.clear(event.target);};
  const saved=(event:Event)=>{if(event.target instanceof HTMLElement)drafts.clear(event.target);};
  const safety=()=>{dirty.current=drafts.dirty();return {current,remote:state.remote,visible:document.visibilityState==="visible",held:updateHeld(),dirty:dirty.current,dialog:Boolean(document.querySelector('[role="dialog"],[role="alertdialog"],[aria-modal="true"],[data-sa-editing="true"]')),busy:Boolean(document.querySelector('[aria-busy="true"]'))||Boolean(document.activeElement?.matches('input,textarea,select,[contenteditable=true]'))};};
  const performReload=()=>{if(!reloadStarted){reloadStarted=true;location.reload();}};
  const auto=()=>{if(!reloadStarted&&state.phase!=="error"&&state.checkedAt!==null&&Date.now()-state.checkedAt<120000&&Date.now()-lastInteraction>=1500&&mayAutoReload(safety()))performReload();};
  const reload=(confirmed=false)=>{const decision=reloadDecision({...safety(),confirmed});if(decision==="reload"){performReload();return;}if(decision==="wait"||decision==="confirm")publish({phase:decision});};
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
    auto();
    if(!reloadStarted&&v.buildId!==current&&previous!==v.buildId)toast.info("Pasiekiamas programėlės atnaujinimas",{description:"Programėlė automatiškai atsinaujins, kai bus saugu. Neišsaugoti duomenys nebus pertraukti.",duration:8000});
   }catch{if(alive)publish({phase:"error"});}
   finally{clearTimeout(timer);running.current=false;if(controller===c)controller=null;}
  };
  checkNow=()=>void check(true);reloadNow=reload;
  const wake=()=>void check();
  document.addEventListener("focusin",focus,true);document.addEventListener("input",mark,true);document.addEventListener("change",mark,true);document.addEventListener("click",click,true);document.addEventListener("reset",reset,true);document.addEventListener("sa-update-draft-saved",saved,true);
  window.addEventListener("focus",wake);window.addEventListener("pageshow",wake);document.addEventListener("visibilitychange",wake);const interval=setInterval(wake,60000),idle=setInterval(()=>{if(state.remote!==current&&state.remote)auto();},2000);void check();
  return()=>{alive=false;clearInterval(interval);clearInterval(idle);controller?.abort();checkNow=()=>{};reloadNow=()=>{};document.removeEventListener("focusin",focus,true);document.removeEventListener("reset",reset,true);document.removeEventListener("sa-update-draft-saved",saved,true);document.removeEventListener("input",mark,true);document.removeEventListener("change",mark,true);document.removeEventListener("click",click,true);window.removeEventListener("focus",wake);window.removeEventListener("pageshow",wake);document.removeEventListener("visibilitychange",wake);};
 },[]);
 return null;
}
