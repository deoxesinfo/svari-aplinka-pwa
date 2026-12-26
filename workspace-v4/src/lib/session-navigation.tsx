import {createContext,useCallback,useContext,useLayoutEffect,useReducer,useRef,useState,type ReactNode,type SetStateAction} from "react";
import {useRouter} from "@tanstack/react-router";
import {ArrowLeft,ArrowRight} from "lucide-react";
import {Button} from "@/components/ui/button";
import {pendingPhotos,updateHeld} from "@/lib/pwa-update-contract.mjs";
import {createNavigationTrail} from "./session-navigation.mjs";
type Entry=ReturnType<ReturnType<typeof createNavigationTrail>["current"]>;
const NavigationContext=createContext<{entry:Entry;back:boolean;forward:boolean;go:(direction:-1|1)=>void}|null>(null);
export function SessionNavigationProvider({children}:{children:ReactNode}){
 const router=useRouter(),history=router.history;
 const [trail]=useState(()=>createNavigationTrail(history.location));
 const [entry,setEntry]=useState(trail.current),restoring=useRef(false);
 useLayoutEffect(()=>{
  const previous=window.history.scrollRestoration;
  window.history.scrollRestoration="manual";
  let active=trail.current();
  const record=()=>{if(!restoring.current)active.scroll=window.scrollY;};
  window.addEventListener("scroll",record,{passive:true});
  const unsubscribe=history.subscribe(({location,action})=>{
   const next=trail.visit(location,typeof action==="string"?action:action?.type);
   if(next!==active){restoring.current=true;active=next;setEntry(next);}
  });
  return()=>{unsubscribe();window.removeEventListener("scroll",record);window.history.scrollRestoration=previous;};
 },[history,trail]);
 useLayoutEffect(()=>{
  // Wait for the new route DOM, then restore its own scroll offset (not the last route's).
  const target=entry.scroll;
  restoring.current=true;
  let frame=requestAnimationFrame(()=>{window.scrollTo(0,target);frame=requestAnimationFrame(()=>{window.scrollTo(0,target);restoring.current=false;});});
  return()=>{cancelAnimationFrame(frame);restoring.current=false;};
 },[entry]);
 const go=(direction:-1|1)=>{
  if(pendingPhotos()||updateHeld())return;
  if(direction===-1&&trail.canBack())history.back();
  if(direction===1&&trail.canForward())history.forward();
 };
 return <NavigationContext.Provider value={{entry,back:trail.canBack(),forward:trail.canForward(),go}}>{children}</NavigationContext.Provider>;
}
// Only explicitly selected non-sensitive view controls are remembered. No forms,
// photos, records, credentials, or network results enter this navigation map.
export function useSessionViewState<T>(key:string,initial:T):[T,(value:SetStateAction<T>)=>void]{
 const context=useContext(NavigationContext),[fallback,setFallback]=useState(initial),[,render]=useReducer(n=>n+1,0);
 const values=context?.entry.values;
 if(values&&!values.has(key))values.set(key,initial);
 const value=values?values.get(key) as T:fallback;
 const set=useCallback((next:SetStateAction<T>)=>{
  if(!values){setFallback(next);return;}
  const old=values.get(key) as T,updated=typeof next==="function"?(next as (old:T)=>T)(old):next;
  if(!Object.is(old,updated)){values.set(key,updated);render();}
 },[values,key]);
 return [value,set];
}
export function SessionHistoryButtons(){
 const nav=useContext(NavigationContext);
 if(!nav)return null;
 return <div data-testid="sa-session-navigation" className="flex shrink-0 items-center gap-1.5 print:hidden" aria-label="Puslapių navigacija">
  <Button type="button" aria-label="Atgal" title="Atgal" disabled={!nav.back} variant={nav.back?"default":"outline"} className="size-[42px] shrink-0 rounded-lg p-0 disabled:bg-muted disabled:text-muted-foreground" onClick={()=>nav.go(-1)}><ArrowLeft className="size-5"/></Button>
  <Button type="button" aria-label="Pirmyn" title="Pirmyn" disabled={!nav.forward} variant={nav.forward?"default":"outline"} className="size-[42px] shrink-0 rounded-lg p-0 disabled:bg-muted disabled:text-muted-foreground" onClick={()=>nav.go(1)}><ArrowRight className="size-5"/></Button>
 </div>;
}
