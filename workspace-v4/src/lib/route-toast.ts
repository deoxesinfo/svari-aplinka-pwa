import {useEffect,useRef} from "react";
import {useRouter,useRouterState} from "@tanstack/react-router";
import {toast as sonner} from "sonner";
import {toastKey,toastStillCurrent} from "./ux-contract.mjs";
// Bind messages to the initiating component and route. An async operation that
// finishes after navigation cannot show its old notification on a new page.
export function useRouteToast(){
 const router=useRouter(),path=useRouterState({select:r=>r.location.pathname}),mounted=useRef(false);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false}},[]);
 const show=(kind:"success"|"error"|"info",message:string,undo?:()=>void)=>{
  if(!toastStillCurrent(mounted.current,path,router.state.location.pathname))return;
  sonner[kind](message,{id:toastKey(kind,message),duration:3000,...(undo?{duration:10000,action:{label:"Atšaukti",onClick:()=>{if(toastStillCurrent(mounted.current,path,router.state.location.pathname))undo();}}}:{})});
 };
 return {success:(m:string,undo?:()=>void)=>show("success",m,undo),error:(m:string)=>show("error",m),info:(m:string)=>show("info",m)};
}
