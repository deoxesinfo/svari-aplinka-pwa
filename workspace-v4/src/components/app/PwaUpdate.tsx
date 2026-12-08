import {useEffect,useRef,useSyncExternalStore} from "react";
import {validBuildId,mayAutoReload,updateHeld,parseVersionMarker,reloadDecision} from "@/lib/pwa-update-contract.mjs";
import {SA_RELEASE_VERSION} from "@/lib/release-version";
import {Button} from "@/components/ui/button";
import {RefreshCw} from "lucide-react";
const current=import.meta.env.VITE_SA_BUILD_ID;
type State={phase:"idle"|"checking"|"current"|"available"|"error"|"wait"|"confirm";remote:string|null;remoteVersion:string|null;checkedAt:number|null};
let state:State={phase:"idle",remote:null,remoteVersion:null,checkedAt:null};
const listeners=new Set<()=>void>();const subscribe=(cb:()=>void)=>{listeners.add(cb);return()=>{listeners.delete(cb);}};const snapshot=()=>state;
const publish=(patch:Partial<State>)=>{state={...state,...patch};for(const cb of listeners)cb();};
let checkNow:()=>void=()=>{},reloadNow:(confirmed?:boolean)=>void=()=>{};
function useVersionState(){return useSyncExternalStore(subscribe,snapshot,snapshot);}
function statusText(s:State){return s.phase==="checking"?"Tikrinama…":s.phase==="current"?"Naudojate naujausią versiją":s.phase==="error"?"Nepavyko patikrinti. Patikrinkite interneto ryšį.":s.phase==="wait"?"Pirma užbaikite išsaugojimą ir uždarykite redagavimo langus.":s.phase==="confirm"?"Neišsaugoti pakeitimai gali būti prarasti. Atnaujinkite tik baigę darbą.":s.phase==="available"?"Yra naujas programėlės leidimas.":"Versija dar nepatikrinta.";}
function ReloadActions({s}:{s:State}){return <div data-sa-update-control="true" className="flex flex-wrap gap-2">{s.phase==="confirm"?<><Button type="button" onClick={()=>reloadNow(true)}>Atnaujinti programėlę</Button><Button type="button" variant="outline" onClick={()=>publish({phase:"available"})}>Vėliau</Button></>:<Button type="button" variant="outline" disabled={s.phase==="checking"} onClick={()=>reloadNow()}>Atnaujinti dabar</Button>}</div>;}
export function PwaUpdateCard(){const s=useVersionState();return <section className="card-surface space-y-3 p-5" data-sa-update-control="true"><h2 className="flex items-center gap-2 font-semibold"><RefreshCw className="size-5 text-primary"/> Programėlės atnaujinimai</h2><dl className="grid gap-2 text-sm"><div className="flex justify-between gap-2"><dt>Įdiegta versija</dt><dd className="font-semibold">{SA_RELEASE_VERSION}</dd></div><div className="flex justify-between gap-2"><dt>Naujausia patikrinta versija</dt><dd className="font-semibold">{s.remoteVersion??"Nepatikrinta"}</dd></div><div className="flex justify-between gap-2"><dt>Automatiniai atnaujinimai</dt><dd>Įjungti</dd></div></dl><Button type="button" variant="outline" disabled={s.phase==="checking"} onClick={()=>checkNow()}><RefreshCw className={s.phase==="checking"?"size-4 animate-spin":"size-4"}/> Tikrinti atnaujinimus</Button><p role="status" className="text-sm text-muted-foreground">{statusText(s)}</p>{s.checkedAt&&<p className="text-xs text-muted-foreground">Tikrinta {new Date(s.checkedAt).toLocaleTimeString("lt-LT")}</p>}{s.remote&&s.remote!==current&&<ReloadActions s={s}/>}</section>;}
export function PwaUpdate(){
 const dirty=useRef(false),last=useRef(0),running=useRef(false);const s=useVersionState();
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
   }catch{if(alive)publish({phase:"error"});}
   finally{clearTimeout(timer);running.current=false;if(controller===c)controller=null;}
  };
  checkNow=()=>void check(true);reloadNow=reload;
  const wake=()=>void check();
  document.addEventListener("input",mark,true);document.addEventListener("change",mark,true);document.addEventListener("click",click,true);
  window.addEventListener("focus",wake);window.addEventListener("pageshow",wake);document.addEventListener("visibilitychange",wake);const interval=setInterval(wake,60000);void check();
  return()=>{alive=false;clearInterval(interval);controller?.abort();checkNow=()=>{};reloadNow=()=>{};document.removeEventListener("input",mark,true);document.removeEventListener("change",mark,true);document.removeEventListener("click",click,true);window.removeEventListener("focus",wake);window.removeEventListener("pageshow",wake);document.removeEventListener("visibilitychange",wake);};
 },[]);
 if(!s.remote||s.remote===current)return null;
 return <aside className="mb-3 rounded-xl border bg-card p-3 space-y-2" role="status" data-sa-update-control="true"><p className="text-sm font-semibold">Pasiekiamas programėlės atnaujinimas{s.remoteVersion?" · "+s.remoteVersion:""}</p><p className="text-xs text-muted-foreground">{statusText(s)}</p><ReloadActions s={s}/></aside>;
}
