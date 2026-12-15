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
const TABS=[{k:"all",l:"Visi"},{k:"laiptine",l:"Laiptinių valymas"},{k:"teritorija",l:"Teritorijų valymas"}] as const;
type Job={id:string;date:string;type:string;status:"laukia"|"atlikta";priority?:string;street?:string;city?:string;worker?:string};
type Data={ok:true;date:string;jobs:Job[];summary:{all:number;done:number;pending:number;overdue:number}};
export function DashboardStats({summary:s}:{summary?:Data["summary"]}){return <div className="grid grid-cols-2 gap-3 lg:grid-cols-4"><Stat label="Visi šiandien" value={s?.all??"—"}/><Stat label="Atlikti" value={s?.done??"—"} tone="success"/><Stat label="Laukia" value={s?.pending??"—"}/><Stat label="Vėluojantys" value={s?.overdue??"—"} tone="warning"/></div>;}
export function DashboardProgress({summary:s}:{summary:Data["summary"]}){const pct=s.all?Math.round(s.done/s.all*100):0;return <div className="card-surface mt-3 p-4"><div className="mb-2 flex justify-between text-sm"><span className="font-medium">Dienos progresas</span><span className="text-muted-foreground">{s!.done}/{s!.all} · {pct}%</span></div><progress className="h-2.5 w-full accent-primary" value={pct} max={100} aria-label="Dienos progresas"/></div>;}
export function DashboardJobList({jobs:all,date}:{jobs:Job[];date:string}){const [tab,setTab]=useState<(typeof TABS)[number]["k"]>("all");const jobs=all.filter(j=>tab==="all"||j.type===tab);return <> <div className="mt-6 mb-3 flex gap-1 overflow-x-auto rounded-lg bg-muted p-1" role="tablist">{TABS.map(t=><button key={t.k} role="tab" aria-selected={tab===t.k} onClick={()=>setTab(t.k)} className={cn("flex-1 whitespace-nowrap rounded-md px-3 py-2 text-sm font-medium",tab===t.k?"bg-card shadow-sm":"text-muted-foreground")}>{t.l}</button>)}</div>
 <div className="space-y-2">{jobs.length?jobs.map(j=><article key={j.id} className="card-surface p-4"><JobIdentity street={j.street} city={j.city} done={j.status==="atlikta"}/><div className="mt-2 flex flex-wrap gap-2"><ServiceTypePill type={j.type}/><JobStatusPill status={j.status} overdue={j.date<date}/></div><div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground"><JobWorker worker={j.worker}/><JobDateLine date={j.date}/></div></article>):<EmptyState icon={<ClipboardList className="size-8"/>} title="Šiandien darbų nėra" text="Pasirinkite kitą filtrą."/>}</div></>;}
export function Dashboard(){
 const {overview,error,retry}=useCoreOverview(),{session}=useWorkspace();
 return <div><PageHeader title="Apžvalga" subtitle={overview?fmtLong(overview.date):undefined}/>
 <DashboardStats summary={overview?.summary}/>
 {!overview&&(error?<div className="card-surface mt-3 p-4" role="alert">{error} <button type="button" className="underline" onClick={retry}>Bandyti dar kartą</button></div>:<LoadingIndicator compact/>)}
 {overview&&error&&<p role="status" className="mt-2 text-xs text-muted-foreground">{error} <button type="button" className="underline" onClick={retry}>Bandyti dar kartą</button></p>}
 {overview&&<><DashboardProgress summary={overview.summary}/>{overviewJobListView(session)&&Array.isArray(overview.jobs)?<DashboardJobList jobs={overview.jobs} date={overview.date}/>:<p className="mt-4 text-sm text-muted-foreground">Darbų sąrašui reikia darbų peržiūros teisės arba vadybininko kalendoriaus peržiūros teisės.</p>}</>}
 </div>;
}
