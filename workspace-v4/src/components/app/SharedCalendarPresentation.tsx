import {CalendarDays,ClipboardList,CheckCircle2,AlertCircle,ChevronLeft,ChevronRight,ChevronDown,Clock3,Users,Printer} from "lucide-react";
import type {ReactNode} from "react";
import {Button} from "@/components/ui/button";
import {CompactSettingsCard} from "./CompactSettingsCard";
import {CalendarModeSwitch} from "./SharedRecordPresentation";
import {outcomeCounts,dayOutcome} from "@/lib/job-day-outcomes.mjs";
import {assignedStartTime} from "@/lib/calendar-presentation.mjs";
import {Pill,ServiceTypePill,SERVICE_COLORS} from "./ui-bits";
import {JOB_TYPE_LABEL,type JobType} from "@/lib/types";
import {calendarCounts} from "@/lib/calendar-presentation.mjs";
import {parseISO,fmtLong} from "@/lib/dates";
export const TYPES:JobType[]=["laiptine","teritorija","abu","patikrinimas"];
export const SHORT:Record<JobType,string>={laiptine:"Laiptinės",teritorija:"Teritorija",abu:"Abu",patikrinimas:"Patikrinimai"};
const WEEKDAYS=["Pr","An","Tr","Kt","Pn","Št","Sk"];
type Counts=ReturnType<typeof calendarCounts>;
function typeColor(t:JobType){return SERVICE_COLORS[t]?.color??"#64748b";}
export function TypeStrip({counts,overdue=0}:{counts:Counts["counts"];overdue?:number}){
 return <span aria-hidden="true" className="flex h-1.5 w-full gap-0.5 overflow-hidden rounded-full">{TYPES.filter(t=>counts[t]>0).map(t=><span key={t} className="min-w-[3px] rounded-full" style={{backgroundColor:typeColor(t),flex:counts[t]}}/>)}{overdue>0&&<span className="min-w-[4px] rounded-full bg-[#e68b30]" style={{flex:overdue}}/>}</span>;
}
export function TypeTotals({counts}:{counts:Counts["counts"]}){
 return <div className="flex flex-wrap gap-1.5">{TYPES.filter(t=>t!=="patikrinimas"||counts[t]>0).map(t=><ServiceTypePill key={t} type={t} label={SHORT[t]+": "+counts[t]}/>)}</div>;
}
export function SummaryStat({label,value,kind}:{label:string;value:number;kind:"all"|"done"|"overdue"|"days"}){
 const Icon=kind==="all"?ClipboardList:kind==="done"?CheckCircle2:kind==="overdue"?AlertCircle:CalendarDays;
 return <div className={"min-w-0 rounded-lg p-2 text-center sm:p-3 "+(kind==="overdue"&&value>0?"bg-[#ffead4] text-[#9a4108]":"bg-muted/70 text-primary")}><div className="flex items-center justify-center gap-1"><Icon className="size-4 shrink-0"/><strong className="text-lg tabular-nums sm:text-xl">{value}</strong></div><div className="break-words text-[11px] leading-tight sm:text-xs">{label}</div></div>;
}

