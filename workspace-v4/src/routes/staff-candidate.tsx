import {useEffect,useRef,useState} from "react";
import {Link,useRouterState} from "@tanstack/react-router";
import {useWorkspace} from "@/lib/workspace";
import {staffReadPlan,staffReadQuery} from "@/lib/staff-scope.mjs";
import {collectPages} from "@/lib/core-client-contract.mjs";
import {Button} from "@/components/ui/button";
import {WorkerCompletion} from "@/components/app/WorkerCompletion";
import {JobPhotoGallery} from "@/components/app/JobPhotoGallery";
import {PhotoJobSelection} from "@/components/app/PhotoJobSelection";
import {usePendingPhotos} from "@/lib/photo-pending";
import {pendingPhotos,updateHeld,holdUpdate} from "@/lib/pwa-update-contract.mjs";
import {PageHeader,EmptyState,ServiceTypePill,AccessCode,Pill} from "@/components/app/ui-bits";
import {DashboardStats,DashboardProgress,DashboardJobList} from "@/components/app/Dashboard";
import {AddressIdentity,AddressService,PersonnelIdentity,CalendarModeSwitch,JobIdentity,JobWorker,JobStatusPill,JobDateLine} from "@/components/app/SharedRecordPresentation";
import {Eye,Phone} from "lucide-react";
import {Dialog,DialogContent,DialogDescription,DialogHeader,DialogTitle,DialogFooter} from "@/components/ui/dialog";
import {fmtDateTime,fmtLong,fmtMonth,fmtShort,diffDays,addDays,startOfWeek,parseISO} from "@/lib/dates";
import {calendarRange,shiftCalendarMonth} from "@/lib/employee-calendar";
import {calendarCounts} from "@/lib/calendar-presentation.mjs";
import {CalendarDateGrid,SummaryStat,TypeTotals} from "@/components/app/SharedCalendarPresentation";
import {ChevronLeft,ChevronRight,Search} from "lucide-react";
import {useRouteToast} from "@/lib/route-toast";
import {LoadingIndicator} from "@/components/app/LoadingIndicator";
const names:Record<string,string>={overview:"Apžvalga",jobs:"Darbai",calendar:"Kalendorius",addresses:"Adresai",people:"Darbuotojai",photos:"Nuotraukos",inspections:"Patikrinimai"};
async function fetchScoped(query:string,signal:AbortSignal){
 const controller=new AbortController(),abort=()=>controller.abort();
 if(signal.aborted)controller.abort();else signal.addEventListener("abort",abort,{once:true});
 const timer=setTimeout(abort,20000);
 try{
  const r=await fetch("/api/workspace/scoped?"+query,{signal:controller.signal,credentials:"same-origin",cache:"no-store",redirect:"error",referrerPolicy:"no-referrer"});
  if(r.status===401){location.replace("/");throw Error("LOGIN_REQUIRED");}
  if(r.status===404)return {ok:false,notFound:true};
  if(r.status===403)throw Error("STAFF_SCOPE_DENIED");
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
  if(plan.module==="photos")return; // Gallery refreshes its own bounded photo pages; no extra polling of job picker.
  const wake=()=>{if(document.visibilityState!=="visible"||loading.current||pendingPhotos()||updateHeld()||document.querySelector('[role="dialog"],[aria-modal="true"],[data-sa-editing="true"]')||document.activeElement?.matches("input,textarea,select,[contenteditable=true]")||Date.now()-lastLoad.current<15000)return;setRetry(n=>n+1);};
  const timer=window.setInterval(wake,30000);window.addEventListener("focus",wake);document.addEventListener("visibilitychange",wake);
  return()=>{clearInterval(timer);window.removeEventListener("focus",wake);document.removeEventListener("visibilitychange",wake);};
 },[plan.module]);
 useEffect(()=>{
  let alive=true;const c=new AbortController();loading.current=true;setError("");
  void(async()=>{
   try{
    let result;
    if(plan.kind==="overview"){
     result=await fetchScoped(staffReadQuery(plan),c.signal);
     const s=result.summary;
     if(!s||typeof result.date!=="string"||!["all","done","pending","overdue"].every(k=>Number.isSafeInteger(s[k])&&s[k]>=0)||s.done+s.pending!==s.all||s.overdue>s.pending)throw Error("STAFF_SUMMARY_INVALID");
     if(Object.hasOwn(result,"jobs")&&(!Array.isArray(result.jobs)||result.jobs.length!==s.all||!result.jobs.every((j:any)=>typeof j.id==="string"&&typeof j.date==="string"&&typeof j.type==="string"&&["laukia","atlikta"].includes(j.status))))throw Error("STAFF_SUMMARY_INVALID");
    }else if(plan.id){
     result=await fetchScoped(staffReadQuery(plan),c.signal);
     if(!result.notFound&&(result.collection!==plan.kind||!Array.isArray(result.items)||result.items.length!==1||result.items[0].id!==plan.id||result.next!==null))throw Error("STAFF_DETAIL_INVALID");
    }else{
     const items=await collectPages(plan.kind,(_kind,after)=>fetchScoped(staffReadQuery(plan,after),c.signal));result={items};
    }
    if(alive&&!c.signal.aborted)setState(result);
   }catch(e){if(alive&&!c.signal.aborted){if(e instanceof Error&&e.message==="STAFF_SCOPE_DENIED")setState(null);setError("Nepavyko įkelti naujausių duomenų.");}}
   finally{if(alive){loading.current=false;lastLoad.current=Date.now();}}
  })();
  return()=>{alive=false;c.abort();loading.current=false;};
 },[plan.kind,plan.module,plan.id,retry]);
 const title=names[plan.module]||"Peržiūra";
 const [photoJob,setPhotoJob]=useState<string|null>(null),[viewPerson,setViewPerson]=useState<string|null>(null);
 const viewed=plan.kind==="people"&&Array.isArray(state?.items)?state.items.find((p:any)=>p.id===viewPerson):null;
 const today=new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Vilnius"}).format(new Date());
 const calendar=plan.module==="calendar";
 const allItems:any[]=Array.isArray(state?.items)?state.items:[];
 const forDay=(d:string)=>allItems.filter(j=>d===today&&j.todayOutcome!==undefined?j.todayOutcome!==null:j.date===d||d===today&&j.status==="laukia"&&j.date<today);
 const range=calendarRange(day,mode);
 const first=mode==="menuo"?startOfWeek(range.from):range.from;
 const count=mode==="diena"?1:mode==="savaite"?7:Math.ceil((diffDays(range.to,first)+1)/7)*7;
 const cells=Array.from({length:count},(_,i)=>addDays(first,i));
 const scopedDayStats=(d:string)=>{const list=forDay(d);return {...calendarCounts(list,today),overdue:d===today?list.filter(j=>j.todayOutcome==="overdue").length:0};};
 const cellStats=new Map(cells.map(d=>[d,scopedDayStats(d)]));
 const periodStats=calendarCounts(allItems.filter(j=>j.date>=range.from&&j.date<=range.to),today);
 const selectedStats=scopedDayStats(day);
 const periodTitle=mode==="menuo"?fmtMonth(day):mode==="savaite"?fmtShort(range.from)+" – "+fmtShort(range.to)+", "+range.to.slice(0,4):fmtLong(day)+", "+day.slice(0,4);
 const shift=(n:number)=>setDay(d=>mode==="menuo"?shiftCalendarMonth(d,n):addDays(d,n*(mode==="savaite"?7:1)));
 const items=(calendar?forDay(day):allItems).filter(j=>(status==="all"||j.status===status)&&(!search||[j.name,j.street,j.city,j.instructions,j.type,j.date].some(v=>String(v??"").toLocaleLowerCase("lt").includes(search.toLocaleLowerCase("lt")))));
 if(plan.module==="photos")return <div className="space-y-4"><PageHeader title="Nuotraukos"/>{error&&<p role="alert" className="text-sm text-destructive">{error} <Button size="sm" variant="outline" onClick={()=>setRetry(x=>x+1)}>Bandyti dar kartą</Button></p>}<PhotoJobSelection jobs={allItems} loading={!state} allowCapture={session.permissions.photos==="edit"&&session.permissions.jobs==="edit"}/></div>;
 return <><PageHeader title={title}/><p className="mb-4 text-sm text-muted-foreground">Rodomi įmonės įrašai pagal suteiktas modulio teises.</p>{error&&<div role="alert" className="mb-3 rounded-lg border p-3 text-sm text-destructive">{error} <Button variant="outline" size="sm" disabled={pending>0} onClick={()=>setRetry(x=>x+1)}>Bandyti dar kartą</Button></div>}
 {state&&calendar&&<section className="card-surface mb-4 min-w-0 space-y-3 p-3 sm:p-4" aria-label="Kalendoriaus valdymas">
 <CalendarModeSwitch mode={mode} onChange={setMode}/>
 <div className="flex min-w-0 items-center gap-2"><Button variant="outline" size="icon" className="shrink-0" aria-label="Ankstesnis laikotarpis" onClick={()=>shift(-1)}><ChevronLeft/></Button><div className="min-w-0 flex-1 text-center text-sm font-bold first-letter:uppercase sm:text-base">{periodTitle}</div><Button variant="outline" size="icon" className="shrink-0" aria-label="Kitas laikotarpis" onClick={()=>shift(1)}><ChevronRight/></Button></div>
 <div className="flex justify-end"><Button type="button" variant="outline" size="sm" onClick={()=>setDay(today)}>Šiandien</Button></div>
 {mode==="diena"?<div className="grid grid-cols-3 gap-2" data-testid="calendar-day-summary"><SummaryStat kind="all" label="Darbai" value={selectedStats.total}/><SummaryStat kind="done" label="Atlikta" value={selectedStats.done}/><SummaryStat kind="overdue" label="Vėluoja" value={selectedStats.overdue}/></div>:<>
 {mode==="menuo"&&<div className="grid grid-cols-3 gap-2" data-testid="calendar-month-summary"><SummaryStat kind="all" label="Suplanuota" value={periodStats.total}/><SummaryStat kind="days" label="Dienos su darbais" value={periodStats.days}/><SummaryStat kind="overdue" label="Vėluoja" value={periodStats.overdue}/></div>}
 <CalendarDateGrid cells={cells} cellStats={cellStats} day={day} today={today} mode={mode} setDay={setDay}/>
 {mode==="savaite"&&<div className="rounded-xl bg-muted/50 p-3" data-testid="calendar-week-summary"><div className="mb-2 flex flex-wrap items-center justify-between gap-2"><h2 className="text-sm font-bold">Savaitės suvestinė</h2><Pill tone="primary">Suplanuota: {periodStats.total}</Pill></div><TypeTotals counts={periodStats.counts}/></div>}
 </>}
 <p className="text-xs text-muted-foreground">Suvestinė pagal paskyrai prieinamus darbus. Visa neatliktų darbų istorija čia nerodoma.</p>
 </section>}
 {state&&calendar&&<div className="mb-3 flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-bold">{mode==="diena"?"Dienos darbai":"Pasirinktos dienos darbai"}</h2><Pill tone="primary">{selectedStats.total} darb.</Pill><p className="w-full text-sm text-muted-foreground first-letter:uppercase">{fmtLong(day)}</p></div>}
 {state&&plan.kind!=="overview"&&!plan.id&&<div className="mb-4 flex flex-wrap items-center gap-2"><label className="flex min-w-0 flex-1 items-center gap-2 rounded-lg border bg-card px-3"><Search className="size-4"/><input className="min-w-0 flex-1 bg-transparent py-2 text-sm" aria-label="Ieškoti" placeholder="Ieškoti" value={search} onChange={e=>setSearch(e.target.value)}/></label>{plan.kind==="jobs"&&<select className="rounded-lg border bg-card p-2 text-sm" aria-label="Darbo būsena" value={status} onChange={e=>setStatus(e.target.value)}><option value="all">Visi darbai</option><option value="laukia">Laukia</option><option value="atlikta">Atlikti</option></select>}</div>}
 {!state?error?null:<LoadingIndicator/>:state.notFound?<EmptyState title="Įrašas nepasiekiamas" text="Įrašas nerastas arba neturite prieigos."/>:plan.kind==="overview"?<><DashboardStats summary={state.summary}/><DashboardProgress summary={state.summary}/>{["view","edit"].includes(session.permissions.jobs??"none")&&Array.isArray(state.jobs)?<DashboardJobList jobs={state.jobs} date={state.date}/>:<p className="mt-4 text-sm text-muted-foreground">Darbų sąrašas rodomas tik turint darbų peržiūros teisę.</p>}</>:!items.length?<EmptyState title={calendar?"Šiai dienai darbų nėra":"Įrašų nėra"} text="Nėra leidžiamų įrašų."/>:<div className="space-y-3">{[...items].sort((a,b)=>String(a.date||"").localeCompare(String(b.date||""))).map(item=><section key={item.id} className="card-surface space-y-2 p-4">
 {plan.kind==="people"?<><div className="flex justify-end"><Button type="button" size="sm" variant="outline" aria-label={"Peržiūrėti "+item.name} onClick={()=>setViewPerson(item.id)}><Eye className="size-4"/> Peržiūrėti</Button></div><PersonnelIdentity person={item}/></>:plan.kind==="addresses"?<><AddressIdentity street={item.street} city={item.city}/>{item.type&&<AddressService type={item.type}/>}</>:<div className="min-w-0 space-y-2"><JobIdentity street={item.street} city={item.city} done={item.status==="atlikta"}/><div className="flex flex-wrap gap-1.5"><ServiceTypePill type={item.type}/><JobStatusPill status={item.status} overdue={item.todayOutcome==="overdue"}/>{item.priority==="auksta"&&item.status!=="atlikta"&&<Pill tone="danger">Skubu</Pill>}</div></div>}
 {plan.kind==="jobs"&&<div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground"><JobWorker worker={item.worker}/><JobDateLine date={item.date} startTime={item.startTime}/></div>}
 {plan.kind!=="people"&&plan.kind!=="jobs"&&<div className="flex flex-wrap gap-1.5"><Pill tone={["atlikta","aktyvus"].includes(item.status)?"success":item.todayOutcome==="overdue"?"warning":"neutral"}>{({laukia:"Laukia",atlikta:"Atlikta",aktyvus:"Aktyvus",atostogos:"Atostogos",naujas:"Naujas"} as Record<string,string>)[item.status]||item.status}</Pill></div>}
 {item.instructions&&<p className="whitespace-pre-wrap text-sm">{item.instructions}</p>}
 {(item.assignedWaterLocation||item.assignedToolLocation)&&<section className="space-y-1 rounded-lg border p-3 text-sm whitespace-pre-wrap break-words">{item.assignedWaterLocation&&<p>Vanduo: {item.assignedWaterLocation}</p>}{item.assignedToolLocation&&<p>Įrankiai: {item.assignedToolLocation}</p>}</section>}
 {item.assignedTerritoryAccess?.code&&<section className="space-y-1 rounded-lg border p-3 text-sm"><h3 className="font-semibold">Teritorijos prieiga</h3><p className="text-xs text-muted-foreground">{item.assignedTerritoryAccess.source==="firstEntrance"?"1 laiptinė":"Teritorijos kodas"}</p><AccessCode code={item.assignedTerritoryAccess.code}/></section>}
 {Array.isArray(item.assignedEntrances)&&item.assignedEntrances.length>0&&<section className="space-y-2 rounded-lg border p-3 text-sm"><h3 className="font-semibold">Priskirtos laiptinės ({item.assignedEntrances.length})</h3>{item.assignedEntrances.map((r:any)=><div key={r.number} className="border-t pt-2"><strong>{r.number} laiptinė</strong>{r.available?<>{r.code?<AccessCode code={r.code}/>:<p className="text-xs text-muted-foreground">Kodas neįvestas</p>}{r.floorCount&&<p>Aukštai: {r.floorCount}</p>}{r.waterLocation&&<p className="whitespace-pre-wrap break-words">Vanduo: {r.waterLocation}</p>}{r.toolLocation&&<p className="whitespace-pre-wrap break-words">Įrankiai: {r.toolLocation}</p>}{r.notes&&<p className="whitespace-pre-wrap">{r.notes}</p>}</>:<p className="text-xs text-muted-foreground">Adreso informacija nepasiekiama.</p>}</div>)}</section>}
 {calendar&&day===today&&item.todayOutcome==="overdue"&&<span className="inline-block rounded-full bg-[#ffead4] px-2 py-1 text-xs font-semibold text-[#9a4108]">Vėluojantis</span>}
 {calendar&&day===today&&session.role==="manager"&&item.canCancelOverdue===true&&<ManagerCancelOverdue key={item.id+":"+item.updatedAt} item={item} refresh={()=>setRetry(x=>x+1)}/>}
 {plan.kind==="people"&&item.phone&&<a href={"tel:"+item.phone.replace(/[^+\d]/g,"")} className="inline-flex items-center gap-1 text-sm font-semibold text-primary underline"><Phone className="size-4"/>{item.phone}</a>}
 {session.permissions[plan.module]==="edit"&&["jobs","calendar","addresses","people"].includes(plan.module)&&(plan.kind!=="jobs"||item.status==="laukia")&&<ScopedEditor key={item.id+":"+item.updatedAt} item={item} module={plan.module} refresh={()=>setRetry(x=>x+1)}/>}
 {plan.module==="photos"&&item.addressId&&<><Button size="sm" variant="outline" onClick={()=>setPhotoJob(old=>old===item.id?null:item.id)}>{photoJob===item.id?"Uždaryti nuotraukas":"Peržiūrėti nuotraukas"}</Button>{photoJob===item.id&&<JobPhotoGallery jobId={item.id} addressId={item.addressId}/>}</>}
 {plan.kind==="jobs"&&!plan.id&&plan.module!=="photos"&&["view","edit"].includes(session.permissions.jobs)&&<Link className="text-primary text-sm underline mr-3" to="/darbai/$jobId" params={{jobId:item.id}}>{plan.module==="photos"?"Peržiūrėti nuotraukas":plan.module==="inspections"?"Peržiūrėti patikrinimą":"Darbo informacija"}</Link>}
 {plan.kind==="jobs"&&plan.id&&plan.module==="jobs"&&session.role==="manager"&&<ManagerReview key={item.id+":"+item.updatedAt} item={item} refresh={()=>{if(!pendingPhotos())setRetry(x=>x+1);}}/>}
 {plan.module==="inspections"&&<p className="text-sm">{item.inspection==="patikrinta"?"Patikrinta":item.inspection==="taisyti"?"Reikia taisyti":"Neįvertinta"}</p>}
 {plan.kind==="jobs"&&plan.id&&item.addressId&&["view","edit"].includes(session.permissions.photos)&&<JobPhotoGallery jobId={item.id} addressId={item.addressId}/>}
 {plan.kind==="jobs"&&plan.id&&plan.module==="jobs"&&session.role==="worker"&&session.permissions.jobs==="edit"&&session.permissions.photos==="edit"&&<WorkerCompletion key={item.id+":"+item.updatedAt} item={item} refresh={()=>{if(!pendingPhotos())setRetry(x=>x+1);}}/>}
 {plan.kind==="jobs"&&sessionAllowsAddress(plan,item)&&<Link className="text-primary text-sm underline" to="/adresai/$addressId" params={{addressId:item.addressId}} onClick={e=>{if(pendingPhotos())e.preventDefault();}}>Objekto informacija</Link>}
 </section>)}</div>}
 <Dialog open={Boolean(viewed)} onOpenChange={open=>{if(!open)setViewPerson(null)}}><DialogContent className="sa-person-dialog sm:max-w-lg"><DialogHeader><DialogTitle>Darbuotojo kortelė – peržiūra</DialogTitle><DialogDescription>Tik informacija, prieinama pagal jūsų paskyros teises.</DialogDescription></DialogHeader>{viewed&&<div className="sa-person-body space-y-3"><PersonnelIdentity person={viewed}/>{viewed.phone&&<p className="text-sm">Telefonas: {viewed.phone}</p>}</div>}<DialogFooter><Button type="button" variant="outline" onClick={()=>setViewPerson(null)}>Uždaryti</Button></DialogFooter></DialogContent></Dialog></>;
 function sessionAllowsAddress(_plan:any,item:any){return Boolean(item.addressId)&&["view","edit"].includes(session.permissions.addresses); }
}

