import {useCallback,useEffect,useRef,useState} from "react";
import {Bell,Check,Megaphone,Package,Info,X} from "lucide-react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import {holdUpdate} from "@/lib/pwa-update-contract.mjs";
import {Dialog} from "@/components/ui/dialog";
import {Button} from "@/components/ui/button";
import {useOptionalCoreData} from "@/lib/core-data";
import {ScheduleWarnings,WarningOpenIcon} from "./ScheduleWarnings";
import {Link} from "@tanstack/react-router";
type Notice={version:string;date:string;title:string;details:string[]};
function parseNotices(value:any):Notice[]{
 if(value?.ok!==true)throw Error("NOTICE_UNCONFIRMED");
 const list=value.notices;
 if(!Array.isArray(list)||list.length>100)throw Error("NOTICE_UNCONFIRMED");
 for(const n of list){if(!n||typeof n.version!=="string"||!/^V\d+\.\d+\.\d+$/.test(n.version)||typeof n.date!=="string"||typeof n.title!=="string"||!Array.isArray(n.details)||n.details.some((d:unknown)=>typeof d!=="string"))throw Error("NOTICE_UNCONFIRMED");
 }
 if(new Set(list.map(n=>n.version)).size!==list.length)throw Error("NOTICE_UNCONFIRMED");return list;
}
// One controller per shell, shared by mobile and desktop. No localStorage, no account IDs in requests.
export function useReleaseNotice(){
 const [notices,setNotices]=useState<Notice[]>([]),[ready,setReady]=useState(false),[error,setError]=useState(""),[busy,setBusy]=useState(false);
 const mounted=useRef(false),inflight=useRef<AbortController|null>(null),writing=useRef(false);
 const request=useCallback(async(version?:string,all=false)=>{
  if(!mounted.current||writing.current)return;
  if(inflight.current){if(!version)return;inflight.current.abort();inflight.current=null;}
  const c=new AbortController();inflight.current=c;
  const timeout=setTimeout(()=>c.abort(),10000);
  const release=version?holdUpdate():()=>{};
  if(version){writing.current=true;setBusy(true);}
  try{
   const r=await fetch("/api/workspace/release-notice",{method:version?"POST":"GET",...(version?(all?{headers:{"x-sa-release":version,"x-sa-release-mode":"all","content-type":"application/json"},body:JSON.stringify({version,all:true})}:{headers:{"x-sa-release":version,"content-type":"application/json"},body:JSON.stringify({version})}):{}),credentials:"same-origin",cache:"no-store",redirect:"error",referrerPolicy:version?"strict-origin":"no-referrer",signal:c.signal});
   let value;try{value=await r.json();}catch{throw Error(r.status+" · NOTICE_RESPONSE_INVALID");}
   if(!r.ok){const code=typeof value?.code==="string"&&/^[A-Z_]{1,70}$/.test(value.code)?value.code:"NOTICE_UNCONFIRMED";throw Error(r.status+" · "+code);}
   const next=parseNotices(value);
   if(version&&next.some(n=>n.version===version))throw Error("NOTICE_WRITE_UNCONFIRMED");
   if(mounted.current&&inflight.current===c&&!c.signal.aborted){setNotices(next);setReady(true);setError("");}
  }catch(e){if(mounted.current&&inflight.current===c){const message=e instanceof Error?e.message:"";setError(/^\d{3} · [A-Z_]{1,70}$/.test(message)?message:message==="NOTICE_WRITE_UNCONFIRMED"?message:"NOTICE_NETWORK_UNCONFIRMED");}}
  finally{clearTimeout(timeout);release();if(inflight.current===c)inflight.current=null;if(version){writing.current=false;if(mounted.current)setBusy(false);}}
 },[]);
 const refresh=useCallback(()=>{if(!writing.current&&document.visibilityState==="visible")void request();},[request]);
 useEffect(()=>{
  mounted.current=true;refresh();const timer=setInterval(refresh,60000);
  window.addEventListener("focus",refresh);document.addEventListener("visibilitychange",refresh);
  return()=>{mounted.current=false;inflight.current?.abort();clearInterval(timer);window.removeEventListener("focus",refresh);document.removeEventListener("visibilitychange",refresh);};
 },[refresh]);
 const acknowledge=useCallback((version:string)=>{if(notices[0]?.version===version&&!writing.current)void request(version);},[notices,request]);
 const acknowledgeAll=useCallback(()=>{const last=notices.at(-1);if(last&&!writing.current)void request(last.version,true);},[notices,request]);
 return {notices,ready,error,busy,refresh,acknowledge,acknowledgeAll};
}
export function ReleaseBell({state,unreadMessages=null,unreadCounts=null}:{state:ReturnType<typeof useReleaseNotice>;unreadMessages?:number|null;unreadCounts?:{total:number;incoming:number;sent:number}|null}){
 const [open,setOpen]=useState(false);const trigger=useRef<HTMLButtonElement>(null);
 const {notices,ready,error,busy,refresh,acknowledge,acknowledgeAll}=state;
 const warnings=useOptionalCoreData()?.scheduleWarnings??[];
 const total=notices.length+(unreadMessages??0)+warnings.length;
 return <><button ref={trigger} type="button" aria-expanded={open} aria-haspopup="dialog" className="relative grid size-10 shrink-0 place-items-center rounded-lg hover:bg-muted" aria-label={total?"Pranešimai ("+total+" nauji)":"Pranešimai"} onClick={()=>{setOpen(true);refresh();}}><Bell className="size-5"/>{total>0&&<span className="absolute right-0 top-0 rounded-full bg-primary px-1.5 text-[10px] font-bold text-primary-foreground">{total>99?"99+":total}</span>}</button>
 <Dialog open={open} onOpenChange={v=>{if(!busy)setOpen(v);}}>
  <DialogPrimitive.Portal>
   <DialogPrimitive.Overlay className="fixed inset-0 z-[60] bg-transparent data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=open]:fade-in-0 data-[state=closed]:fade-out-0"/>
   <DialogPrimitive.Content onCloseAutoFocus={e=>{e.preventDefault();trigger.current?.focus();}} className="fixed inset-x-0 bottom-0 z-[61] flex max-h-[85dvh] flex-col overflow-hidden rounded-t-2xl border bg-card shadow-xl duration-200 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=open]:slide-in-from-bottom data-[state=closed]:slide-out-to-bottom lg:inset-y-0 lg:left-auto lg:right-0 lg:max-h-none lg:w-[400px] lg:max-w-[95vw] lg:rounded-none lg:data-[state=open]:slide-in-from-right lg:data-[state=closed]:slide-out-to-right">
    <div className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-muted-foreground/30 lg:hidden" aria-hidden="true"/>
    <header className="flex items-start gap-3 border-b p-4">
     <Megaphone className="mt-1 size-6 shrink-0 text-primary" aria-hidden="true"/>
     <div className="min-w-0 flex-1"><DialogPrimitive.Title className="text-xl font-bold">Atnaujinimai</DialogPrimitive.Title><DialogPrimitive.Description className="mt-1 text-xs text-muted-foreground">Jūsų paskyros atnaujinimai ir sistemos pakeitimai.</DialogPrimitive.Description></div>
     <DialogPrimitive.Close asChild><button type="button" className="grid size-9 shrink-0 place-items-center rounded-lg hover:bg-muted" disabled={busy} aria-label="Uždaryti atnaujinimus"><X className="size-5"/></button></DialogPrimitive.Close>
    </header>
    {notices.length>1&&<div className="flex shrink-0 items-center justify-between gap-2 border-b px-4 py-2"><span className="text-xs text-muted-foreground">Neperskaityta: {notices.length}</span><Button type="button" size="sm" className="min-h-9 shrink-0 gap-1.5 px-3" disabled={busy} onClick={acknowledgeAll}><Check className="size-4"/>{busy?"Išsaugoma…":"Perskaičiau viską"}</Button></div>}
    <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
     {([{tab:"gauti",label:"Gauti pranešimai",count:unreadCounts?.incoming??0},{tab:"issiusti",label:"Atsakymai į išsiųstus",count:unreadCounts?.sent??0}] as const).filter(n=>n.count>0).map(n=><Link key={n.tab} to="/pranesimai" search={{tab:n.tab}} onClick={()=>{setOpen(false);window.dispatchEvent(new CustomEvent("sa-message-open-tab",{detail:n.tab}));}} className="flex items-center justify-between gap-2 rounded-xl border bg-background p-3 text-sm font-semibold text-primary"><span>{n.label}</span><span>{n.count} neperskaityta</span></Link>)}
     <ScheduleWarnings warnings={warnings} renderAction={w=><Link className="grid size-9 shrink-0 place-items-center rounded-lg border border-amber-300" to="/kalendorius" search={{addressId:w.addressId,warning:"1"}} aria-label="Peržiūrėti grafiką" onClick={()=>setOpen(false)}><WarningOpenIcon/></Link>}/>
     {error&&<p role="status" className="rounded-lg border p-3 text-sm text-muted-foreground">Pranešimų būsenos patvirtinti nepavyko. Bandykite dar kartą.<span className="mt-1 block text-xs">{error}</span></p>}
     {notices.length?<><p className="text-xs text-muted-foreground">Nepatvirtinti atnaujinimai ({notices.length}). Patvirtinkite nuo seniausio.</p>{notices.map((notice,index)=><section key={notice.version} className="space-y-3 rounded-xl border bg-background p-4 shadow-sm">
      <div className="flex items-start justify-between gap-2"><div><span className="inline-block rounded-full bg-primary/10 px-2 py-1 text-xs font-medium text-primary">{index===0?"Nepatvirtinta":"Laukia patvirtinimo"}</span><h3 className="mt-2 text-base font-bold">{notice.version} atnaujinimas</h3></div><Package className="size-8 shrink-0 rounded-lg bg-primary/10 p-1.5 text-primary" aria-hidden="true"/></div>
      <ul className="list-disc space-y-1 pl-4 text-sm">{notice.details.map((d,i)=><li key={i}>{d}</li>)}</ul>
      <p className="text-xs text-muted-foreground">{notice.date}</p>
      <Button className="w-full" disabled={busy||index!==0} onClick={()=>acknowledge(notice.version)}><Check className="size-4"/>{busy?"Išsaugoma…":"Perskaičiau"}</Button>
     </section>)}<div className="flex gap-2 rounded-lg bg-primary/10 p-3 text-xs"><Info className="size-4 shrink-0 text-primary"/><span>Atnaujinimus galite patvirtinti po vieną arba visus kartu. Patvirtintos versijos šiai paskyrai daugiau nerodomos.</span></div></>:ready&&!error?<div className="grid min-h-48 place-content-center justify-items-center gap-3 py-8 text-center" role="status"><span className="grid size-14 place-items-center rounded-full bg-primary/10 text-primary"><Check className="size-8"/></span><strong>Naujų atnaujinimų nėra</strong><p className="text-sm text-muted-foreground">Visi šios paskyros atnaujinimai jau peržiūrėti.</p></div>:!error?<p role="status" className="py-4 text-sm">Tikrinama…</p>:<Button variant="outline" onClick={refresh}>Bandyti dar kartą</Button>}
    </div>
   </DialogPrimitive.Content>
  </DialogPrimitive.Portal>
 </Dialog></>;
}
