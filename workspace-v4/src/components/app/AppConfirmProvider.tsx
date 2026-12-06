import {createContext,useCallback,useContext,useEffect,useRef,useState,type ReactNode} from "react";
import {useRouterState} from "@tanstack/react-router";
import {Confirm} from "./ui-bits";
type Options={title:string;text?:string;confirmLabel?:string;confirmVariant?:"default"|"destructive"};
type Pending={options:Options;resolve:(v:boolean)=>void;signal:AbortSignal;abort:()=>void};
const Context=createContext<((o:Options,signal:AbortSignal)=>Promise<boolean>)|null>(null);
export function AppConfirmProvider({children}:{children:ReactNode}){
 const path=useRouterState({select:r=>r.location.pathname});
 const pending=useRef<Pending|null>(null),[options,setOptions]=useState<Options|null>(null);
 const settle=useCallback((ok:boolean)=>{const p=pending.current;if(!p)return;pending.current=null;p.signal.removeEventListener("abort",p.abort);setOptions(null);p.resolve(ok&&!p.signal.aborted);},[]);
 useEffect(()=>()=>{settle(false);},[path,settle]);
 const request=useCallback((o:Options,signal:AbortSignal)=>new Promise<boolean>(resolve=>{
  if(signal.aborted||pending.current){resolve(false);return;}
  const abort=()=>settle(false);pending.current={options:o,resolve,signal,abort};signal.addEventListener("abort",abort,{once:true});setOptions(o);
 }),[settle]);
 return <Context.Provider value={request}>{children}{options&&<Confirm open onOpenChange={v=>{if(!v)settle(false);}} title={options.title} text={options.text} confirmLabel={options.confirmLabel??"Patvirtinti"} confirmVariant={options.confirmVariant??"default"} onConfirm={()=>settle(true)}/>}</Context.Provider>;
}
export function useAppConfirm(){
 const request=useContext(Context),active=useRef<AbortController|null>(null);
 useEffect(()=>()=>active.current?.abort(),[]);
 return useCallback((o:Options)=>{if(!request||active.current)return Promise.resolve(false);const c=new AbortController();active.current=c;return request(o,c.signal).finally(()=>{if(active.current===c)active.current=null;});},[request]);
}
