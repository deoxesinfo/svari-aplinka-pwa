import {SmartSelect} from "@/components/ui/smart-select";
import {dashboardPersonOptions,filterDashboard} from "@/lib/dashboard-person-filter.mjs";
import {useState} from "react";
import {useCoreOverview} from "@/lib/core-data";
import {useWorkspace} from "@/lib/workspace";
import {overviewJobListView} from "@/lib/application-access.mjs";
import {updateHeld,pendingPhotos} from "@/lib/pwa-update-contract.mjs";
import {ClipboardList} from "lucide-react";
import {EmptyState,PageHeader,Stat,Pill,ServiceTypePill} from "@/components/app/ui-bits";
import {cn} from "@/lib/utils";
import {JobIdentity,JobStatusPill,JobWorker,JobDateLine} from "./SharedRecordPresentation";
import {fmtLong} from "@/lib/dates";
import {getOverview} from "@/lib/workspace";
import {LoadingIndicator} from "@/components/app/LoadingIndicator";
const TABS=[{k:"all",l:"Visi"},{k:"laiptine",l:"Laiptinių valymas"},{k:"teritorija",l:"Teritorijų valymas"},{k:"kita",l:"Kiti darbai"}] as const;
type Job={id:string;date:string;type:string;status:"laukia"|"atlikta";priority?:string;street?:string;city?:string;worker?:string};
type Data={ok:true;date:string;jobs:Job[];summary:{all:number;done:number;pending:number;overdue:number}};
type StatusFilter="all"|"done"|"pending"|"overdue";
export function DashboardStats({summary:s,selected="all",onSelect}:{summary?:Data["summary"];selected?:StatusFilter;onSelect?:(v:StatusFilter)=>void}){const entries=[{id:"all",label:"Visi šiandien"},{id:"done",label:"Atlikti",tone:"success"},{id:"pending",label:"Laukia"},{id:"overdue",label:"Vėluojantys",tone:"warning"}] as const;return <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{entries.map(x=>{const stat=<Stat label={x.label} value={s?.[x.id]??"—"} tone={"tone" in x?x.tone:undefined}/>;return onSelect?<button key={x.id} type="button" aria-pressed={selected===x.id} onClick={()=>onSelect(x.id)} className={cn("rounded-xl text-left",selected===x.id&&"ring-2 ring-primary")}>{stat}</button>:<div key={x.id}>{stat}</div>})}</div>;}
export function DashboardProgress({summary:s}:{summary:Data["summary"]}){const pct=s.all?Math.round(s.done/s.all*100):0;return <div className="card-surface mt-3 p-4"><div className="mb-2 flex justify-between text-sm"><span className="font-medium">Dienos progresas</span><span className="text-muted-foreground">{s!.done}/{s!.all} · {pct}%</span></div><progress className="h-2.5 w-full accent-primary" value={pct} max={100} aria-label="Dienos progresas"/></div>;}
export function DashboardJobList({jobs:all,date,status="all"}:{jobs:Job[];date:string;status?:StatusFilter}){const [tab,setTab]=useState<(typeof TABS)[number]["k"]>("all");const jobs=all.filter(j=>(tab==="all"||j.type===tab)&&(status==="all"||status==="done"&&j.status==="atlikta"||status==="pending"&&j.status==="laukia"||status==="overdue"&&j.status==="laukia"&&j.date<date));return <> <div className="mt-6 mb-3 flex gap-1 overflow-x-auto rounded-lg bg-muted p-1" role="tablist">{TABS.map(t=><button key={t.k} role="tab" aria-selected={tab===t.k} onClick={()=>setTab(t.k)} className={cn("flex-1 whitespace-nowrap rounded-md px-3 py-2 text-sm font-medium",tab===t.k?"bg-card shadow-sm":"text-muted-foreground")}>{t.l}</button>)}</div>
 <div className="space-y-2">{jobs.length?jobs.map(j=><article key={j.id} className="card-surface p-4"><JobIdentity street={j.street} city={j.city} done={j.status==="atlikta"}/><div className="mt-2 flex flex-wrap gap-2"><ServiceTypePill type={j.type}/><JobStatusPill status={j.status} overdue={j.date<date}/></div><div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground"><JobWorker worker={j.worker}/><JobDateLine date={j.date}/></div></article>):<EmptyState icon={<ClipboardList className="size-8"/>} title="Šiandien darbų nėra" text="Pasirinkite kitą filtrą."/>}</div></>;}
export function Dashboard(){
 const {overview:source,people,error,retry}=useCoreOverview(),{session}=useWorkspace();const [status,setStatus]=useState<StatusFilter>("all"),[person,setPerson]=useState("");
 const options=dashboardPersonOptions(people,session),selected=options.some(o=>o.id===person)?person:"",overview=filterDashboard(source,selected,options) as typeof source;
 return <div><PageHeader title="Apžvalga" subtitle={overview?fmtLong(overview.date):undefined}/>
 {overviewJobListView(session)&&Array.isArray(overview?.jobs)&&<div className="mb-3"><label className="block text-sm font-medium">Darbuotojas<SmartSelect aria-label="Apžvalga pagal darbuotoją" className="mt-1 min-h-11 w-full rounded-lg border bg-card px-3 py-2" value={selected} onChange={e=>{setPerson(e.target.value);setStatus("all");}}><option value="">Visi darbuotojai</option>{options.map(o=><option key={o.id} value={o.id}>{o.name}</option>)}</SmartSelect></label></div>}
 <DashboardStats summary={overview?.summary} selected={status} onSelect={overviewJobListView(session)&&overview?setStatus:undefined}/>
 {!overview&&(error?<div className="card-surface mt-3 p-4" role="alert">{error} <button type="button" className="underline" onClick={retry}>Bandyti dar kartą</button></div>:<LoadingIndicator compact/>)}
 {overview&&error&&<p role="status" className="mt-2 text-xs text-muted-foreground">{error} <button type="button" className="underline" onClick={retry}>Bandyti dar kartą</button></p>}
 {overview&&<><DashboardProgress summary={overview.summary}/>{overviewJobListView(session)&&Array.isArray(overview.jobs)?<DashboardJobList jobs={overview.jobs} date={overview.date} status={status}/>:<p className="mt-4 text-sm text-muted-foreground">Darbų sąrašui reikia darbų peržiūros teisės arba vadybininko planavimo peržiūros teisės.</p>}</>}
 </div>;
}
