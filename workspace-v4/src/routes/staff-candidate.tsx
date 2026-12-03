import {useEffect,useRef,useState} from "react";
import {Link,useRouterState} from "@tanstack/react-router";
import {useWorkspace} from "@/lib/workspace";
import {staffReadPlan,staffReadQuery} from "@/lib/staff-scope.mjs";
import {collectPages} from "@/lib/core-client-contract.mjs";
import {Button} from "@/components/ui/button";
import {WorkerCompletion} from "@/components/app/WorkerCompletion";
import {JobPhotoGallery} from "@/components/app/JobPhotoGallery";
import {usePendingPhotos} from "@/lib/photo-pending";
import {pendingPhotos} from "@/lib/pwa-update-contract.mjs";
import {PageHeader,EmptyState} from "@/components/app/ui-bits";
import {fmtDateTime} from "@/lib/dates";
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
 useEffect(()=>{
  let alive=true;const c=new AbortController();setState(null);setError("");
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
   }catch{if(alive&&!c.signal.aborted)setError("Nepavyko įkelti duomenų. Atnaujinkite.");}
  })();
  return()=>{alive=false;c.abort();};
 },[plan.kind,plan.module,plan.id,retry]);
 const title=names[plan.module]||"Peržiūra";
 return <><PageHeader title={title}/><p className="mb-4 text-sm text-muted-foreground">Rodomi jums priskirti darbai ir veiksmai pagal suteiktas teises.</p><Button variant="outline" className="mb-4" disabled={pending>0} onClick={()=>setRetry(x=>x+1)}>Atnaujinti</Button>
 {error?<p role="alert">{error}</p>:!state?<LoadingIndicator/>:state.notFound?<EmptyState title="Įrašas nepasiekiamas" text="Įrašas nerastas arba neturite prieigos."/>:plan.kind==="overview"?<div className="grid grid-cols-2 gap-3">{[["Visi",state.summary.all],["Atlikti",state.summary.done],["Laukia",state.summary.pending],["Vėluojantys",state.summary.overdue]].map(([label,count])=><section key={String(label)} className="card-surface p-4"><p className="text-sm text-muted-foreground">{label}</p><p className="text-2xl font-bold">{count}</p></section>)}</div>:!state.items.length?<EmptyState title="Įrašų nėra" text="Nėra jums priskirtų arba leidžiamų įrašų."/>:<div className="space-y-3">{[...state.items].sort((a,b)=>String(a.date||"").localeCompare(String(b.date||""))).map(item=><section key={item.id} className="card-surface space-y-2 p-4">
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
  lock.current=true;setBusy(true);const c=new AbortController();controller.current=c;const timer=setTimeout(()=>c.abort(),20000);
  try{
   const r=await fetch("/api/workspace/jobs",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({action,id:item.id,expectedUpdatedAt:item.updatedAt,...(action==="comment"?{text:value}:{inspection:value})}),signal:c.signal,credentials:"same-origin",cache:"no-store",redirect:"error",referrerPolicy:"no-referrer"});
   if(r.status===401){location.replace("/");return;}
   if(!r.ok)throw Error("REVIEW_UNCONFIRMED");
   const v=await r.json();if(v?.ok!==true||v.item?.id!==item.id||typeof v.item.updatedAt!=="string"||v.item.updatedAt===item.updatedAt||action==="inspection"&&v.item.inspection!==value||action==="comment"&&!v.item.comments?.some((n:any)=>n.text===value&&n.at===v.item.updatedAt&&n.authorRole==="manager"))throw Error("REVIEW_UNCONFIRMED");
   setDraft("");toast.success(action==="comment"?"Pastaba išsaugota":"Patikrinimas išsaugotas");refresh();
  }catch{setUncertain(true);toast.error("Rezultatas nepatvirtintas. Prieš kartodami atnaujinkite darbą.");}
  finally{clearTimeout(timer);lock.current=false;if(!c.signal.aborted)setBusy(false);}
 }
 return <div className="space-y-3 border-t pt-3">
  <h3 className="font-semibold">Pastabos apie darbą</h3>
  {canComment&&<><textarea aria-label="Darbo komentaras" className="w-full rounded-lg border bg-background p-3" rows={3} maxLength={4000} value={draft} onChange={e=>setDraft(e.target.value)}/><Button size="sm" variant="outline" disabled={busy||pending>0||uncertain||!draft.trim()} onClick={()=>save("comment",draft.trim())}>Išsaugoti pastabą</Button></>}
  {[...(item.comments??[])].reverse().map((c:any)=><div key={c.id} className="rounded-lg bg-muted p-3 text-sm"><p className="font-semibold">{c.authorName||"Autorius nenurodytas"}</p><p className="text-xs text-muted-foreground">{({admin:"Administratorius",manager:"Vadybininkas",worker:"Darbuotojas"} as Record<string,string>)[c.authorRole]||""} · {fmtDateTime(c.at)}</p><p className="mt-1 whitespace-pre-wrap">{c.text}</p></div>)}
  {session.permissions.inspections!=="none"&&<><h3 className="font-semibold">Patikrinimas</h3><div className="flex flex-wrap gap-2"><Button size="sm" variant={item.inspection==="patikrinta"?"default":"outline"} disabled={busy||pending>0||uncertain||!canInspect||item.inspection==="patikrinta"} onClick={()=>save("inspection","patikrinta")}>Patikrinta</Button><Button size="sm" variant={item.inspection==="taisyti"?"destructive":"outline"} disabled={busy||pending>0||uncertain||!canInspect||item.inspection==="taisyti"} onClick={()=>save("inspection","taisyti")}>Reikia taisyti</Button></div></>}
  {uncertain&&<Button size="sm" variant="outline" onClick={refresh}>Atnaujinti darbą</Button>}
 </div>;
}