const editFields:Record<string,{field:string;label:string;type:string;max:number}>={jobs:{field:"instructions",label:"Darbo instrukcijos",type:"text",max:8000},calendar:{field:"startTime",label:"Darbo pradžios laikas",type:"time",max:5},addresses:{field:"instructions",label:"Objekto instrukcijos",type:"text",max:8000},people:{field:"phone",label:"Telefono numeris",type:"tel",max:22}};
function ScopedEditor({item,module,refresh}:{item:any;module:string;refresh:()=>void}){
 const policy=editFields[module],toast=useRouteToast();
 const [open,setOpen]=useState(false),[value,setValue]=useState(String(item[policy.field]??"")),[busy,setBusy]=useState(false),[error,setError]=useState(""),[uncertain,setUncertain]=useState(false);
 const lock=useRef(false),pending=usePendingPhotos();
 async function save(){
  if(lock.current||pendingPhotos()||uncertain)return;
  lock.current=true;setBusy(true);setError("");const release=holdUpdate(),c=new AbortController(),timer=setTimeout(()=>c.abort(),20000);
  try{
   const r=await fetch("/api/workspace/scoped",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({id:item.id,module,field:policy.field,value,expectedUpdatedAt:item.updatedAt}),signal:c.signal,credentials:"same-origin",cache:"no-store",redirect:"error",referrerPolicy:"no-referrer"});
   if(r.status===401){location.replace("/");return;}
   const v=await r.json();
   if(r.status===400){setError("Patikrinkite įvestą reikšmę.");return;}
   if(r.status===403||r.status===409){setError("Teisės arba įrašas pasikeitė. Patikrinkite įrašą prieš kartodami.");setUncertain(true);return;}
   if(!r.ok||v?.ok!==true||v.item?.id!==item.id||v.item?.updatedAt===item.updatedAt||v.item?.[policy.field]!==value.trim())throw Error("UNCONFIRMED");
   setOpen(false);toast.success("Pakeitimas išsaugotas");refresh();
  }catch{setUncertain(true);setError("Išsaugojimas nepatvirtintas. Patikrinkite įrašą prieš kartodami.");}
  finally{clearTimeout(timer);release();lock.current=false;setBusy(false);}
 }
 return <div data-sa-editing={open||busy} className="space-y-2">{!open?<Button type="button" size="sm" variant="outline" disabled={pending>0} onClick={()=>setOpen(true)}>Redaguoti {policy.label.toLocaleLowerCase("lt")}</Button>:<div className="space-y-2 border-t pt-2"><label className="block text-sm font-medium">{policy.label}{policy.type==="text"?<textarea className="mt-1 w-full rounded-lg border bg-card p-2" rows={3} maxLength={policy.max} value={value} disabled={busy||uncertain} onChange={e=>setValue(e.target.value)}/>:<input className="mt-1 block rounded-lg border bg-card p-2" type={policy.type} maxLength={policy.max} value={value} disabled={busy||uncertain} onChange={e=>setValue(e.target.value)}/>}</label>{error&&<p role="alert" className="text-sm text-destructive">{error}</p>}<div className="flex flex-wrap gap-2">{uncertain?<Button variant="outline" onClick={()=>{setOpen(false);setUncertain(false);refresh();}}>Patikrinti įrašą</Button>:<><Button size="sm" disabled={busy||pending>0||value.trim()===String(item[policy.field]??"")} onClick={()=>void save()}>Išsaugoti</Button><Button variant="outline" size="sm" disabled={busy} onClick={()=>{setOpen(false);setValue(String(item[policy.field]??""));setError("");}}>Atšaukti</Button></>}</div></div>}</div>;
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

