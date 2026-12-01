import {useEffect,useState} from "react";
import {ClipboardList} from "lucide-react";
import {EmptyState,PageHeader,Stat,Pill} from "@/components/app/ui-bits";
import {Button} from "@/components/ui/button";
import {cn} from "@/lib/utils";
import {fmtLong} from "@/lib/dates";
import {getOverview} from "@/lib/workspace";
const TABS=[{k:"all",l:"Visi"},{k:"laiptine",l:"Laiptinių valymas"},{k:"teritorija",l:"Teritorijų valymas"}] as const;
type Job={id:string;date:string;type:"laiptine"|"teritorija"|"patikrinimas";status:"laukia"|"atlikta";priority:string;street:string;city:string;worker:string};
type Data={ok:true;date:string;jobs:Job[];summary:{all:number;done:number;pending:number;overdue:number}};
export function Dashboard(){
 const [tab,setTab]=useState<(typeof TABS)[number]["k"]>("all"),[data,setData]=useState<Data|null>(null),[error,setError]=useState(false),[revision,setRevision]=useState(0);
 useEffect(()=>{let alive=true;setError(false);setData(null);void getOverview().then(v=>{
  if(!v||v.ok!==true||typeof v.date!=="string"||!Array.isArray(v.jobs)||!v.summary||!["all","done","pending","overdue"].every(k=>Number.isSafeInteger(v.summary[k])&&v.summary[k]>=0))throw Error("DATA_INVALID");
  if(alive)setData(v);
 }).catch(()=>{if(alive)setError(true);});return()=>{alive=false};},[revision]);
 const s=data?.summary,pct=s?.all?Math.round(s.done/s.all*100):0;
 const jobs=data?.jobs.filter(j=>tab==="all"||j.type===tab)||[];
 return <div><PageHeader title="Apžvalga" subtitle={data?fmtLong(data.date):undefined} actions={<Button variant="outline" onClick={()=>setRevision(n=>n+1)}>Atnaujinti</Button>}/>
 <div className="grid grid-cols-2 gap-3 lg:grid-cols-4"><Stat label="Visi šiandien" value={s?.all??"—"}/><Stat label="Atlikti" value={s?.done??"—"} tone="success"/><Stat label="Laukia" value={s?.pending??"—"}/><Stat label="Vėluojantys" value={s?.overdue??"—"} tone="warning"/></div>
 {error?<div className="card-surface mt-3 p-4" role="alert">D1 duomenų patvirtinti nepavyko. Atnaujinkite. Nerodomi nepatvirtinti skaičiai.</div>:!data?<p className="mt-4 text-muted-foreground" role="status">Kraunami D1 duomenys…</p>:<>
 <div className="card-surface mt-3 p-4"><div className="mb-2 flex justify-between text-sm"><span className="font-medium">Dienos progresas</span><span className="text-muted-foreground">{s!.done}/{s!.all} · {pct}%</span></div><progress className="h-2.5 w-full accent-primary" value={pct} max={100} aria-label="Dienos progresas"/></div>
 <div className="mt-6 mb-3 flex gap-1 overflow-x-auto rounded-lg bg-muted p-1" role="tablist">{TABS.map(t=><button key={t.k} role="tab" aria-selected={tab===t.k} onClick={()=>setTab(t.k)} className={cn("flex-1 whitespace-nowrap rounded-md px-3 py-2 text-sm font-medium",tab===t.k?"bg-card shadow-sm":"text-muted-foreground")}>{t.l}</button>)}</div>
 <div className="space-y-2">{jobs.length?jobs.map(j=><article key={j.id} className="card-surface p-4"><div className="font-semibold">{j.street||"Adresas nepasiekiamas"} <span className="text-sm text-muted-foreground">{j.city}</span></div><div className="mt-2 flex flex-wrap gap-2"><Pill tone="primary">{j.type==="laiptine"?"Laiptinių valymas":j.type==="teritorija"?"Teritorijų valymas":"Patikrinimas"}</Pill><Pill tone={j.status==="atlikta"?"success":j.date<data.date?"warning":"neutral"}>{j.status==="atlikta"?"Atlikta":j.date<data.date?"Vėluoja":"Laukia"}</Pill></div><p className="mt-2 text-sm text-muted-foreground">{j.worker||"Nepriskirta"} · {j.date}</p></article>):<EmptyState icon={<ClipboardList className="size-8"/>} title="Šiandien darbų nėra" text="D1 užklausa patvirtinta. Pasirinkite kitą filtrą."/>}</div></>}
 <p className="mt-5 text-xs text-muted-foreground">Migracijos etapas · tik peržiūra. Darbo kūrimas ir originalūs darbo dialogai dar neaktyvuoti.</p></div>;
}
