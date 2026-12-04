import {useEffect,useRef,useState} from "react";
import {Link,useRouterState} from "@tanstack/react-router";
import {useWorkspace} from "@/lib/workspace";
import {staffReadPlan,staffReadQuery} from "@/lib/staff-scope.mjs";
import {collectPages} from "@/lib/core-client-contract.mjs";
import {Button} from "@/components/ui/button";
import {WorkerCompletion} from "@/components/app/WorkerCompletion";
import {JobPhotoGallery} from "@/components/app/JobPhotoGallery";
import {usePendingPhotos} from "@/lib/photo-pending";
import {pendingPhotos,updateHeld,holdUpdate} from "@/lib/pwa-update-contract.mjs";
import {PageHeader,EmptyState} from "@/components/app/ui-bits";
import {fmtDateTime,fmtLong,fmtMonth,addDays,startOfWeek,parseISO} from "@/lib/dates";
import {shiftCalendarMonth} from "@/lib/employee-calendar";
import {ChevronLeft,ChevronRight,Search} from "lucide-react";
import {useRouteToast} from "@/lib/route-toast";
import {LoadingIndicator} from "@/components/app/LoadingIndicator";
const names:Record<string,string>={overview:"Apžvalga",jobs:"Darbai",calendar:"Kalendorius",addresses:"Adresai",people:"Darbuotojai"};
async function fetchScoped(query:string,signal:AbortSignal){
 const controller=new AbortController(),abort=()=>controller.abort();
 if(signal.aborted)controller.abort();else signal.addEventListener("abort",abort,{once:true});
 const timer=setTimeout(abort,20000);
 try{
  const r=await fetch("/api/workspace/scoped?"+query,{signal:controller.signal,credentials:"same-origin",cache:"no-store",redirect:"error",referrerPolicy:"no-referrer"});
  if(r.status===401){location.replace("/");throw Error("LOGIN_REQUIRED");}
  if(r.status===404)return {ok:false,notFound:true};
  if(!r.ok)throw Error("STAFF_SCOPE_UNAVAILABLE");
  const v=await r.json();if(v?.ok!==true)throw Error("STAFF_SCOPE_UNCONFIRMED");return v;
 }finally{clearTimeout(timer);signal.removeEventListener("abort",abort);}
}
export function StaffRoute(){
 const {session}=useWorkspace();
 const path=useRouterState({select:r=>r.location.pathname});
 const plan=staffReadPlan(session,path);
 if(!plan)return <><PageHeader title="Prieiga"/><EmptyState title="Ši funkcija dar neprieinama" text="Rodomos tik patvirtintos, jums leidžiamos funkcijos."/><Link to="/paskyra" className="text-primary underline">Mano paskyra</Link></>;
 return <StaffReader key={session.user.id+":"+session.organization.id+":"+path} plan={plan}/>;
}
function StaffReader({plan}:{plan:any}){
 const {session}=useWorkspace();
 const [state,setState]=useState<any>(null),[error,setError]=useState(""),[retry,setRetry]=useState(0);const pending=usePendingPhotos();
 const [search,setSearch]=useState(""),[status,setStatus]=useState("all");
 const [day,setDay]=useState(()=>new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Vilnius"}).format(new Date())),[mode,setMode]=useState<"diena"|"savaite"|"menuo">("savaite");
 const loading=useRef(false),lastLoad=useRef(0);
 useEffect(()=>{
  const wake=()=>{if(document.visibilityState!=="visible"||loading.current||pendingPhotos()||updateHeld()||document.querySelector('[role="dialog"],[aria-modal="true"],[data-sa-editing="true"]')||document.activeElement?.matches("input,textarea,select,[contenteditable=true]")||Date.now()-lastLoad.current<15000)return;setRetry(n=>n+1);};
  const timer=window.setInterval(wake,30000);window.addEventListener("focus",wake);document.addEventListener("visibilitychange",wake);
  return()=>{clearInterval(timer);window.removeEventListener("focus",wake);document.removeEventListener("visibilitychange",wake);};
 },[]);
 useEffect(()=>{
  let alive=true;const c=new AbortController();loading.current=true;setError("");
  void(async()=>{
   try{
    let result;
    if(plan.kind==="overview"){
     result=await fetchScoped(staffReadQuery(plan),c.signal);
     const s=result.summary;
     if(!s||!["all","done","pending","overdue"].every(k=>Number.isSafeInteger(s[k])&&s[k]>=0)||s.done+s.pending!==s.all||s.overdue>s.pending)throw Error("STAFF_SUMMARY_INVALID");
    }else if(plan.id){
     result=await fetchScoped(staffReadQuery(plan),c.signal);
     if(!result.notFound&&(result.collection!==plan.kind||!Array.isArray(result.items)||result.items.length!==1||result.items[0].id!==plan.id||result.next!==null))throw Error("STAFF_DETAIL_INVALID");
    }else{
     const items=await collectPages(plan.kind,(_kind,after)=>fetchScoped(staffReadQuery(plan,after),c.signal));result={items};
    }
    if(alive&&!c.signal.aborted)setState(result);
   }catch{if(alive&&!c.signal.aborted)setError("Nepavyko įkelti naujausių duomenų.");}
   finally{if(alive){loading.current=false;lastLoad.current=Date.now();}}
  })();
  return()=>{alive=false;c.abort();loading.current=false;};
 },[plan.kind,plan.module,plan.id,retry]);
 const title=names[plan.module]||"Peržiūra";
 const today=new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Vilnius"}).format(new Date());
 const calendar=plan.module==="calendar";
 const allItems:any[]=Array.isArray(state?.items)?state.items:[];
 const forDay=(d:string)=>allItems.filter(j=>j.date===d||d===today&&j.status==="laukia"&&j.date<today);
 const first=mode==="diena"?day:mode==="savaite"?startOfWeek(day):startOfWeek(day.slice(0,7)+"-01");
 const cells=Array.from({length:mode==="diena"?1:mode==="savaite"?7:42},(_,i)=>addDays(first,i));
 const shift=(n:number)=>setDay(d=>mode==="menuo"?shiftCalendarMonth(d,n):addDays(d,n*(mode==="savaite"?7:1)));
 const items=(calendar?forDay(day):allItems).filter(j=>(status==="all"||j.status===status)&&(!search||[j.name,j.street,j.city,j.instructions,j.type,j.date].some(v=>String(v??"").toLocaleLowerCase("lt").includes(search.toLocaleLowerCase("lt")))));
 return <><PageHeader title={title}/><p className="mb-4 text-sm text-muted-foreground">Rodomi jums priskirti darbai ir veiksmai pagal suteiktas teises.</p>{error&&<div role="alert" className="mb-3 rounded-lg border p-3 text-sm text-destructive">{error} <Button variant="outline" size="sm" disabled={pending>0} onClick={()=>setRetry(x=>x+1)}>Bandyti dar kartą</Button></div>}
 {state&&calendar&&<div className="card-surface mb-4 p-4"><div className="mb-4 flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-2"><Button variant="outline" size="icon" aria-label="Ankstesnis laikotarpis" onClick={()=>shift(-1)}><ChevronLeft/></Button><Button variant="outline" size="icon" aria-label="Kitas laikotarpis" onClick={()=>shift(1)}><ChevronRight/></Button><strong>{mode==="menuo"?fmtMonth(day):fmtLong(day)}</strong></div><div className="flex flex-wrap gap-1 rounded-lg bg-muted p-1">{(["diena","savaite","menuo"] as const).map(m=><button key={m} aria-pressed={mode===m} type="button" onClick={()=>setMode(m)} className={"rounded-md px-3 py-2 text-sm "+(mode===m?"bg-card shadow":"text-muted-foreground")}>{m==="diena"?"Diena":m==="savaite"?"Savaitė":"Mėnuo"}</button>)}<button type="button" className="px-3 text-sm text-primary" onClick={()=>setDay(today)}>Šiandien</button></div></div><div className={"grid gap-1 "+(mode==="diena"?"grid-cols-1":"grid-cols-7")}>{mode!=="diena"&&["Pr","An","Tr","Kt","Pn","Št","Sk"].map(d=><span key={d} className="text-center text-xs text-muted-foreground">{d}</span>)}{cells.map(d=><button key={d} type="button" onClick={()=>setDay(d)} aria-label={d+": "+forDay(d).length+" darbai"} className={"min-h-16 rounded-lg border p-2 text-left "+(d===day?"border-primary bg-primary/10":"bg-card")}><span className="text-xs font-bold">{mode==="diena"?fmtLong(d):parseISO(d).getDate()}</span>{forDay(d).length>0&&<span className="mt-1 block text-xs text-primary">{forDay(d).length} darb.</span>}</button>)}</div><h2 className="mt-4 font-semibold">{fmtLong(day)} · {forDay(day).length} darbai</h2></div>}
 {state&&plan.kind!=="overview"&&!plan.id&&<div className="mb-4 flex flex-wrap items-center gap-2"><label className="flex min-w-0 flex-1 items-center gap-2 rounded-lg border bg-card px-3"><Search className="size-4"/><input className="min-w-0 flex-1 bg-transparent py-2 text-sm" aria-label="Ieškoti" placeholder="Ieškoti" value={search} onChange={e=>setSearch(e.target.value)}/></label>{plan.kind==="jobs"&&<select className="rounded-lg border bg-card p-2 text-sm" aria-label="Darbo būsena" value={status} onChange={e=>setStatus(e.target.value)}><option value="all">Visi darbai</option><option value="laukia">Laukia</option><option value="atlikta">Atlikti</option></select>}</div>}
 {!state?error?null:<LoadingIndicator/>:state.notFound?<EmptyState title="Įrašas nepasiekiamas" text="Įrašas nerastas arba neturite prieigos."/>:plan.kind==="overview"?<div className="grid grid-cols-2 gap-3">{[["Visi",state.summary.all],["Atlikti",state.summary.done],["Laukia",state.summary.pending],["Vėluojantys",state.summary.overdue]].map(([label,count])=><section key={String(label)} className="card-surface p-4"><p className="text-sm text-muted-foreground">{label}</p><p className="text-2xl font-bold">{count}</p></section>)}</div>:!items.length?<EmptyState title={calendar?"Šiai dienai darbų nėra":"Įrašų nėra"} text="Nėra jums priskirtų arba leidžiamų įrašų."/>:<div className="space-y-3">{[...items].sort((a,b)=>String(a.date||"").localeCompare(String(b.date||""))).map(item=><section key={item.id} className="card-surface space-y-2 p-4">
 <h2 className="font-semibold">{plan.kind==="jobs"?({laiptine:"Laiptinių valymas",teritorija:"Teritorijų valymas",patikrinimas:"Patikrinimas"} as Record<string,string>)[item.type]||"Darbas":plan.kind==="addresses"?item.street+", "+item.city:item.name}</h2>
 {item.date&&<p className="text-sm">{item.date}{item.startTime?" · "+item.startTime:""}</p>}
 <p className="text-sm text-muted-foreground">{({laukia:"Laukia",atlikta:"Atlikta",aktyvus:"Aktyvus",atostogos:"Atostogos",naujas:"Naujas"} as Record<string,string>)[item.status]||item.status}</p>
 {item.instructions&&<p className="whitespace-pre-wrap text-sm">{item.instructions}</p>}
 {plan.kind==="jobs"&&!plan.id&&["view","edit"].includes(session.permissions.jobs)&&<Link className="text-primary text-sm underline mr-3" to="/darbai/$jobId" params={{jobId:item.id}}>Darbo informacija</Link>}
 {plan.kind==="jobs"&&plan.id&&plan.module==="jobs"&&session.role==="manager"&&<ManagerReview key={item.id+":"+item.updatedAt} item={item} refresh={()=>{if(!pendingPhotos())setRetry(x=>x+1);}}/>}
 {plan.kind==="jobs"&&plan.id&&item.addressId&&<JobPhotoGallery jobId={item.id} addressId={item.addressId}/>}
 {plan.kind==="jobs"&&plan.id&&plan.module==="jobs"&&session.role==="worker"&&session.permissions.jobs==="edit"&&session.permissions.photos==="edit"&&<WorkerCompletion key={item.id+":"+item.updatedAt} item={item} refresh={()=>{if(!pendingPhotos())setRetry(x=>x+1);}}/>}
 {plan.kind==="jobs"&&sessionAllowsAddress(plan,item)&&<Link className="text-primary text-sm underline" to="/adresai/$addressId" params={{addressId:item.addressId}} onClick={e=>{if(pendingPhotos())e.preventDefault();}}>Objekto informacija</Link>}
 </section>)}</div>}</>;
 function sessionAllowsAddress(_plan:any,item:any){return Boolean(item.addressId)&&["view","edit"].includes(session.permissions.addresses); }
}

function ManagerReview({item,refresh}:{item:any;refresh:()=>void}){
 const {session}=useWorkspace(),toast=useRouteToast(),[draft,setDraft]=useState(""),[busy,setBusy]=useState(false),[uncertain,setUncertain]=useState(false),lock=useRef(false),controller=useRef<AbortController|null>(null);
 useEffect(()=>()=>controller.current?.abort(),[]);
 const pending=usePendingPhotos();const canComment=session.role==="manager"&&session.permissions.jobs==="edit",canInspect=canComment&&session.permissions.inspections==="edit"&&item.status==="atlikta";
 async function save(action:"comment"|"inspection",value:string){
  if(lock.current||pendingPhotos()||uncertain||!canComment||action==="inspection"&&!canInspect)return;
  lock.current=true;setBusy(true);const release=holdUpdate();const c=new AbortController();controller.current=c;const timer=setTimeout(()=>c.abort(),20000);
  try{
   const r=await fetch("/api/workspace/jobs",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({action,id:item.id,expectedUpdatedAt:item.updatedAt,...(action==="comment"?{text:value}:{inspection:value})}),signal:c.signal,credentials:"same-origin",cache:"no-store",redirect:"error",referrerPolicy:"no-referrer"});
   if(r.status===401){location.replace("/");return;}
   if(!r.ok)throw Error("REVIEW_UNCONFIRMED");
   const v=await r.json();if(v?.ok!==true||v.item?.id!==item.id||typeof v.item.updatedAt!=="string"||v.item.updatedAt===item.updatedAt||action==="inspection"&&v.item.inspection!==value||action==="comment"&&!v.item.comments?.some((n:any)=>n.text===value&&n.at===v.item.updatedAt&&n.authorRole==="manager"))throw Error("REVIEW_UNCONFIRMED");
   setDraft("");toast.success(action==="comment"?"Pastaba išsaugota":"Patikrinimas išsaugotas");refresh();
  }catch{setUncertain(true);toast.error("Rezultatas nepatvirtintas. Prieš kartodami atnaujinkite darbą.");}
  finally{clearTimeout(timer);release();lock.current=false;if(!c.signal.aborted)setBusy(false);}
 }
 return <div className="space-y-3 border-t pt-3" data-sa-editing={busy||!!draft||uncertain}>
  <h3 className="font-semibold">Pastabos apie darbą</h3>
  {canComment&&<><textarea aria-label="Darbo komentaras" className="w-full rounded-lg border bg-background p-3" rows={3} maxLength={4000} value={draft} onChange={e=>setDraft(e.target.value)}/><Button size="sm" variant="outline" disabled={busy||pending>0||uncertain||!draft.trim()} onClick={()=>save("comment",draft.trim())}>Išsaugoti pastabą</Button></>}
  {[...(item.comments??[])].reverse().map((c:any)=><div key={c.id} className="rounded-lg bg-muted p-3 text-sm"><p className="font-semibold">{c.authorName||"Autorius nenurodytas"}</p><p className="text-xs text-muted-foreground">{({admin:"Administratorius",manager:"Vadybininkas",worker:"Darbuotojas"} as Record<string,string>)[c.authorRole]||""} · {fmtDateTime(c.at)}</p><p className="mt-1 whitespace-pre-wrap">{c.text}</p></div>)}
  {session.permissions.inspections!=="none"&&<><h3 className="font-semibold">Patikrinimas</h3><div className="flex flex-wrap gap-2"><Button size="sm" variant={item.inspection==="patikrinta"?"default":"outline"} disabled={busy||pending>0||uncertain||!canInspect||item.inspection==="patikrinta"} onClick={()=>save("inspection","patikrinta")}>Patikrinta</Button><Button size="sm" variant={item.inspection==="taisyti"?"destructive":"outline"} disabled={busy||pending>0||uncertain||!canInspect||item.inspection==="taisyti"} onClick={()=>save("inspection","taisyti")}>Reikia taisyti</Button></div></>}
  {uncertain&&<Button size="sm" variant="outline" onClick={refresh}>Atnaujinti darbą</Button>}
 </div>;
}