export function CalendarDateGrid({cells,cellStats,day,today,mode,setDay}:{cells:string[];cellStats:Map<string,Counts>;day:string;today:string;mode:"diena"|"savaite"|"menuo";setDay:(d:string)=>void}){
 return <div className="grid grid-cols-7 gap-1" data-testid="calendar-date-grid">
         {WEEKDAYS.map(d=><div className="py-1 text-center text-[11px] font-medium text-muted-foreground sm:text-xs" key={d}>{d}</div>)}
         {cells.map(d=>{
           const stats=cellStats.get(d)!;
           const outside=mode==="menuo"&&d.slice(0,7)!==day.slice(0,7),active=day===d;
           const desc=TYPES.filter(t=>stats.counts[t]>0).map(t=>JOB_TYPE_LABEL[t]+": "+stats.counts[t]).join(", ");
           return <button key={d} type="button" onClick={()=>setDay(d)} aria-pressed={active} aria-current={d===today?"date":undefined}
             aria-label={d+": "+stats.total+" darbai"+(desc?", "+desc:"")+(stats.overdue?", vėluoja "+stats.overdue:"")}
             className={"flex min-h-[3.6rem] min-w-0 flex-col items-center justify-between gap-1 rounded-lg border px-0.5 py-1.5 text-center transition-colors sm:min-h-[4.3rem] sm:px-1.5 "+(active?"border-primary bg-primary text-primary-foreground":outside?"border-border/50 bg-muted/20 text-muted-foreground":"border-border bg-card hover:border-primary/40")}>
             <span className={"text-xs font-bold sm:text-sm "+(d===today&&!active?"underline decoration-primary decoration-2 underline-offset-2":"")}>{parseISO(d).getDate()}</span>
             {stats.total>0?<><span className={"rounded px-1 text-[11px] font-semibold tabular-nums sm:text-xs "+(stats.overdue>0?"bg-[#ffead4] text-[#9a4108]":active?"bg-white/20 text-white":"bg-primary/10 text-primary")}>{stats.total}</span><TypeStrip counts={stats.counts} overdue={stats.overdue}/></>:<span className="h-1.5"/>}
           </button>;
         })}
       </div>;
}

