import {createContext,useContext,useEffect,useRef,useState,type ReactNode} from "react";
import {Button} from "@/components/ui/button";
import {useWorkspace} from "./workspace";
import {COLLECTIONS,collectPages,confirmMutation} from "./core-client-contract.mjs";
import type {Person,Address,Job,RecruitmentLink} from "./types";
import {fillPlan,runFill} from "./schedule-fill-contract.mjs";
export type Revisioned<T>=T&{updatedAt:string};
export type CorePerson=Revisioned<Person>;
export type CoreAddress=Revisioned<Address>;
export type CoreJob=Revisioned<Job>&{assignedPersonId?:string;startTime?:string};
export type CoreSchedule={id:string;address_id:string;person_id:string;recurrence:"once"|"weekly";service_types:("laiptine"|"teritorija")[];stair_days:number[];yard_days:number[];single_date:string|null;start_date:string;start_time:string|null;travel_mode:"self"|"public"|"company";company_pass:boolean;pass_valid_until:string|null;notes:string;active:boolean;updated_at:string;created_at:string};
type Data={people:CorePerson[];addresses:CoreAddress[];jobs:CoreJob[];recruitmentLinks:RecruitmentLink[];schedules:CoreSchedule[]};
type Command={action:string;id?:string;expectedUpdatedAt?:string;data?:unknown;[key:string]:unknown};
type State={data:Data;busy:boolean;mutate:(kind:string,command:Command)=>Promise<any>;fillSchedules:(today:string,offset?:number)=>Promise<{processed:number;generated:number;remaining:number;nextOffset:number|null}>};
const Ctx=createContext<State|null>(null);
export function useCoreData(){const ctx=useContext(Ctx);if(!ctx)throw Error("CORE_DATA_REQUIRED");return ctx;}
class ApiError extends Error{constructor(public status:number,public code:string){super(code);}}
async function api(path:string,signal:AbortSignal,command?:Command){
 const controller=new AbortController(),abort=()=>controller.abort();
 if(signal.aborted)controller.abort();else signal.addEventListener("abort",abort,{once:true});
 const timer=setTimeout(abort,20000);
 try{
 const r=await fetch(path,{method:command?"POST":"GET",...(command?{headers:{"content-type":"application/json"},body:JSON.stringify(command)}:{}),signal:controller.signal,credentials:"same-origin",cache:"no-store",redirect:"error",referrerPolicy:"no-referrer"});
 if(r.status===401){location.replace("/");throw new ApiError(401,"LOGIN_REQUIRED");}
 let value;try{value=await r.json();}catch{throw new ApiError(r.status,"CORE_RESPONSE_INVALID");}
 if(!r.ok||value?.ok!==true)throw new ApiError(r.status,typeof value?.code==="string"?value.code:"CORE_REQUEST_FAILED");
 return value;
 }finally{clearTimeout(timer);signal.removeEventListener("abort",abort);}
}
async function readAll(signal:AbortSignal):Promise<Data>{
 // Sequential collection scans keep concurrency and provider load bounded. A partial result is never published.
 const result:Record<string,unknown>={};
 for(const kind of COLLECTIONS)result[kind]=await collectPages(kind,(k,after)=>{
  const p=new URLSearchParams({collection:k});if(after!==null)p.set("after",after);
  return api("/api/workspace/collection?"+p.toString(),signal);
 });
 return result as Data;
}
const writePath:Record<string,string>={people:"people",addresses:"addresses",jobs:"jobs",recruitmentLinks:"recruitment",schedules:"schedules"};
export function CoreDataGate({children}:{children:ReactNode}){
 const {session}=useWorkspace();
 if(session.role!=="admin")return <section className="card-surface p-5" role="alert">Administratoriaus duomenys neprieinami.</section>;
 return <AdminCoreDataGate key={session.organization.id+":"+session.user.id}>{children}</AdminCoreDataGate>;
}
function AdminCoreDataGate({children}:{children:ReactNode}){
 const {session}=useWorkspace();
 const [data,setData]=useState<Data|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(""),[retry,setRetry]=useState(0);
 const epoch=useRef(0),lock=useRef(false),controller=useRef<AbortController|null>(null);
 useEffect(()=>{
  const current=++epoch.current,c=new AbortController();controller.current=c;lock.current=false;setBusy(false);setData(null);setError("");
  void readAll(c.signal).then(d=>{if(current===epoch.current&&!c.signal.aborted)setData(d);}).catch(()=>{if(current===epoch.current&&!c.signal.aborted)setError("Nepavyko patvirtinti visų D1 duomenų. Daliniai duomenys nerodomi.");});
  return()=>{++epoch.current;c.abort();controller.current?.abort();lock.current=false;};
 },[session.organization.id,session.user.id,retry]);
 async function mutate(kind:string,command:Command){
  if(lock.current||!data||!Object.hasOwn(writePath,kind))throw Error("CORE_BUSY");
  const current=epoch.current,c=new AbortController();controller.current=c;lock.current=true;setBusy(true);
  let acknowledged=false;
  try{
   const result=confirmMutation(kind,command,await api("/api/workspace/"+writePath[kind],c.signal,command));acknowledged=true;
   try{const updated=await readAll(c.signal);if(current===epoch.current&&!c.signal.aborted)setData(updated);}
   catch{if(current===epoch.current&&!c.signal.aborted){setData(null);setError("Pakeitimas išsaugotas, bet naujausių D1 duomenų patvirtinti nepavyko. Atnaujinkite. Nekartokite įrašymo.");}}
   return result;
  }catch(e){
   if(current===epoch.current&&!c.signal.aborted&&!(e instanceof ApiError&&[400,409].includes(e.status)&&e.code!=="CORE_RESPONSE_INVALID")){setData(null);setError(acknowledged?"Pakeitimas išsaugotas. Atnaujinkite duomenis.":"Įrašymo rezultatas nepatvirtintas. Patikrinkite D1 duomenis prieš kartodami veiksmą.");}
   throw e;
  }finally{if(current===epoch.current){lock.current=false;setBusy(false);}}
 }
 async function fillSchedules(today:string,offset=0){
  if(lock.current||!data||!Number.isInteger(offset)||offset<0)throw Error("CORE_BUSY");
  const commands=fillPlan(data.schedules,data.addresses,data.people,today);
  const current=epoch.current,c=new AbortController();controller.current=c;lock.current=true;setBusy(true);
  try{
   const result=await runFill(commands.slice(offset),command=>api("/api/workspace/schedules",c.signal,command),c.signal);
   const updated=await readAll(c.signal);
   if(current===epoch.current&&!c.signal.aborted)setData(updated);
   return {...result,nextOffset:result.remaining?offset+result.processed:null};
  }catch(e){if(current===epoch.current&&!c.signal.aborted){setData(null);setError("Grafikų papildymas nevisiškai patvirtintas. Dalis darbų galėjo būti sukurta. Atnaujinkite duomenis; pakartojus esami darbai nedubliuojami.");}throw e;}
  finally{if(current===epoch.current){lock.current=false;setBusy(false);}}
 }
 if(!data)return <section className="card-surface p-5 space-y-3"><p role={error?"alert":"status"}>{error||"Kraunami D1 duomenys…"}</p>{error&&<Button variant="outline" onClick={()=>setRetry(n=>n+1)}>Atnaujinti</Button>}</section>;
 return <Ctx.Provider value={{data,busy,mutate,fillSchedules}}>{children}</Ctx.Provider>;
}
