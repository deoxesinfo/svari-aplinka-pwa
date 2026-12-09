import {CalendarDays,ClipboardList,CheckCircle2,AlertCircle} from "lucide-react";
import {Pill,ServiceTypePill,SERVICE_COLORS} from "./ui-bits";
import {JOB_TYPE_LABEL,type JobType} from "@/lib/types";
import {calendarCounts} from "@/lib/calendar-presentation.mjs";
import {parseISO} from "@/lib/dates";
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