// One presentation for every account. Data and available actions come from its authorized adapter.
export type CalendarOutcome="pending"|"done"|"missed"|"overdue"|"cancelled";
type CalendarPanelProps={dataPending?:boolean;mode:"diena"|"savaite"|"menuo";setMode:(m:"diena"|"savaite"|"menuo")=>void;day:string;today:string;setDay:(d:string)=>void;shift:(n:number)=>void;periodTitle:string;cells:string[];cellStats:Map<string,Counts>;selectedStats:Counts;periodStats:Counts;categories:Record<CalendarOutcome,number>;filteredJobs:any[]};
export function CalendarPanel({dataPending=false,mode,setMode,day,today,setDay,shift,periodTitle,cells,cellStats,selectedStats,periodStats,categories,filteredJobs}:CalendarPanelProps){return (
<section className="card-surface min-w-0 space-y-3 p-3 sm:p-4" aria-label="Kalendoriaus valdymas">
     <CalendarModeSwitch mode={mode} onChange={setMode}/>
     <div className="flex min-w-0 items-center gap-2">
       <Button variant="outline" size="icon" className="shrink-0" aria-label="Ankstesnis laikotarpis" onClick={()=>shift(-1)}><ChevronLeft/></Button>
       <div className="min-w-0 flex-1 text-center text-sm font-bold first-letter:uppercase sm:text-base">{periodTitle}</div>
       <Button variant="outline" size="icon" className="shrink-0" aria-label="Kitas laikotarpis" onClick={()=>shift(1)}><ChevronRight/></Button>
     </div>
     <div className="flex justify-end"><Button type="button" variant="outline" size="sm" onClick={()=>setDay(today)}>Šiandien</Button></div>
     {dataPending?<div className="grid grid-cols-7 gap-1" aria-label="Datos; darbų duomenys dar nepatvirtinti">{cells.map(d=><button key={d} type="button" aria-pressed={day===d} onClick={()=>setDay(d)} className={"min-h-12 rounded-lg border p-2 text-xs font-semibold "+(day===d?"bg-primary text-primary-foreground":"bg-card")}>{parseISO(d).getDate()}</button>)}</div>:mode==="diena"?<div className="grid grid-cols-3 gap-2" data-testid="calendar-day-summary">
       <SummaryStat kind="all" label="Darbai" value={selectedStats.total}/>
       <SummaryStat kind="done" label="Atlikta" value={categories.done}/>
       <SummaryStat kind="overdue" label="Vėluoja" value={selectedStats.overdue}/>
     </div>:<>
       {mode==="menuo"&&<div className="grid grid-cols-3 gap-2" data-testid="calendar-month-summary">
         <SummaryStat kind="all" label="Suplanuota" value={periodStats.total}/>
         <SummaryStat kind="days" label="Dienos su darbais" value={periodStats.days}/>
         <SummaryStat kind="overdue" label="Vėluoja" value={periodStats.overdue}/>
       </div>}
       <CalendarDateGrid cells={cells} cellStats={cellStats} day={day} today={today} mode={mode} setDay={setDay}/>
       {mode==="savaite"&&<div className="space-y-2" data-testid="calendar-week-summary">
         <div className="rounded-xl bg-muted/50 p-3">
           <div className="mb-2 flex flex-wrap items-center justify-between gap-2"><h2 className="text-sm font-bold">Savaitės suvestinė</h2><Pill tone="primary">Suplanuota: {periodStats.total}</Pill></div>
           <TypeTotals counts={periodStats.counts}/>{cells.includes(today)&&outcomeCounts(filteredJobs,today,today).overdue>0&&<span className="mt-2 inline-block rounded-full bg-[#ffead4] px-2 py-1 text-xs font-semibold text-[#9a4108]">Vėluojantys: {outcomeCounts(filteredJobs,today,today).overdue}</span>}
         </div>

       </div>}
       <div className="flex flex-wrap gap-1.5" aria-label="Valymo tipų spalvos">{TYPES.map(t=><ServiceTypePill key={t} type={t} label={SHORT[t]}/>)}<span className="rounded-full bg-[#ffead4] px-2 py-1 text-xs font-semibold text-[#9a4108]">Vėluojantys</span></div>
       <p className="text-[11px] text-muted-foreground">Laikotarpio suvestinė pagal pirmines datas. Šiandienos langelyje matomi ir ankstesni neatlikti darbai.</p>
     </>}
   </section>
);}
export function CalendarOutcomeList({mode,day,today,selected,selectedStats,categories,outcome,setOutcome,renderJob}:{mode:CalendarPanelProps["mode"];day:string;today:string;selected:any[];selectedStats:Counts;categories:Record<CalendarOutcome,number>;outcome:CalendarOutcome;setOutcome:(v:CalendarOutcome)=>void;renderJob:(j:any)=>ReactNode}){return <>
   <div className="mb-3 mt-5 flex flex-wrap items-center justify-between gap-2">
     <h2 className="text-lg font-bold">{mode==="diena"?"Dienos darbai":"Pasirinktos dienos darbai"}</h2><Pill tone="primary">{selected.length} darb.</Pill>
     <p className="w-full text-sm text-muted-foreground first-letter:uppercase">{fmtLong(day)}</p>
     {day===today&&selectedStats.overdue>0&&<span className="rounded-full bg-[#ffead4] px-2 py-1 text-xs font-semibold text-[#9a4108]">Vėluojantys perkelti į šiandieną</span>}
   </div>
   <div className="mb-3 grid grid-cols-2 gap-1.5 sm:grid-cols-5 sm:gap-2">{([["pending","Laukia"],["done","Atlikti"],["missed","Neatlikti"],["overdue","Vėluojantys"],["cancelled","Atšaukti"]] as const).map(([v,label])=><button type="button" key={v} aria-pressed={outcome===v} onClick={()=>setOutcome(v)} className={"min-w-0 rounded-xl border px-1.5 py-2 text-left sm:p-2 "+(outcome===v?(v==="overdue"?"border-[#e68b30] ":"border-primary "):"border-transparent ")+(v==="done"?"bg-[#d0efde] text-[#155b3c]":v==="missed"?"bg-[#fbe4e9] text-[#a73b50]":v==="overdue"?"bg-[#ffead4] text-[#9a4108]":v==="cancelled"?"bg-[#e5e7eb] text-[#485753]":"bg-muted text-foreground")}><span className="block break-words text-[11px] leading-tight sm:text-xs">{label}</span><strong className="text-xl tabular-nums">{categories[v]}</strong></button>)}</div>
   <div className="space-y-3" data-testid="calendar-selected-jobs">{categories[outcome]?TYPES.map(t=>{
     const list=selected.filter(j=>j.type===t&&dayOutcome(j,day,today)===outcome);if(!list.length)return null;
     return <details key={day+":"+t} open className="space-y-2">
       <summary className="flex cursor-pointer list-none items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold [&::-webkit-details-marker]:hidden" style={SERVICE_COLORS[t]??{backgroundColor:"#e9edf0",color:"#475569"}}>
         <span className="min-w-0 flex-1">{JOB_TYPE_LABEL[t]}</span><span className="shrink-0 rounded-md bg-white/70 px-2 py-0.5 text-xs">{list.length} darb.</span><ChevronDown className="size-4 shrink-0"/>
       </summary>
       <div className="space-y-2">{list.map(j=><div key={j.id}>{assignedStartTime(j)&&<p className="mb-1 flex items-center gap-1 pl-2 text-xs font-medium text-muted-foreground"><Clock3 className="size-3.5"/> {assignedStartTime(j)}</p>}{renderJob(j)}</div>)}</div>
     </details>;
   }):<div className="card-surface p-7 text-center text-sm text-muted-foreground">Šioje kategorijoje darbų nėra.</div>}</div>

</>;}

