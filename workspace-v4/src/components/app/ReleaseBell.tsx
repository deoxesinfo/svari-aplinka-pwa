import {useCallback,useEffect,useRef,useState} from "react";
import {Bell,Check} from "lucide-react";
import {holdUpdate} from "@/lib/pwa-update-contract.mjs";
import {Dialog,DialogContent,DialogHeader,DialogTitle,DialogDescription} from "@/components/ui/dialog";
import {Button} from "@/components/ui/button";
type Notice={version:string;date:string;title:string;details:string[]};
function parseNotice(value:any):Notice|null{
 if(value?.ok!==true)throw Error("NOTICE_UNCONFIRMED");
 if(value.notice===null)return null;
 const n=value.notice;
 if(!n||typeof n.version!=="string"||!/^V\d+\.\d+\.\d+$/.test(n.version)||typeof n.date!=="string"||typeof n.title!=="string"||!Array.isArray(n.details)||n.details.some((d:unknown)=>typeof d!=="string"))throw Error("NOTICE_UNCONFIRMED");
 return n;
}
// One controller per shell, shared by mobile and desktop. No localStorage, no account IDs in requests.
export function useReleaseNotice(){
 const [notice,setNotice]=useState<Notice|null>(null),[ready,setReady]=useState(false),[error,setError]=useState(false),[busy,setBusy]=useState(false);
 const mounted=useRef(false),inflight=useRef<AbortController|null>(null),writing=useRef(false);
 const request=useCallback(async(version?:string)=>{
  if(!mounted.current||writing.current)return;
  if(inflight.current){if(!version)return;inflight.current.abort();inflight.current=null;}
  const c=new AbortController();inflight.current=c;
  const timeout=setTimeout(()=>c.abort(),10000);
  const release=version?holdUpdate():()=>{};
  if(version){writing.current=true;setBusy(true);}
  try{
   const r=await fetch("/api/workspace/release-notice",{method:version?"POST":"GET",...(version?{headers:{"x-sa-release":version}}:{}),credentials:"same-origin",cache:"no-store",redirect:"error",referrerPolicy:"no-referrer",signal:c.signal});
   if(!r.ok)throw Error("NOTICE_UNCONFIRMED");
   const next=parseNotice(await r.json());
   if(mounted.current&&inflight.current===c&&!c.signal.aborted){setNotice(next);setReady(true);setError(false);}
  }catch{if(mounted.current&&inflight.current===c){setError(true);}}
  finally{clearTimeout(timeout);release();if(inflight.current===c)inflight.current=null;if(version){writing.current=false;if(mounted.current)setBusy(false);}}
 },[]);
 const refresh=useCallback(()=>{if(!writing.current&&document.visibilityState==="visible")void request();},[request]);
 useEffect(()=>{
  mounted.current=true;refresh();const timer=setInterval(refresh,60000);
  window.addEventListener("focus",refresh);document.addEventListener("visibilitychange",refresh);
  return()=>{mounted.current=false;inflight.current?.abort();clearInterval(timer);window.removeEventListener("focus",refresh);document.removeEventListener("visibilitychange",refresh);};
 },[refresh]);
 const acknowledge=useCallback(()=>{if(notice&&!writing.current)void request(notice.version);},[notice,request]);
 return {notice,ready,error,busy,refresh,acknowledge};
}
export function ReleaseBell({state}:{state:ReturnType<typeof useReleaseNotice>}){
 const [open,setOpen]=useState(false);
 const {notice,ready,error,busy,refresh,acknowledge}=state;
 return <><button type="button" className="relative grid size-10 shrink-0 place-items-center rounded-lg hover:bg-muted" aria-label={notice?"Pranešimai (1 naujas)":"Pranešimai"} onClick={()=>{setOpen(true);refresh();}}><Bell className="size-5"/>{notice&&<span className="absolute right-0 top-0 rounded-full bg-primary px-1.5 text-[10px] font-bold text-primary-foreground">1</span>}</button>
 <Dialog open={open} onOpenChange={v=>{if(!busy)setOpen(v);}}>
  <DialogContent className="max-w-[calc(100vw-2rem)] sm:max-w-sm">
   <DialogHeader><DialogTitle>Pranešimai</DialogTitle><DialogDescription>Programėlės atnaujinimai</DialogDescription></DialogHeader>
   {error&&<p role="status" className="text-sm text-muted-foreground">Pranešimų būsenos patvirtinti nepavyko. Bandyti dar kartą galima atidarius varpelį.</p>}
   {notice?<section className="space-y-3 rounded-lg border p-3">
    <div><h3 className="font-semibold">{notice.title}</h3><p className="text-xs text-muted-foreground">{notice.version} · {notice.date}</p></div>
    <ul className="list-disc space-y-1 pl-4 text-sm">{notice.details.map((d,i)=><li key={i}>{d}</li>)}</ul>
    <p className="text-xs text-muted-foreground">Programėlė atsinaujina automatiškai.</p>
    <Button className="w-full" disabled={busy} onClick={acknowledge}><Check className="size-4"/>{busy?"Išsaugoma…":"Peržiūrėjau"}</Button>
   </section>:ready&&!error?<div className="py-6 text-center text-sm text-muted-foreground">Naujų pranešimų nėra.</div>:!error?<p role="status" className="py-4 text-sm">Tikrinama…</p>:null}
  </DialogContent>
 </Dialog></>;
}
