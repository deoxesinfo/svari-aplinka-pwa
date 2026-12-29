import {createContext,useContext,useEffect,useRef,useState,type ReactNode} from "react";
import {holdUpdate,updateHeld,pendingPhotos} from "@/lib/pwa-update-contract.mjs";
import {todayISO} from "./dates";
import {predictJobOutcome,confirmJobOutcome} from "./job-day-outcomes.mjs";
import {scheduleFillKey,runAllFill,missingAutomaticFills,fillDependencyKey,partitionAutomaticServiceConflicts} from "./schedule-auto-contract.mjs";
import {Button} from "@/components/ui/button";
import {useRouterState} from "@tanstack/react-router";
import {PageHeader} from "@/components/app/ui-bits";
import {SA_MODULES} from "./sa-access";
import {prioritizeCoreReads,hasVerifiedParts,coreReadMode,cancelCoreReadForRoute} from "./core-route-loading.mjs";
import {LoadingIndicator} from "@/components/app/LoadingIndicator";
import {shouldRefreshCore} from "./ux-contract.mjs";
import {mutationReadScope} from "./d1-read-budget.mjs";
import {useWorkspace} from "./workspace";
import {COLLECTIONS,collectPages,confirmMutation} from "./core-client-contract.mjs";
import {applicationReadPlan,applicationSessionKey,applicationBackgroundReadAllowed,applicationView} from "./application-access.mjs";
import type {Person,Address,Job,RecruitmentLink} from "./types";
import {fillPlan,runFill} from "./schedule-fill-contract.mjs";
import {loginRedirectForNotification} from "./notification-navigation.mjs";
import {recoverScheduleFill,scheduleFailureMessage,mayAutoFill,scheduleFailureCode} from "./schedule-fill-recovery.mjs";
import {createSessionRouteMemory} from "./session-route-memory.mjs";
import {coreSessionHeader} from "./core-session-fence.mjs";
import {assignmentError} from "./service-assignment.mjs";
import {createBackgroundQueue,coreActionKey,isDefiniteCoreRejection,hideWhilePending} from "./background-action-queue.mjs";
export type Revisioned<T>=T&{updatedAt:string};
export type CorePerson=Revisioned<Person>;
export type CoreAddress=Revisioned<Address>&{assignedPersonIds?:string[]};
export type CoreJob=Revisioned<Job>&{assignedPersonId?:string;startTime?:string;scheduleId?:string;scheduleService?:"laiptine"|"teritorija"|"kita";occurrenceDate?:string;canCompleteOwn?:boolean;canCompleteInspection?:boolean;availableAddress?:boolean;street?:string;city?:string;assignedEntrances?:ReturnType<typeof import("./job-entrances.mjs").selectedEntranceInfo>;assignedTerritoryAccess?:ReturnType<typeof import("./job-entrances.mjs").territoryAccessInfo>;assignedWaterLocation?:string;assignedToolLocation?:string};
export type CoreSchedule={id:string;address_id:string;person_id:string;recurrence:"once"|"weekly"|"biweekly"|"monthly";service_types:("laiptine"|"teritorija"|"kita")[];stair_days:number[];yard_days:number[];stair_entrance_numbers?:number[];single_date:string|null;start_date:string;start_time:string|null;travel_mode:"self"|"public"|"company";company_pass:boolean;pass_valid_until:string|null;notes:string;active:boolean;updated_at:string;created_at:string};
export type CoreOverview={ok:true;date:string;jobs?:{id:string;date:string;type:string;status:"laukia"|"atlikta";priority?:string;street?:string;city?:string;worker?:string;assignedPersonId?:string;managerId?:string;adminResponsible?:boolean}[];summary:{all:number;done:number;pending:number;overdue:number}};
type Data={people:CorePerson[];addresses:CoreAddress[];jobs:CoreJob[];recruitmentLinks:RecruitmentLink[];schedules:CoreSchedule[];overview?:CoreOverview;analytics?:{addresses:CoreAddress[];jobs:CoreJob[];people:CorePerson[]};analyticsError?:boolean};
type Command={action:string;id?:string;expectedUpdatedAt?:string;data?:unknown;[key:string]:unknown};
type State={data:Data;fastBusy:boolean;recordPending:(kind:string,id:string)=>boolean;recordHidden:(kind:string,id:string)=>boolean;jobPending:(id:string)=>boolean;mutateJobOutcome:(job:CoreJob,command:Command,onQueued?:()=>void)=>Promise<any>;busy:boolean;foregroundBusy:boolean;refresh:()=>void;refreshWorkerCompletion:(confirmed?:{id:string;status:"atlikta";updatedAt:string;completedAt:string},expectedUpdatedAt?:string)=>boolean;mutate:(kind:string,command:Command,onConfirmed?:(result:any)=>void,onQueued?:()=>void)=>Promise<any>;fillSchedules:(today:string,offset?:number)=>Promise<{processed:number;generated:number;remaining:number;nextOffset:number|null}>};
export type ScheduleWarning={id:string;addressId?:string;title:string;description:string};
type ProviderState=Omit<State,"data">&{runInventoryAction:(run:(signal:AbortSignal)=>Promise<void>,onQueued?:()=>void)=>Promise<void>;inventoryRevision:number;routeMemory:ReturnType<typeof createSessionRouteMemory>;data:Data|null;readParts:Partial<Data>;scheduleNotice:string;scheduleWarnings:ScheduleWarning[];error:string;retry:()=>void;refreshIfStale:()=>void};
const Ctx=createContext<ProviderState|null>(null);
export function useOptionalCoreData(){return useContext(Ctx);}
export function useSessionRouteMemory(){const ctx=useContext(Ctx);if(!ctx)throw Error("CORE_DATA_REQUIRED");return ctx.routeMemory;}
export function useCoreData():State{const ctx=useContext(Ctx);if(!ctx?.data)throw Error("CORE_DATA_REQUIRED");return {...ctx,data:ctx.data};}
const EMPTY_CORE_SHELL:Data={people:[],addresses:[],jobs:[],recruitmentLinks:[],schedules:[]};
export function useCoreShell(progressive=false){const ctx=useContext(Ctx);useEffect(()=>{ctx?.refreshIfStale()},[]);if(!ctx)throw Error("CORE_DATA_REQUIRED");const ready=!!ctx.data;return {...ctx,ready,data:ctx.data??(progressive?{...EMPTY_CORE_SHELL,...ctx.readParts}:EMPTY_CORE_SHELL),busy:!ready||ctx.busy,foregroundBusy:!ready||ctx.foregroundBusy,mutate:ready?ctx.mutate:async()=>{throw Error("CORE_DATA_REQUIRED")}};}
export function CoreShellStatus({required}:{required?:readonly (keyof Data)[]}={}){const ctx=useContext(Ctx);if(!ctx||!ctx.error&&(ctx.data||required&&hasVerifiedParts(ctx.readParts,required)))return null;return ctx.error?<p role="alert" className="my-3 rounded-lg border bg-card p-3 text-sm text-muted-foreground">{ctx.error}<Button variant="ghost" size="sm" onClick={ctx.retry}>Atnaujinti</Button></p>:<LoadingIndicator compact/>;}
class ApiError extends Error{constructor(public status:number,public code:string){super(code);}}
async function api(path:string,signal:AbortSignal,command?:Command,session?:ReturnType<typeof useWorkspace>["session"]){
 const controller=new AbortController(),abort=()=>controller.abort();
 if(signal.aborted)controller.abort();else signal.addEventListener("abort",abort,{once:true});
 const timer=setTimeout(abort,command?.action==="purge"?90000:20000);
 try{
 let previousRemaining=51;
 for(let pass=0;pass<11;pass++){
 const r=await fetch(path,{method:command?"POST":"GET",headers:{...(command?{"content-type":"application/json"}:{}),...(session?{"x-sa-core-session":coreSessionHeader(session)}:{})},...(command?{body:JSON.stringify(command)}:{}),signal:controller.signal,credentials:"same-origin",cache:"no-store",redirect:"error",referrerPolicy:command&&path==="/api/workspace/jobs"?"strict-origin":"no-referrer"});
 if(r.status===401){location.replace(loginRedirectForNotification(location.hash));throw new ApiError(401,"LOGIN_REQUIRED");}
 let value;try{value=await r.json();}catch{throw new ApiError(r.status,"CORE_RESPONSE_INVALID");}
 if(!r.ok||value?.ok!==true)throw new ApiError(r.status,typeof value?.code==="string"?value.code:"CORE_REQUEST_FAILED");
 if(path==="/api/workspace/jobs"&&command?.action==="purge"&&Object.hasOwn(value,"purgeRemaining")){const n=value.purgeRemaining;if(value.id!==command.id||!Number.isInteger(n)||n<1||n>=previousRemaining||n>45)throw new ApiError(409,"CORE_PURGE_UNCONFIRMED");previousRemaining=n;continue;}
 return value;
 }
 throw new ApiError(409,"CORE_PURGE_UNCONFIRMED");
 }finally{clearTimeout(timer);signal.removeEventListener("abort",abort);}
}
type ReadOptions={path:()=>string;onPart:(kind:keyof Data,value:Data[keyof Data])=>void};
async function readAll(signal:AbortSignal,session:ReturnType<typeof useWorkspace>["session"],previous?:Data,only?:readonly string[],options?:ReadOptions):Promise<Data>{
 // First collection has priority; subsequent independent collections run in bounded pairs. Never broaden scope or skip page validation.
 // A complete read-only collection may be published early. Mutations still require the full snapshot.
 const result:Record<string,unknown>=previous&&only?{...previous}:Object.fromEntries(COLLECTIONS.map(k=>[k,[]]));
 let pending=applicationReadPlan(session).filter(({kind})=>!only||only.includes(kind));
 if((!only||only.includes("overview"))&&applicationView(session,"overview"))pending=[...pending,{kind:"overview",module:null}];
 let first=true;
 while(pending.length){
  if(signal.aborted)throw Error("CORE_READ_ABORTED");
  const ordered=options?prioritizeCoreReads(pending,options.path()):pending;
  const width=first?1:2;first=false;
  const group=ordered.slice(0,width);pending=ordered.slice(width);
  const outcomes=await Promise.allSettled(group.map(async({kind,module})=>{
  if(kind==="overview"){
   const value=await api(session.role==="admin"?"/api/workspace/overview":"/api/workspace/scoped?collection=overview&module=overview",signal,undefined,session);
   if(typeof value.date!=="string"||!value.summary||!["all","done","pending","overdue"].every(k=>Number.isSafeInteger(value.summary[k])&&value.summary[k]>=0)||value.jobs!==undefined&&!Array.isArray(value.jobs))throw Error("OVERVIEW_DATA_INVALID");
   result.overview=value;
  }else result[kind]=await collectPages(kind,(k,after)=>{
   const p=new URLSearchParams({collection:k});if(after!==null)p.set("after",after);
   if(module){p.set("module",module);p.set("presentation","shared");}
   return api((module?"/api/workspace/scoped?":"/api/workspace/collection?")+p.toString(),signal,undefined,session);
  });
  if(signal.aborted)throw Error("CORE_READ_ABORTED");
  options?.onPart(kind as keyof Data,result[kind] as Data[keyof Data]);
  }));
  const failures=outcomes.filter((r):r is PromiseRejectedResult=>r.status==="rejected");
  if(failures.length)throw (failures.find(r=>r.reason instanceof ApiError&&[401,403].includes(r.reason.status))??failures[0]).reason;
 }
 return result as Data;
}
// Dedicated least-privilege projection, requested only while the report is open.
export async function readScopedAnalytics(signal:AbortSignal,session:ReturnType<typeof useWorkspace>["session"]):Promise<NonNullable<Data["analytics"]>>{
 if(session.role==="admin"||!applicationView(session,"analytics"))throw Error("ANALYTICS_SCOPE_DENIED");
 const source:Record<string,unknown>={};
 for(const kind of ["addresses","jobs","people"])source[kind]=await collectPages(kind,(k,after)=>api("/api/workspace/scoped?"+new URLSearchParams({collection:k,module:"analytics",...(after?{after}:{})}).toString(),signal,undefined,session));
 return source as NonNullable<Data["analytics"]>;
}
const writePath:Record<string,string>={people:"people",addresses:"addresses",jobs:"jobs",recruitmentLinks:"recruitment",schedules:"schedules"};
function CorePending({error,retry,embedded=false}:{error?:string;retry?:()=>void;embedded?:boolean}){
 const path=useRouterState({select:r=>r.location.pathname});
 const extra:Record<string,string>={"/tabelis":"Tabelis","/paskyru-valdymas":"Paskyrų valdymas","/skelbimai":"Skelbimai","/archyvas":"Personalo archyvas","/siuksliadeze":"Šiukšliadėžė"};
 const title=extra[path]??SA_MODULES.find(m=>m.path===path||m.path!=="/"&&path.startsWith(m.path+"/"))?.name??"Programėlė";
 return <section>{!embedded&&<PageHeader title={title}/>}{error?<div className="card-surface p-5 space-y-3"><p role="alert">{error}</p><Button variant="outline" onClick={retry}>Bandyti dar kartą</Button></div>:<LoadingIndicator compact/>}</section>;
}
export function useCoreOverview(){
 const ctx=useContext(Ctx);
 useEffect(()=>{ctx?.refreshIfStale();},[]);
 return {overview:ctx?.data?.overview??ctx?.readParts.overview,people:ctx?.data?.people??ctx?.readParts.people??[],error:ctx?.error??"Programėlės duomenys neprieinami.",retry:ctx?.retry};
}
// Read-only views get exactly the completed collections they declared, never empty substitutes.
export function CoreReadGate<K extends keyof Data>({required,children,embedded=false}:{required:readonly K[];children:(data:Pick<Data,K>)=>ReactNode;embedded?:boolean}){
 const ctx=useContext(Ctx);
 useEffect(()=>{ctx?.refreshIfStale();},[]);
 const source=ctx?.data??ctx?.readParts;
 if(!ctx||!source||!hasVerifiedParts(source,required))return <CorePending embedded={embedded} error={ctx?ctx.error:"Programėlės duomenys neprieinami."} retry={ctx?.retry}/>;
 const selected=Object.fromEntries(required.map(k=>[k,source[k]])) as Pick<Data,K>;
 return <>{ctx.error&&<p role="status" className="mb-2 text-xs text-muted-foreground">{ctx.error} <button type="button" className="underline" onClick={ctx.retry}>Atnaujinti</button></p>}{children(selected)}</>;
}
export function CoreDataGate({children,embedded=false}:{children:ReactNode;embedded?:boolean}){
 const {session}=useWorkspace(),ctx=useContext(Ctx);
 // Keep one verified in-memory application snapshot across routes, never across sessions or grants.
 useEffect(()=>{ctx?.refreshIfStale();},[]);
 if(!ctx)return <section className="card-surface p-5" role="alert">Programėlės duomenys neprieinami.</section>;
 if(!ctx.data)return <CorePending embedded={embedded} error={ctx.error} retry={ctx.retry}/>;
 return <>{ctx.error&&<p role="status" className="mb-2 text-xs text-muted-foreground">{ctx.error} <button type="button" className="underline" onClick={ctx.retry}>Atnaujinti</button></p>}{children}</>;
}
export function CoreDataProvider({children}:{children:ReactNode}){
 const {session}=useWorkspace();
 return <ApplicationCoreDataProvider key={applicationSessionKey(session)}>{children}</ApplicationCoreDataProvider>;
}
function ApplicationCoreDataProvider({children}:{children:ReactNode}){
 const {session}=useWorkspace();
 const path=useRouterState({select:r=>r.location.pathname}),routeRef=useRef(path);routeRef.current=path;
 const [readParts,setReadParts]=useState<Partial<Data>>({});
 const [routeMemory]=useState(createSessionRouteMemory);
 useEffect(()=>{const changed=()=>routeMemory.dropPrefixes(["photos:","inventory-media:"]);window.addEventListener("sa-photos-changed",changed);return()=>window.removeEventListener("sa-photos-changed",changed);},[routeMemory]);
 const [data,renderData]=useState<Data|null>(null),dataRef=useRef<Data|null>(null);
 const setData=(next:Data|null|((old:Data|null)=>Data|null))=>{const value=typeof next==="function"?next(dataRef.current):next;dataRef.current=value;renderData(value);};
 const [busy,setBusy]=useState(false),[foregroundBusy,setForegroundBusy]=useState(false),[error,setError]=useState("");
 const epoch=useRef(0),lock=useRef(false),controller=useRef<AbortController|null>(null),loadedAt=useRef(0);
 const reader=useRef<AbortController|null>(null),readerMode=useRef<"full"|"overview"|null>(null),overviewAt=useRef(0),readSequence=useRef(0),backgroundFill=useRef<Promise<unknown>|null>(null);
 const cancelRead=()=>{++readSequence.current;reader.current?.abort();reader.current=null;readerMode.current=null;};
 const waitForBackgroundFill=async()=>{if(backgroundFill.current){lastInteraction.current=Date.now();await backgroundFill.current;}};
 const [queuedCount,setQueuedCount]=useState(0),[operationNotice,setOperationNotice]=useState(""),[inventoryRevision,setInventoryRevision]=useState(0);
 useEffect(()=>{if(queuedCount>0||!["Veiksmas patvirtintas.","Inventoriaus veiksmas patvirtintas."].includes(operationNotice))return;const timer=setTimeout(()=>setOperationNotice(old=>old===operationNotice?"":old),5000);return()=>clearTimeout(timer)},[queuedCount,operationNotice]);
 useEffect(()=>{if(queuedCount>0||operationNotice!=="Darbas atliktas.")return;const timer=setTimeout(()=>setOperationNotice(old=>old==="Darbas atliktas."?"":old),1000);return()=>clearTimeout(timer)},[queuedCount,operationNotice]);
 const queueRef=useRef<ReturnType<typeof createBackgroundQueue>|null>(null);
 if(!queueRef.current)queueRef.current=createBackgroundQueue({onChange:setQueuedCount});
 const queue=queueRef.current;
 const [hiddenPending,setHiddenPending]=useState<Set<string>>(new Set());
 const [optimistic,setOptimistic]=useState<Map<string,CoreJob>>(new Map());
 const [fastBusy,setFastBusy]=useState(false);
 const autoKey=useRef(""),autoFailureKey=useRef(""),autoRunning=useRef(false),lastWake=useRef(0),[tick,setTick]=useState(0),[scheduleFailure,setScheduleFailure]=useState<{code:string;recovered:boolean}|null>(null);
 const scheduleWarning=scheduleFailure?scheduleFailureMessage(scheduleFailure.code,scheduleFailure.recovered):"";
 const serviceConflicts=session.role==="admin"&&data?partitionAutomaticServiceConflicts(fillPlan(data.schedules,data.addresses,data.people,todayISO()),data).conflicts:[];
 const scheduleWarnings:ScheduleWarning[]=serviceConflicts.map(c=>{
  const rule=data?.schedules.find(r=>r.id===c.id),person=data?.people.find(p=>p.id===rule?.person_id),address=data?.addresses.find(a=>a.id===c.addressId);
  const label=(t:string)=>t==="laiptine"?"Laiptinių valymas":t==="teritorija"?"Teritorijos valymas":"Laiptinės ir teritorija";
  return {id:c.id,addressId:c.addressId,title:c.street,description:[person?.name,"Grafikas: "+(rule?.service_types.map(label).join(", ")??"—"),"Adreso tipas: "+label(address?.type??""),"Nesuderintas grafikas automatiškai nepildomas."].filter(Boolean).join(" · ")};
 });
 if(scheduleFailure?.recovered)scheduleWarnings.push({id:"schedule-recovery",title:"Grafikų papildymas",description:"Ne visų grafikų papildymas patvirtintas. Patikrinkite grafiką prieš kartodami."});
 const scheduleNotice=scheduleWarnings.length?"Patikrinkite valymo tipą ir grafiką. Kiti suderinti grafikai lieka aktyvūs.":"";
 const lastInteraction=useRef(Date.now()),autoDone=useRef(new Set<string>()),autoDay=useRef("");
 const editing=()=>Boolean(document.querySelector('[role="dialog"],[role="alertdialog"],[aria-modal="true"],[data-sa-editing="true"]'))||Boolean(document.activeElement?.matches("input,textarea,select,[contenteditable=true]"));
 const pauseAuto=()=>queue.size>0||document.visibilityState!=="visible"||editing()||Date.now()-lastInteraction.current<15000||pendingPhotos()>0;
 useEffect(()=>{const mark=()=>{lastInteraction.current=Date.now();};document.addEventListener("pointerdown",mark,true);document.addEventListener("keydown",mark,true);document.addEventListener("input",mark,true);return()=>{document.removeEventListener("pointerdown",mark,true);document.removeEventListener("keydown",mark,true);document.removeEventListener("input",mark,true);};},[]);
 const readSnapshot=()=>{
  const mode=coreReadMode(session,routeRef.current);
  if(mode==="none"||lock.current||reader.current)return;
  const current=epoch.current,seq=++readSequence.current,c=new AbortController(),started=performance.now();reader.current=c;readerMode.current=mode;setError("");
  const valid=()=>current===epoch.current&&seq===readSequence.current&&!c.signal.aborted;
  void readAll(c.signal,session,undefined,mode==="overview"?["overview",...(applicationView(session,"people")?["people"]:[])]:undefined,{path:()=>routeRef.current,onPart:(kind,value)=>{if(!data&&valid())setReadParts(old=>({...old,[kind]:value}));}}).then(d=>{if(valid()){
   routeMemory.recordTiming("core:"+routeRef.current,"core-read",performance.now()-started);
   if(d.overview)overviewAt.current=Date.now();
   if(mode==="full"){loadedAt.current=Date.now();setData(d);setReadParts({});setScheduleFailure(old=>old&&!old.recovered?{...old,recovered:true}:old); }
   else{setData(old=>old?{...old,overview:d.overview,...(applicationView(session,"people")?{people:d.people}:{})}:old);setReadParts(d.overview?{overview:d.overview,...(applicationView(session,"people")?{people:d.people}:{})}:{});}
  }}).catch(e=>{if(valid()){if(e instanceof ApiError&&[401,403].includes(e.status)){setReadParts({});setData(null);}setError(loadedAt.current?"Naujausių duomenų patvirtinti nepavyko. Rodomi paskutiniai patvirtinti duomenys.":"Nepavyko įkelti duomenų. Atnaujinkite.");}}).finally(()=>{if(reader.current===c){reader.current=null;readerMode.current=null;}});
 };
 useEffect(()=>{++epoch.current;readSnapshot();return()=>{++epoch.current;routeMemory.clear();cancelRead();controller.current?.abort();queue.close();lock.current=false;};},[]);
 useEffect(()=>{const warn=(e:BeforeUnloadEvent)=>{if(queue.size){e.preventDefault();e.returnValue="";}};window.addEventListener("beforeunload",warn);return()=>window.removeEventListener("beforeunload",warn);},[queue]);
 // Entering an editing/core route must obtain the original complete snapshot.
 // A lightweight overview must never be treated as that snapshot.
 useEffect(()=>{
  const mode=coreReadMode(session,path);
  const cancelled=cancelCoreReadForRoute(mode,readerMode.current);
  if(cancelled){cancelRead();setReadParts({});}
  if(mode==="full"&&!data)readSnapshot();
  else if(mode==="overview"&&(!data?.overview&&(cancelled||!readParts.overview)||Date.now()-Math.max(overviewAt.current,loadedAt.current)>=15000))readSnapshot();
 },[path]);
 // The provider outlives route components. Commands are accepted immediately, but the
 // server response, scoped readback and optimistic overlay never become a permission grant.
 function enqueueMutation(kind:string,command:Command,onConfirmed?:(result:any)=>void,onQueued?:()=>void,preview?:CoreJob){
  if(!dataRef.current||pendingPhotos()||!Object.hasOwn(writePath,kind)||lock.current&&!queue.size&&!backgroundFill.current)return Promise.reject(Error("CORE_BUSY"));
  command=JSON.parse(JSON.stringify(command));
  const current=epoch.current,key=coreActionKey(kind,command),release=holdUpdate();
  lastInteraction.current=Date.now();
  let accepted=false;const hide=hideWhilePending(kind,command);
  const task=queue.enqueue(key,async()=>{
   let c:AbortController|null=null,acknowledged=false,result:any;
   try{
    await waitForBackgroundFill();
    if(current!==epoch.current||!dataRef.current||pendingPhotos()||lock.current)throw Error("CORE_REVIEW_REQUIRED");
    cancelRead();setReadParts({});c=new AbortController();controller.current=c;lock.current=true;
    result=confirmMutation(kind,command,await api("/api/workspace/"+writePath[kind],c.signal,command,session));acknowledged=true;
    if(current!==epoch.current||c.signal.aborted)throw Error("CORE_SESSION_CHANGED");
    routeMemory.clear();
    if(preview){
     const item=result.item;
     const before=dataRef.current?.jobs.find(j=>j.id===command.id);
     if(!before||!confirmJobOutcome(before,command,item)){acknowledged=false;throw Error("CORE_RESPONSE_INVALID");}
     overviewAt.current=0;
     setData(d=>d?{...d,overview:undefined,jobs:d.jobs.map(old=>old.id===command.id?{...old,...item,completedAt:item.completedAt,...(item.status!=="laukia"?{canCompleteOwn:false,canCompleteInspection:false,assignedEntrances:undefined,assignedTerritoryAccess:undefined,assignedWaterLocation:undefined,assignedToolLocation:undefined}:{}),scheduleId:old.scheduleId,scheduleService:old.scheduleService,occurrenceDate:old.occurrenceDate}:old)}:d);
    }
    if(onConfirmed){try{onConfirmed(result);}catch{/* A UI callback cannot invalidate a verified server write. */}}
    // Fast job outcomes use existing exact verified server readback. Other operations
    // reconcile only their proven dependent collections; unknown/complex paths read all.
    if(!preview){
     const scope=mutationReadScope(kind,command.action),updated=await readAll(c.signal,session,dataRef.current??undefined,scope??undefined,{path:()=>routeRef.current,onPart:()=>{}});
     if(current!==epoch.current||c.signal.aborted)throw Error("CORE_SESSION_CHANGED");
     if(!scope)loadedAt.current=Date.now();if(!scope||scope.includes("overview"))overviewAt.current=Date.now();setData(updated);
    }
    setOperationNotice(old=>old.includes("nepatvirtint")||old.includes("neatliktas")?old:kind==="jobs"&&command.action==="status"&&command.status==="atlikta"?"Darbas atliktas.":"Veiksmas patvirtintas.");
    return result;
   }catch(e){
    if(current===epoch.current&&!c?.signal.aborted){
     const definite=!acknowledged&&e instanceof ApiError&&isDefiniteCoreRejection(e.status,e.code);
     if(!definite){
      queue.halt();setReadParts({});setData(null);loadedAt.current=0;
      setError(acknowledged?"Pakeitimas išsaugotas, bet naujausi duomenys nepatvirtinti. Atnaujinkite. Nekartokite įrašymo.":"Įrašymo rezultatas nepatvirtintas. Patikrinkite duomenis prieš kartodami veiksmą.");
     }
     if(definite&&e instanceof ApiError&&[404,409].includes(e.status)&&c){try{const updated=await readAll(c.signal,session,dataRef.current??undefined,mutationReadScope(kind,command.action)??undefined);if(current===epoch.current&&!c.signal.aborted)setData(updated);}catch{if(current===epoch.current&&!c.signal.aborted){queue.halt();setData(null);setReadParts({});loadedAt.current=0;setError("Konfliktas. Atnaujinkite duomenis prieš kartodami veiksmą.");}}}
     setOperationNotice(definite&&kind==="schedules"&&command.scope==="assignment"?assignmentError(e):definite?"Veiksmas nepatvirtintas. Patikrinkite įrašo būseną"+(e instanceof ApiError&&/^[A-Z_]{1,70}$/.test(e.code)?" ("+e.code+")":"")+".":acknowledged?"Įrašyta, tačiau reikia atnaujinti duomenis.":"Veiksmas nepatvirtintas. Automatiškai nekartojamas.");
    }
    // Preserve the original caller contract: a confirmed write is not reported as failed solely by refresh.
    if(acknowledged&&current===epoch.current&&!c?.signal.aborted)return result;
    throw e;
   }finally{if(current===epoch.current&&c&&controller.current===c){controller.current=null;lock.current=false;}}
  },()=>{accepted=true;if(hide)setHiddenPending(old=>new Set(old).add(key));setOperationNotice(old=>queue.size===1?"":old);if(preview){setOptimistic(old=>new Map(old).set(preview.id,preview));setFastBusy(true);}onQueued?.();});
  return task.finally(()=>{release();if(accepted&&current===epoch.current&&hide)setHiddenPending(old=>{const next=new Set(old);next.delete(key);return next;});if(accepted&&current===epoch.current&&preview){setOptimistic(old=>{const next=new Map(old);next.delete(preview.id);return next;});setFastBusy(false);}});
 }
 async function mutateJobOutcome(job:CoreJob,command:Command,onQueued?:()=>void){
  if(!dataRef.current||command.id!==job.id||command.expectedUpdatedAt!==job.updatedAt||queue.has("jobs:"+job.id))throw Error("CORE_BUSY");
  const confirmed=dataRef.current.jobs.find(j=>j.id===job.id);
  if(!confirmed||confirmed.updatedAt!==job.updatedAt)throw Error("CORE_CONFLICT");
  const preview=predictJobOutcome(confirmed,command,new Date().toISOString()) as CoreJob;
  return enqueueMutation("jobs",command,undefined,onQueued,preview);
 }
 async function mutate(kind:string,command:Command,onConfirmed?:(result:any)=>void,onQueued?:()=>void){
  return enqueueMutation(kind,command,onConfirmed,onQueued);
 }
 // Inventory uses the same session-owned queue, but not the core D1 readback.
 // Every individual inventory request retains its existing server authorization and revision guard.
 function runInventoryAction(run:(signal:AbortSignal)=>Promise<void>,onQueued?:()=>void){
  if(pendingPhotos()||lock.current&&!queue.size&&!backgroundFill.current)return Promise.reject(Error("CORE_BUSY"));
  const current=epoch.current,release=holdUpdate();lastInteraction.current=Date.now();
  return queue.enqueue("inventory:operation",async()=>{
   let c:AbortController|null=null;
   try{
    await waitForBackgroundFill();
    if(current!==epoch.current||lock.current||pendingPhotos())throw Error("CORE_REVIEW_REQUIRED");
    c=new AbortController();controller.current=c;lock.current=true;
    await run(c.signal);
    if(current!==epoch.current||c.signal.aborted)throw Error("CORE_SESSION_CHANGED");
    setOperationNotice(old=>old.includes("nepatvirtint")||old.includes("neatliktas")?old:"Inventoriaus veiksmas patvirtintas.");
   }catch(e){if(current===epoch.current&&!c?.signal.aborted)setOperationNotice("Inventoriaus veiksmas nepatvirtintas. Patikrinkite sąrašą.");throw e;}
   finally{if(current===epoch.current){if(c&&controller.current===c){controller.current=null;lock.current=false;}routeMemory.dropPrefixes(["inventory:","inventory-media:"]);setInventoryRevision(v=>v+1);}}
  },()=>{setOperationNotice(old=>queue.size===1?"":old);onQueued?.();}).finally(release);
 }
 async function fillSchedules(today:string,offset=0,automatic=false){
  if(lock.current||queue.size||!data||!Number.isInteger(offset)||offset<0)throw Error("CORE_BUSY");
  const allCommands=fillPlan(data.schedules,data.addresses,data.people,today);if(autoDay.current!==today){autoDone.current.clear();autoDay.current=today;}
  const keyOf=(c:{id:string;expectedUpdatedAt:string})=>fillDependencyKey(c,data);
  const eligible=automatic?partitionAutomaticServiceConflicts(allCommands,data).eligible:allCommands;
  const commands=automatic?missingAutomaticFills(eligible.filter(c=>!autoDone.current.has(keyOf(c))),data,today):allCommands;const release=holdUpdate();
  const attemptKey=scheduleFillKey(today,allCommands,data);
  if(automatic&&!commands.length){autoKey.current=attemptKey;autoFailureKey.current="";setScheduleFailure(null);release();return {processed:0,generated:0,remaining:0,nextOffset:null};}
  cancelRead();setReadParts({});const current=epoch.current,c=new AbortController();controller.current=c;lock.current=true;if(!automatic){setBusy(true);setForegroundBusy(true);}
  try{
   const result=await runAllFill(commands.slice(offset),command=>api("/api/workspace/schedules",c.signal,command,session),c.signal,runFill,automatic?pauseAuto:undefined);
   for(const command of commands.slice(offset,offset+result.processed))autoDone.current.add(keyOf(command));
   const updated=result.generated>0||!automatic?await readAll(c.signal,session,data,["jobs","addresses","schedules","overview"]):data;
   if(current===epoch.current&&!c.signal.aborted){if(result.generated>0||!automatic){setData(updated);}if(!result.remaining){autoFailureKey.current="";setScheduleFailure(null);if(automatic||offset===0)autoKey.current=scheduleFillKey(today,fillPlan(updated.schedules,updated.addresses,updated.people,today),updated);}}
   return {...result,nextOffset:result.remaining?offset+result.processed:null};
  }catch(e){if(current===epoch.current&&!c.signal.aborted){
    // Keep the verified calendar while reconciling; all core mutations still wait on the write lock.
    // No implicit POST retry after a partial or uncertain fill. A changed plan can be considered only after a fresh read.
    autoFailureKey.current=attemptKey;autoKey.current="";autoDone.current.clear();setError("");setBusy(true);setForegroundBusy(true);
    const code=scheduleFailureCode(e);
    const recovered=await recoverScheduleFill(()=>readAll(c.signal,session));
    if(current===epoch.current&&!c.signal.aborted){
     if(recovered.ok&&recovered.data){loadedAt.current=Date.now();setData(recovered.data);}
     else{setData(null);loadedAt.current=0;}
     setScheduleFailure({code,recovered:recovered.ok});
    }
   }throw e;}
  finally{release();if(current===epoch.current){lock.current=false;setBusy(false);setForegroundBusy(false);}}
 }
 const retryLoad=()=>{if(applicationBackgroundReadAllowed({hasSnapshot:!!data,writeBusy:lock.current||queue.size>0,readBusy:!!reader.current,held:updateHeld(),editing:editing(),pending:pendingPhotos()>0}))readSnapshot();};
 // A verified, user-initiated worker completion must read back even while its dialog is open.
 // Do not change the automatic background-read guard or bypass other active writes/uploads.
 const completionReadPending=useRef(false);
 const refreshWorkerCompletion:State["refreshWorkerCompletion"]=(confirmed,expectedUpdatedAt)=>{
  const snapshot=dataRef.current;if(!snapshot)return false;
  // Only an exact server-confirmed result can update the displayed status. The
  // next authoritative read supplies history and accounting, without inventing fields.
  const existing=confirmed?snapshot.jobs.find(j=>j.id===confirmed.id):undefined;
  const safe=!lock.current&&!queue.size&&!pendingPhotos();
  let applied=false;
  if(safe&&confirmed&&existing&&confirmed.status==="atlikta"&&confirmed.completedAt===confirmed.updatedAt&&Number.isFinite(Date.parse(confirmed.updatedAt))&&existing.updatedAt===expectedUpdatedAt&&existing.status==="laukia"&&Date.parse(confirmed.updatedAt)>Date.parse(existing.updatedAt)){
   cancelRead();routeMemory.clear();
   setData(old=>old?{...old,jobs:old.jobs.map(j=>j.id===confirmed.id?{...j,status:"atlikta" as const,updatedAt:confirmed.updatedAt,completedAt:confirmed.completedAt,inspection:undefined,canCompleteOwn:false,canCompleteInspection:false}:j)}:old);
   applied=true;
  }else if(existing&&confirmed&&existing.status==="atlikta"&&existing.updatedAt===confirmed.updatedAt&&existing.completedAt===confirmed.completedAt)applied=true;
  completionReadPending.current=true;
  if(safe){completionReadPending.current=false;cancelRead();readSnapshot();}
  return applied;
 };
 useEffect(()=>{if(completionReadPending.current&&dataRef.current&&!lock.current&&!queue.size&&!pendingPhotos()){completionReadPending.current=false;cancelRead();readSnapshot();}},[busy,queuedCount,tick]);
 const latestRetry=useRef(retryLoad);latestRetry.current=retryLoad;
 // A foreground admin session maintains rolling schedules; no new background services.
 useEffect(()=>{const wake=()=>{if(document.visibilityState!=="visible")return;if(Date.now()-lastWake.current>=60000&&!lock.current&&!updateHeld()&&!pendingPhotos()&&!document.querySelector('[role="dialog"],[aria-modal="true"],[data-sa-editing="true"]')&&!document.activeElement?.matches("input,textarea,select,[contenteditable=true]")){lastWake.current=Date.now();const mode=coreReadMode(session,routeRef.current),at=mode==="overview"?Math.max(overviewAt.current,loadedAt.current):loadedAt.current;if(mode!=="none"&&(!at||Date.now()-at>=15000))latestRetry.current();}setTick(n=>n+1);};const timer=setInterval(()=>{if(document.visibilityState==="visible"){const mode=coreReadMode(session,routeRef.current);if(mode!=="none"){const at=mode==="overview"?Math.max(overviewAt.current,loadedAt.current):loadedAt.current;if(!at)wake();else setTick(n=>n+1);}}},30000);window.addEventListener("focus",wake);document.addEventListener("visibilitychange",wake);return()=>{clearInterval(timer);window.removeEventListener("focus",wake);document.removeEventListener("visibilitychange",wake);};},[]);
 useEffect(()=>{if(session.role!=="admin"||!data||busy||queue.size||lock.current||reader.current||autoRunning.current||updateHeld()||pauseAuto())return;const today=todayISO(),commands=fillPlan(data.schedules,data.addresses,data.people,today),key=scheduleFillKey(today,commands,data);if(!mayAutoFill(key,autoKey.current,autoFailureKey.current))return;if(!commands.length){autoKey.current=key;autoFailureKey.current="";setScheduleFailure(null);return;}autoRunning.current=true;const task=fillSchedules(today,0,true);backgroundFill.current=task;void task.catch(()=>{/* CoreDataGate reports an unconfirmed result, not a false success. */}).finally(()=>{autoRunning.current=false;if(backgroundFill.current===task)backgroundFill.current=null;});},[data,busy,tick,queuedCount]);
 const refreshIfStale=()=>{const mode=coreReadMode(session,routeRef.current);const at=mode==="overview"?Math.max(overviewAt.current,loadedAt.current):loadedAt.current;if(mode!=="none"&&!updateHeld()&&shouldRefreshCore(at,Date.now(),lock.current,mode==="overview"?!!(data?.overview??readParts.overview):!!data))retryLoad();};
 // An independent write must not leave the core shell waiting for the next polling tick.
 useEffect(()=>{if(!queuedCount&&!lock.current&&!dataRef.current&&!error&&coreReadMode(session,routeRef.current)!=="none")readSnapshot();},[queuedCount,path]);
 // Pending actions retain their busy marker; only confirmed records feed status counters.
 const presented=data;
 return <Ctx.Provider value={{routeMemory,runInventoryAction,inventoryRevision,data:presented,readParts,busy,fastBusy:fastBusy||optimistic.size>0,recordPending:(kind,id)=>queue.has(kind+":"+id),recordHidden:(kind,id)=>hiddenPending.has(kind+":"+id),jobPending:id=>queue.has("jobs:"+id)||optimistic.has(id),mutateJobOutcome,foregroundBusy,refresh:retryLoad,refreshWorkerCompletion,mutate,fillSchedules,scheduleNotice,scheduleWarnings,error:error||(scheduleFailure&&!scheduleFailure.recovered?scheduleWarning:""),retry:retryLoad,refreshIfStale}}>{children}{(queuedCount>0||operationNotice)&&<div className={"fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-3 z-40 flex max-w-[calc(100vw-1.5rem)] items-center gap-2 rounded-xl border px-3 py-2 text-xs shadow-sm "+(operationNotice==="Darbas atliktas."&&queuedCount===0?"bg-primary text-primary-foreground":"bg-card")} role="status" aria-live="polite">{queuedCount>0?<><span className="size-4 shrink-0 animate-spin rounded-full border-2 border-primary/25 border-t-primary"/><span>Vykdomi veiksmai: {queuedCount}</span></>:<><span>{operationNotice}</span><button type="button" className="rounded px-2 py-1" aria-label="Uždaryti pranešimą" onClick={()=>setOperationNotice("")}>×</button></>}</div>}</Ctx.Provider>;
}
