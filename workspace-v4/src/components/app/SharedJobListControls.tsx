import {SmartSelect} from "@/components/ui/smart-select";
import {JOB_TYPE_LABEL} from "@/lib/types";
import {inputCls} from "./ui-bits";
export type JobListView="today"|"done"|"missed"|"cancelled"|"all"|"archive"|"removed";
export type JobDateRange="today"|"yesterday"|"week"|"custom"|"all";
export function JobListControls({dataPending=false,tabs,view,setView,doneRange,setDoneRange,from,setFrom,to,setTo,q,setQ,type,setType,personFilter="",setPersonFilter,personOptions=[]}:{dataPending?:boolean;tabs:{id:JobListView;title:string;count:number}[];view:JobListView;setView:(v:JobListView)=>void;doneRange:JobDateRange;setDoneRange:(v:JobDateRange)=>void;from:string;setFrom:(v:string)=>void;to:string;setTo:(v:string)=>void;q:string;setQ:(v:string)=>void;type:string;setType:(v:string)=>void;personFilter?:string;setPersonFilter?:(v:string)=>void;personOptions?:{id:string;name:string}[]}){return <>
    <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-5" role="tablist" aria-label="Darbų sąrašai">
      {tabs.map(t=><button key={t.id} type="button" role="tab" aria-selected={view===t.id}
        onClick={()=>setView(t.id)}
        className={`min-h-14 rounded-lg border px-1.5 py-2 text-center text-xs font-semibold sm:text-sm ${view===t.id?"border-primary bg-primary text-primary-foreground":"border-input bg-card text-foreground"}`}>
        <span className="block">{t.title}</span><span className="block text-xs font-normal opacity-85">{dataPending?"—":t.count}</span>
      </button>)}
    </div>
    {view==="done"&&<div className="mb-3 space-y-2">
      <label htmlFor="sa-completed-range" className="block text-sm font-medium">Užbaigimo data</label>
      <SmartSelect id="sa-completed-range" className={inputCls} value={doneRange} onChange={e=>setDoneRange(e.target.value as JobDateRange)}>
        <option value="today">Šiandien</option><option value="yesterday">Vakar</option>
        <option value="week">Ši savaitė</option><option value="custom">Pasirinktos datos</option>
        <option value="all">Visi atlikti</option>
      </SmartSelect>
      {doneRange==="custom"&&<div className="grid grid-cols-2 gap-2">
        <label className="text-xs">Nuo<input className={inputCls} type="date" value={from} max={to||undefined} onChange={e=>setFrom(e.target.value)}/></label>
        <label className="text-xs">Iki<input className={inputCls} type="date" value={to} min={from||undefined} onChange={e=>setTo(e.target.value)}/></label>
      </div>}
    </div>}
    <div className="mb-4 grid gap-2 sm:grid-cols-[2fr_1fr]">
      <input className={inputCls} placeholder="Ieškoti pagal adresą…" value={q} onChange={e=>setQ(e.target.value)} aria-label="Paieška" />
      {setPersonFilter&&<SmartSelect className={inputCls} aria-label="Darbuotojas arba atsakingas asmuo" value={personFilter} onChange={e=>setPersonFilter(e.target.value)}><option value="">Visi darbuotojai</option>{personOptions.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</SmartSelect>}
      <SmartSelect className={inputCls} value={type} onChange={e=>setType(e.target.value)} aria-label="Tipas">
        <option value="">Visi tipai</option>
        {Object.entries(JOB_TYPE_LABEL).map(([k,label]) => <option key={k} value={k}>{label}</option>)}
      </SmartSelect>
    </div>
</>;}