function ManagerCancelOverdue({item,refresh}:{item:any;refresh:()=>void}){
 const [busy,setBusy]=useState(false),[uncertain,setUncertain]=useState(false);const pending=usePendingPhotos(),toast=useRouteToast();const lock=useRef(false);
 const cancel=async()=>{if(lock.current||pendingPhotos()||uncertain||!window.confirm("Atšaukti vėluojantį darbą? Istorija ir nuolatinis grafikas išliks."))return;lock.current=true;setBusy(true);const release=holdUpdate(),c=new AbortController(),timer=setTimeout(()=>c.abort(),20000);try{const r=await fetch("/api/workspace/jobs",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({action:"cancelOverdue",id:item.id,expectedUpdatedAt:item.updatedAt}),signal:c.signal,credentials:"same-origin",cache:"no-store",redirect:"error",referrerPolicy:"no-referrer"});if(r.status===401){location.replace("/");return;}const v=await r.json();if(!r.ok||v?.ok!==true||v.item?.id!==item.id||v.item?.updatedAt===item.updatedAt)throw Error("CANCEL_UNCONFIRMED");setUncertain(true);toast.success("Vėluojantis darbas atšauktas");refresh();}catch{setUncertain(true);toast.error("Atšaukimas nepatvirtintas. Patikrinkite naujausius duomenis.");refresh();}finally{clearTimeout(timer);release();lock.current=false;setBusy(false);}};
 return <Button variant="outline" className="bg-[#edf0ef] text-[#485753]" disabled={busy||uncertain||pending>0} onClick={()=>void cancel()}>{busy?"Saugoma…":"Atšaukti"}</Button>;
}