export function CalendarEmployeeFilter({workers,personId,setPersonId,scheduledCount,onPrint,printing=false,preparing=false,printIncludesCodes=false}:{workers:{id:string;name:string;status?:string}[];personId:string;setPersonId:(id:string)=>void;scheduledCount:number;onPrint?:()=>void;printing?:boolean;preparing?:boolean;printIncludesCodes?:boolean}){const chosen=workers.find(p=>p.id===personId);return (
<CompactSettingsCard className="mb-4" title="Darbuotojo grafikas" subtitle={(chosen?.name??"Visų darbuotojų darbai")+" · "+scheduledCount+" darb."} icon={Users}>
     <label className="sr-only" htmlFor="schedule-worker">Pasirinkite darbuotoją arba atsakingą asmenį</label>
     <select id="schedule-worker" className="w-full rounded-lg border bg-background p-3 text-sm" value={personId}
       onChange={e=>setPersonId(e.target.value)}>
       <option value="">Visų darbuotojų darbai</option>
       {workers.map(p=><option value={p.id} key={p.id}>{p.name}{p.status==="nebedirba"?" (archyvas)":""}</option>)}
     </select>
     {!workers.length&&<p className="text-xs text-muted-foreground">Darbuotojus pridėkite skiltyje „Darbuotojai“.</p>}
     {chosen&&<div className="space-y-2 rounded-lg border bg-muted/30 p-3">
       <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
         <span><strong>{chosen.name}</strong> · {scheduledCount} suplanuoti darbai šiame laikotarpyje</span>
         
       </div>
       {onPrint&&<>
         <Button type="button" variant="outline" disabled={printing||preparing} onClick={()=>void onPrint()}>
           <Printer className="size-4"/> {preparing?"Ruošiama…":"Spausdinti grafiką (A4)"}
         </Button>
         <p className="text-xs font-medium text-muted-foreground">{printIncludesCodes?"Spausdinime automatiškai įtraukiami objekto durų kodai. Spausdintą lapą perduokite tik įgaliotam darbuotojui.":"Grafikas spausdinamas be prieigos kodų."}</p>
       </>}
       {onPrint&&<p className="text-xs text-muted-foreground">Spausdinami pagal datą suplanuoti darbai. Vėluojantys darbai ekrane matomi šiandien, tačiau lape lieka jų pirminė data. Nuolatiniai grafikai generuojami artimiausioms 4 savaitėms.</p>}
     </div>}
   </CompactSettingsCard>
);}
