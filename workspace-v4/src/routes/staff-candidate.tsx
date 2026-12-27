import {SmartSelect} from "@/components/ui/smart-select";
import {useEffect,useRef,useState} from "react";
import {Link,useRouterState,useNavigate} from "@tanstack/react-router";
import {useWorkspace} from "@/lib/workspace";
import {staffReadPlan,staffReadQuery} from "@/lib/staff-scope.mjs";
import {overviewJobListView} from "@/lib/application-access.mjs";
import {collectPages} from "@/lib/core-client-contract.mjs";
import {Button} from "@/components/ui/button";
import {AddressCard} from "@/components/app/AddressCard";
import {JobListControls,type JobListView,type JobDateRange} from "@/components/app/SharedJobListControls";
import {finishedInRange} from "./jobs-candidate";
import {WorkerCompletion} from "@/components/app/WorkerCompletion";
import {JobPhotoGallery} from "@/components/app/JobPhotoGallery";
import {PhotoJobSelection} from "@/components/app/PhotoJobSelection";
import {usePendingPhotos} from "@/lib/photo-pending";
import {pendingPhotos,updateHeld,holdUpdate} from "@/lib/pwa-update-contract.mjs";
import {PageHeader,EmptyState,ServiceTypePill,AccessCode,Pill} from "@/components/app/ui-bits";
import {DashboardStats,DashboardProgress,DashboardJobList} from "@/components/app/Dashboard";
import {AddressIdentity,AddressService,PersonnelIdentity,PersonnelCard,InspectionSummary,CalendarModeSwitch,JobCardHeading,CalendarOutcomeButtons,JobStatusPill,JobDateLine} from "@/components/app/SharedRecordPresentation";
import {Eye,Phone} from "lucide-react";
import {Dialog,DialogContent,DialogDescription,DialogHeader,DialogTitle,DialogFooter} from "@/components/ui/dialog";
import {fmtDateTime,fmtLong,fmtMonth,fmtShort,diffDays,addDays,startOfWeek,parseISO} from "@/lib/dates";
import {calendarRange,shiftCalendarMonth,employeeJobs,jobsWithinRange} from "@/lib/employee-calendar";
import {calendarCounts} from "@/lib/calendar-presentation.mjs";
import {CalendarPanel,CalendarOutcomeList,CalendarEmployeeFilter,type CalendarOutcome} from "@/components/app/SharedCalendarPresentation";
import {outcomeJobs,outcomeCounts,isCancelledJob,dayOutcome} from "@/lib/job-day-outcomes.mjs";
import {ChevronLeft,ChevronRight,Search} from "lucide-react";
import {useRouteToast} from "@/lib/route-toast";
import {MapPinLink,MapsLink} from "@/components/app/MapsLink";
import {useAppConfirm} from "@/components/app/AppConfirmProvider";
import {EntranceCompletionPicker} from "@/components/app/EntranceCompletionPicker";
import {undoTarget} from "@/lib/job-day-outcomes.mjs";
import {ArrowLeftRight,RefreshCcw} from "lucide-react";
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
 const {session}=useWorkspace(),navigate=useNavigate();
 const [state,setState]=useState<any>(null),[error,setError]=useState(""),[retry,setRetry]=useState(0);const pending=usePendingPhotos();
 const [search,setSearch]=useState(""),[status,setStatus]=useState("all"),[jobView,setJobView]=useState<JobListView>("today"),[jobType,setJobType]=useState(""),[doneRange,setDoneRange]=useState<JobDateRange>("today"),[from,setFrom]=useState(""),[to,setTo]=useState("");
 const [day,setDay]=useState(()=>new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Vilnius"}).format(new Date())),[mode,setMode]=useState<"diena"|"savaite"|"menuo">("savaite");
 const [outcome,setOutcome]=useState<CalendarOutcome>("pending");
 const [personId,setPersonId]=useState(""),[calendarPeople,setCalendarPeople]=useState<any[]>([]);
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
 const canFilterPeople=calendar&&["view","edit"].includes(session.permissions.people);
 useEffect(()=>{if(!canFilterPeople){setCalendarPeople([]);setPersonId("");return;}const c=new AbortController();let alive=true;void collectPages("people",(_k,after)=>fetchScoped(staffReadQuery({kind:"people",module:"people"},after),c.signal)).then(rows=>{if(alive)setCalendarPeople(rows.filter((p:any)=>p.role==="darbuotojas").sort((a:any,b:any)=>a.name.localeCompare(b.name,"lt")));}).catch(()=>{if(alive){setCalendarPeople([]);setPersonId("");}});return()=>{alive=false;c.abort();};},[canFilterPeople,retry]);
 const chosen=calendarPeople.find(p=>p.id===personId),filteredJobs=calendar&&canFilterPeople&&personId?(chosen?employeeJobs(allItems,chosen,calendarPeople,true):[]):allItems;
 const forDay=(d:string)=>outcomeJobs(filteredJobs,d,today);
 const range=calendarRange(day,mode);
 const first=mode==="menuo"?startOfWeek(range.from):range.from;
 const count=mode==="diena"?1:mode==="savaite"?7:Math.ceil((diffDays(range.to,first)+1)/7)*7;
 const cells=Array.from({length:count},(_,i)=>addDays(first,i));
 const scopedDayStats=(d:string)=>{const list=forDay(d),counts=calendarCounts(list,today);for(const j of list.filter(isCancelledJob))if(Object.hasOwn(counts.counts,j.type))counts.counts[j.type]++;return {...counts,total:list.length,overdue:outcomeCounts(list,d,today).overdue};};
 const cellStats=new Map(cells.map(d=>[d,scopedDayStats(d)]));
 const periodStats=calendarCounts(jobsWithinRange(filteredJobs,range),today);
 const selectedStats=scopedDayStats(day),categories=outcomeCounts(forDay(day),day,today);
 const periodTitle=mode==="menuo"?fmtMonth(day):mode==="savaite"?fmtShort(range.from)+" – "+fmtShort(range.to)+", "+range.to.slice(0,4):fmtLong(day)+", "+day.slice(0,4);
 const shift=(n:number)=>setDay(d=>mode==="menuo"?shiftCalendarMonth(d,n):addDays(d,n*(mode==="savaite"?7:1)));
 const jobList=plan.module==="jobs"&&!plan.id;
 const jobTabs=[{id:"today" as const,title:"Šiandien",count:allItems.filter(j=>j.status==="laukia"&&j.date<=today).length},{id:"done" as const,title:"Atlikti",count:allItems.filter(j=>j.status==="atlikta").length},{id:"all" as const,title:"Visi darbai",count:allItems.length}];
 const items=(calendar?forDay(day):allItems).filter(j=>(!jobList||(jobView==="today"?j.status==="laukia"&&j.date<=today:jobView==="done"?j.status==="atlikta"&&finishedInRange(j.completedAt,doneRange,today,from,to):jobView==="all")&&(!jobType||j.type===jobType))&&(status==="all"||j.status===status)&&(!search||[j.name,j.street,j.city,j.worker,j.instructions,j.type,j.date].some(v=>String(v??"").toLocaleLowerCase("lt").includes(search.toLocaleLowerCase("lt")))));
 if(plan.module==="photos")return <div className="space-y-4"><PageHeader title="Nuotraukos"/>{error&&<p role="alert" className="text-sm text-destructive">{error} <Button size="sm" variant="outline" onClick={()=>setRetry(x=>x+1)}>Bandyti dar kartą</Button></p>}<PhotoJobSelection jobs={allItems} loading={!state} allowCapture={session.permissions.photos==="edit"&&session.permissions.jobs==="edit"}/></div>;
 const renderItem=(item:any)=>plan.kind==="addresses"&&!plan.id?<AddressCard key={item.id} address={item} jobCount={null} photoCount={null} onEdit={session.permissions.addresses==="edit"?()=>void navigate({to:"/adresai/$addressId",params:{addressId:item.id}}):undefined}/>:plan.kind==="people"?<PersonnelCard key={item.id} toolbar={<div className="ml-auto"><Button type="button" variant="outline" size="sm" className="min-h-10 gap-1.5" aria-label={"Peržiūrėti "+item.name} onClick={()=>setViewPerson(item.id)}><Eye className="size-4"/> Peržiūrėti</Button></div>} identity={<PersonnelIdentity person={item}>{item.phone&&<a href={"tel:"+item.phone.replace(/[^+\d]/g,"")} className="inline-flex items-center gap-1 text-sm font-semibold text-primary underline"><Phone className="size-4"/>{item.phone}</a>}</PersonnelIdentity>}>{session.permissions.people==="edit"&&<ScopedEditor key={item.id+":"+item.updatedAt} item={item} module="people" refresh={()=>setRetry(x=>x+1)}/>}</PersonnelCard>:<section key={item.id} className="card-surface space-y-2 p-4">
 {plan.kind==="people"?<><div className="flex justify-end"><Button type="button" size="sm" variant="outline" aria-label={"Peržiūrėti "+item.name} onClick={()=>setViewPerson(item.id)}><Eye className="size-4"/> Peržiūrėti</Button></div><PersonnelIdentity person={item}/></>:plan.kind==="addresses"?<><AddressIdentity street={item.street} city={item.city}/>{item.type&&<AddressService type={item.type}/>}</>:<div className="group relative flex min-w-0 w-full items-start gap-3 p-3 pr-12 text-left sm:p-4 sm:pr-12"><JobCardHeading serviceBadge={<ServiceTypePill type={item.type}/>} job={item} street={item.street} city={item.city} done={calendar?dayOutcome(item,day,today)==="done":item.status==="atlikta"} overdue={item.todayOutcome==="overdue"} overdueCard={calendar&&outcome==="overdue"} calendarOutcome={calendar?outcome:undefined} showDate today={today} priorityObject={item.isPriority}/></div>}

 {plan.kind!=="people"&&plan.kind!=="jobs"&&<div className="flex flex-wrap gap-1.5"><Pill tone={["atlikta","aktyvus"].includes(item.status)?"success":item.todayOutcome==="overdue"?"warning":"neutral"}>{({laukia:"Laukia",atlikta:"Atlikta",aktyvus:"Aktyvus",atostogos:"Atostogos",naujas:"Naujas"} as Record<string,string>)[item.status]||item.status}</Pill></div>}
 {item.instructions&&<p className="whitespace-pre-wrap text-sm">{item.instructions}</p>}
 {(item.assignedWaterLocation||item.assignedToolLocation)&&<section className="space-y-1 rounded-lg border p-3 text-sm whitespace-pre-wrap break-words">{item.assignedWaterLocation&&<p>Vanduo: {item.assignedWaterLocation}</p>}{item.assignedToolLocation&&<p>Įrankiai: {item.assignedToolLocation}</p>}</section>}
 {item.assignedTerritoryAccess?.code&&<section className="space-y-1 rounded-lg border p-3 text-sm"><h3 className="font-semibold">Teritorijos prieiga</h3><p className="text-xs text-muted-foreground">{item.assignedTerritoryAccess.source==="firstEntrance"?"1 laiptinė":"Teritorijos kodas"}</p><AccessCode code={item.assignedTerritoryAccess.code}/></section>}
 {Array.isArray(item.assignedEntrances)&&item.assignedEntrances.length>0&&<section className="space-y-2 rounded-lg border p-3 text-sm"><h3 className="font-semibold">Priskirtos laiptinės ({item.assignedEntrances.length})</h3>{item.assignedEntrances.map((r:any)=><div key={r.number} className="border-t pt-2"><strong>{r.number} laiptinė</strong>{r.available?<>{r.code?<AccessCode code={r.code}/>:<p className="text-xs text-muted-foreground">Kodas neįvestas</p>}{r.floorCount&&<p>Aukštai: {r.floorCount}</p>}{r.waterLocation&&<p className="whitespace-pre-wrap break-words">Vanduo: {r.waterLocation}</p>}{r.toolLocation&&<p className="whitespace-pre-wrap break-words">Įrankiai: {r.toolLocation}</p>}{r.notes&&<p className="whitespace-pre-wrap">{r.notes}</p>}</>:<p className="text-xs text-muted-foreground">Adreso informacija nepasiekiama.</p>}</div>)}</section>}
 {calendar&&day===today&&item.todayOutcome==="overdue"&&<span className="inline-block rounded-full bg-[#ffead4] px-2 py-1 text-xs font-semibold text-[#9a4108]">Vėluojantis</span>}
 {plan.kind==="jobs"&&item.street&&item.city&&<div className="flex items-center justify-center gap-2 border-t border-border/70 px-3 py-2.5"><MapPinLink street={item.street} city={item.city} latitude={item.latitude} longitude={item.longitude} confirmed={item.gpsLocationConfirmed===true}/><MapsLink street={item.street} city={item.city} latitude={item.latitude} longitude={item.longitude} confirmed={item.gpsLocationConfirmed===true} iconOnly/></div>}
 {calendar&&session.role==="manager"&&<ManagerCalendarOutcome key={item.id+":"+item.updatedAt+":"+day} item={item} day={day} today={today} outcome={outcome} refresh={()=>setRetry(x=>x+1)}/>}
 {calendar&&day===today&&session.role==="worker"&&item.canCompleteOwn===true&&session.permissions.jobs==="edit"&&session.permissions.photos==="edit"&&["pending","overdue"].includes(outcome)&&<CalendarOutcomeButtons overdueCard={outcome==="overdue"} disabled={pending>0} complete={()=>{if(!pendingPhotos())void navigate({to:"/darbai/$jobId",params:{jobId:item.id}});}} completeTitle="Atidaryti darbo atlikimo patikrą"/>}
 {plan.kind==="people"&&item.phone&&<a href={"tel:"+item.phone.replace(/[^+\d]/g,"")} className="inline-flex items-center gap-1 text-sm font-semibold text-primary underline"><Phone className="size-4"/>{item.phone}</a>}
 {session.permissions[plan.module]==="edit"&&["jobs","calendar","addresses","people"].includes(plan.module)&&(plan.kind!=="jobs"||item.status==="laukia")&&<ScopedEditor key={item.id+":"+item.updatedAt} item={item} module={plan.module} refresh={()=>setRetry(x=>x+1)}/>}
 {plan.module==="photos"&&item.addressId&&<><Button size="sm" variant="outline" onClick={()=>setPhotoJob(old=>old===item.id?null:item.id)}>{photoJob===item.id?"Uždaryti nuotraukas":"Peržiūrėti nuotraukas"}</Button>{photoJob===item.id&&<JobPhotoGallery jobId={item.id} addressId={item.addressId}/>}</>}
 {plan.kind==="jobs"&&!plan.id&&plan.module!=="photos"&&["view","edit"].includes(session.permissions.jobs)&&<Link className="text-primary text-sm underline mr-3" to="/darbai/$jobId" params={{jobId:item.id}}>{plan.module==="photos"?"Peržiūrėti nuotraukas":plan.module==="inspections"?"Peržiūrėti patikrinimą":"Darbo informacija"}</Link>}
 {plan.kind==="jobs"&&plan.id&&plan.module==="jobs"&&session.role==="manager"&&<ManagerReview key={item.id+":"+item.updatedAt} item={item} refresh={()=>{if(!pendingPhotos())setRetry(x=>x+1);}}/>}
 {plan.module==="inspections"&&<p className="text-sm">{item.inspection==="patikrinta"?"Patikrinta":item.inspection==="taisyti"?"Reikia taisyti":"Neįvertinta"}</p>}
 {plan.kind==="jobs"&&plan.id&&item.addressId&&["view","edit"].includes(session.permissions.photos)&&<JobPhotoGallery jobId={item.id} addressId={item.addressId}/>}
 {plan.kind==="jobs"&&plan.id&&plan.module==="jobs"&&session.role==="worker"&&item.canCompleteOwn===true&&session.permissions.jobs==="edit"&&session.permissions.photos==="edit"&&<WorkerCompletion key={item.id+":"+item.updatedAt} item={item} refresh={()=>{if(!pendingPhotos())setRetry(x=>x+1);}}/>}
 {plan.kind==="jobs"&&sessionAllowsAddress(plan,item)&&<Link className="text-primary text-sm underline" to="/adresai/$addressId" params={{addressId:item.addressId}} onClick={e=>{if(pendingPhotos())e.preventDefault();}}>Objekto informacija</Link>}
 </section>;
 return <><PageHeader title={title} subtitle={calendar?"Dienos, savaitės ir mėnesio valymo grafikas":undefined}/><p className="mb-4 text-sm text-muted-foreground">Rodomi įmonės įrašai pagal suteiktas modulio teises.</p>{error&&<div role="alert" className="mb-3 rounded-lg border p-3 text-sm text-destructive">{error} <Button variant="outline" size="sm" disabled={pending>0} onClick={()=>setRetry(x=>x+1)}>Bandyti dar kartą</Button></div>}
 {state&&canFilterPeople&&<CalendarEmployeeFilter workers={calendarPeople} personId={personId} setPersonId={setPersonId} scheduledCount={periodStats.total}/>}
 {state&&calendar&&<CalendarPanel {...{mode,setMode,day,today,setDay,shift,periodTitle,cells,cellStats,selectedStats,periodStats,categories,filteredJobs}}/>}
 {state&&jobList&&<JobListControls tabs={jobTabs} view={jobView} setView={setJobView} {...{doneRange,setDoneRange,from,setFrom,to,setTo}} q={search} setQ={setSearch} type={jobType} setType={setJobType}/>}
 {state&&plan.module==="inspections"&&<InspectionSummary checked={allItems.filter(j=>j.inspection==="patikrinta").length} repair={allItems.filter(j=>j.inspection==="taisyti").length}/>}
 {state&&!calendar&&!jobList&&plan.kind!=="overview"&&!plan.id&&<div className="mb-4 flex flex-wrap items-center gap-2"><label className="flex min-w-0 flex-1 items-center gap-2 rounded-lg border bg-card px-3"><Search className="size-4"/><input className="min-w-0 flex-1 bg-transparent py-2 text-sm" aria-label="Ieškoti" placeholder="Ieškoti" value={search} onChange={e=>setSearch(e.target.value)}/></label>{plan.kind==="jobs"&&<SmartSelect className="rounded-lg border bg-card p-2 text-sm" aria-label="Darbo būsena" value={status} onChange={e=>setStatus(e.target.value)}><option value="all">Visi darbai</option><option value="laukia">Laukia</option><option value="atlikta">Atlikti</option></SmartSelect>}</div>}
 {!state?error?null:<LoadingIndicator/>:state.notFound?<EmptyState title="Įrašas nepasiekiamas" text="Įrašas nerastas arba neturite prieigos."/>:plan.kind==="overview"?<><DashboardStats summary={state.summary}/><DashboardProgress summary={state.summary}/>{overviewJobListView(session)&&Array.isArray(state.jobs)?<DashboardJobList jobs={state.jobs} date={state.date}/>:<p className="mt-4 text-sm text-muted-foreground">Darbų sąrašui reikia darbų peržiūros teisės arba vadybininko planavimo peržiūros teisės.</p>}</>:calendar?<CalendarOutcomeList {...{mode,day,today,selectedStats,categories,outcome,setOutcome}} selected={forDay(day)} renderJob={renderItem}/>:!items.length?<EmptyState title={calendar?"Šiai dienai darbų nėra":"Įrašų nėra"} text="Nėra leidžiamų įrašų."/>:<div className="space-y-3">{[...items].sort((a,b)=>String(a.date||"").localeCompare(String(b.date||""))).map(item=>renderItem(item))}</div>}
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

function ManagerCalendarOutcome({item,day,today,outcome,refresh}:{item:any;day:string;today:string;outcome:CalendarOutcome;refresh:()=>void}){
 const [busy,setBusy]=useState(false),[uncertain,setUncertain]=useState(false),[panel,setPanel]=useState<"complete"|"transfer"|null>(null),[people,setPeople]=useState<any[]>([]),[target,setTarget]=useState(""),[loading,setLoading]=useState(false),[loadError,setLoadError]=useState("");
 const numbers:number[]=Array.isArray(item.entranceNumbers)?item.entranceNumbers:[],[completed,setCompleted]=useState<number[]>(()=>[...numbers]),[territory,setTerritory]=useState(true);
 const combined=item.type==="abu"&&numbers.length>0,canAct=day===today&&item.canManageOutcome===true&&["pending","overdue"].includes(outcome),canTransfer=item.canTransfer===true&&["pending","overdue"].includes(outcome),canUndo=item.canUndoScope===true&&!!undoTarget(item,day,today)&&["done","missed"].includes(outcome);
 const pending=usePendingPhotos(),toast=useRouteToast(),ask=useAppConfirm();const lock=useRef(false);
 useEffect(()=>{if(panel!=="transfer")return;const c=new AbortController();let alive=true;setLoading(true);setLoadError("");setPeople([]);void collectPages("people",(_kind,after)=>fetchScoped(staffReadQuery({kind:"people",module:"people"},after),c.signal)).then(rows=>{if(alive)setPeople(rows.filter((p:any)=>p.role==="darbuotojas"&&p.status==="aktyvus"&&p.id!==item.assignedPersonId));}).catch(()=>{if(alive)setLoadError("Darbuotojų sąrašas nepasiekiamas.");}).finally(()=>{if(alive)setLoading(false);});return()=>{alive=false;c.abort();};},[panel,item.assignedPersonId]);
 const save=async(action:"status"|"missed"|"cancelOverdue"|"undoOutcome"|"transfer")=>{
  if(lock.current||pendingPhotos()||uncertain||action==="status"&&(!canAct||!item.canCompleteDirect||numbers.length>0&&!completed.length&&(!combined||!territory))||action==="missed"&&!canAct||action==="cancelOverdue"&&(!canAct||!item.canCancelOverdue)||action==="undoOutcome"&&!canUndo||action==="transfer"&&(!canTransfer||!people.some(p=>p.id===target)))return;
  const labels={status:"Atlikta",missed:"Neatlikta",cancelOverdue:"Atšaukti darbą",undoOutcome:"Grąžinti būseną",transfer:"Perleisti darbą"};
  if((!["status","missed"].includes(action)&&!await ask({title:labels[action]+"?",confirmLabel:labels[action],...(action==="cancelOverdue"?{text:"Darbas atšaukiamas, nuolatinis grafikas ir istorija išlieka.",confirmVariant:"destructive" as const}:{})}))||lock.current||pendingPhotos())return;lock.current=true;setBusy(true);const release=holdUpdate(),c=new AbortController(),timer=setTimeout(()=>c.abort(),20000);
  try{const r=await fetch("/api/workspace/jobs",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({action,id:item.id,expectedUpdatedAt:item.updatedAt,...(action==="status"?{status:"atlikta",...(numbers.length?{completedEntranceNumbers:completed,...(combined?{territoryCompleted:territory}:{})}:{})}:action==="transfer"?{personId:target}:["missed","undoOutcome","cancelOverdue"].includes(action)?{day}:{})}),signal:c.signal,credentials:"same-origin",cache:"no-store",redirect:"error",referrerPolicy:"no-referrer"});if(r.status===401){location.replace("/");return;}const v=await r.json();if(!r.ok||v?.ok!==true||v.item?.id!==item.id||typeof v.item.updatedAt!=="string"||v.item.updatedAt===item.updatedAt||action==="status"&&v.item.status!=="atlikta"||action==="transfer"&&v.item.assignedPersonId!==target)throw Error("OUTCOME_UNCONFIRMED");setUncertain(true);setPanel(null);toast.success("Darbas atnaujintas");refresh();}catch{setUncertain(true);toast.error("Rezultatas nepatvirtintas. Patikrinkite naujausius duomenis.");refresh();}finally{clearTimeout(timer);release();lock.current=false;setBusy(false);}
 };
 if(!canAct&&!canTransfer&&!canUndo)return null;
 return <div className="space-y-2 border-t border-border/70 px-3 py-2.5">
 {(canTransfer||canUndo)&&<div className="flex items-center justify-center gap-2">{canTransfer&&<Button type="button" variant="outline" className="size-10 p-0 text-primary" aria-label="Perleisti darbą kitam darbuotojui" title="Perleisti darbą" disabled={busy||uncertain||pending>0} onClick={()=>{setTarget("");setPanel("transfer");}}><ArrowLeftRight className="size-4"/></Button>}{canUndo&&<Button type="button" variant="outline" className="size-10 p-0 text-primary" title="Grąžinti darbą" aria-label="Grąžinti darbą į ankstesnę būseną" disabled={busy||uncertain||pending>0} onClick={()=>void save("undoOutcome")}><RefreshCcw className="size-4"/></Button>}</div>}
 {canAct&&<CalendarOutcomeButtons overdueCard={outcome==="overdue"} disabled={busy||uncertain||pending>0} completeDisabled={!item.canCompleteDirect} completeTitle={item.canCompleteDirect?"Atlikta":"GPS patikra būtina"} complete={()=>numbers.length?setPanel("complete"):void save("status")} missed={()=>void save("missed")} cancel={item.canCancelOverdue?()=>void save("cancelOverdue"):undefined}/>}
 <Dialog open={panel!==null} onOpenChange={open=>{if(!open&&!busy)setPanel(null)}}><DialogContent className="max-w-sm"><DialogHeader><DialogTitle>{panel==="transfer"?"Perleisti šį darbą":"Pažymėti atliktas paslaugas"}</DialogTitle><DialogDescription>{panel==="transfer"?"Nuolatinis grafikas nesikeis.":"Fiksuojamos tik faktiškai atliktos paslaugos."}</DialogDescription></DialogHeader>{panel==="transfer"?<><label className="block text-sm">Naujas darbuotojas<SmartSelect className="mt-1 w-full rounded border bg-background p-3" value={target} disabled={loading||busy} onChange={e=>setTarget(e.target.value)}><option value="">Pasirinkite darbuotoją</option>{people.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</SmartSelect></label>{loading&&<p>Įkeliama…</p>}{loadError&&<p role="alert">{loadError}</p>}<Button disabled={busy||loading||!target||uncertain} onClick={()=>void save("transfer")}>Perleisti</Button></>:panel==="complete"?<><EntranceCompletionPicker numbers={numbers} selected={completed} onChange={setCompleted} disabled={busy||uncertain}/>{combined&&<label className="flex items-center gap-2"><input type="checkbox" checked={territory} disabled={busy} onChange={e=>setTerritory(e.target.checked)}/>Teritorija išvalyta</label>}<Button disabled={busy||uncertain||!completed.length&&(!combined||!territory)} onClick={()=>void save("status")}>Atlikta</Button></>:null}</DialogContent></Dialog>
 </div>;
}
