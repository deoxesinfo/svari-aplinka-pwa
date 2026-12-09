import {CoreDataGate,useCoreData,type CoreJob} from "@/lib/core-data";
import {parseSession,workspaceAllowed} from "@/lib/session-contract.mjs";
import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Plus, Printer, Users, ChevronDown, CalendarDays, Clock3, ClipboardList, CheckCircle2, AlertCircle } from "lucide-react";
import {useRouteToast} from "@/lib/route-toast";
import { Button } from "@/components/ui/button";

import { JobFormDialog } from "@/components/app/forms";
import { JobRow } from "@/components/app/JobRow";
import { EmployeeSchedulePrint } from "@/components/app/EmployeeSchedulePrint";
import { PageHeader, Pill, ServiceTypePill, SERVICE_COLORS } from "@/components/app/ui-bits";
import { addDays,diffDays,fmtLong,fmtMonth,fmtShort,parseISO,startOfWeek } from "@/lib/dates";
import { sortJobs } from "@/lib/scheduling";
import {CompactSettingsCard} from "@/components/app/CompactSettingsCard";
import {workDay,outcomeJobs,outcomeCounts,dayOutcome,isCancelledJob} from "@/lib/job-day-outcomes.mjs";
import {JOB_TYPE_LABEL,type JobType} from "@/lib/types";
import {calendarCounts,assignedStartTime} from "@/lib/calendar-presentation.mjs";

import { calendarRange,employeeJobs,jobsWithinRange,shiftCalendarMonth,type CalendarMode } from "@/lib/employee-calendar";

const TYPES:JobType[]=["laiptine","teritorija","abu","patikrinimas"];
const SHORT:Record<JobType,string>={laiptine:"Laiptinės",teritorija:"Teritorija",abu:"Abu",patikrinimas:"Patikrinimai"};
const WEEKDAYS=["Pr","An","Tr","Kt","Pn","Št","Sk"];
type Counts=ReturnType<typeof calendarCounts>;
function typeColor(t:JobType){return SERVICE_COLORS[t]?.color??"#64748b";}
function TypeStrip({counts,overdue=0}:{counts:Counts["counts"];overdue?:number}){
 return <span aria-hidden="true" className="flex h-1.5 w-full gap-0.5 overflow-hidden rounded-full">{TYPES.filter(t=>counts[t]>0).map(t=><span key={t} className="min-w-[3px] rounded-full" style={{backgroundColor:typeColor(t),flex:counts[t]}}/>)}{overdue>0&&<span className="min-w-[4px] rounded-full bg-[#e68b30]" style={{flex:overdue}}/>}</span>;
}
function TypeTotals({counts}:{counts:Counts["counts"]}){
 return <div className="flex flex-wrap gap-1.5">{TYPES.filter(t=>t!=="patikrinimas"||counts[t]>0).map(t=><ServiceTypePill key={t} type={t} label={SHORT[t]+": "+counts[t]}/>)}</div>;
}
function SummaryStat({label,value,kind}:{label:string;value:number;kind:"all"|"done"|"overdue"|"days"}){
 const Icon=kind==="all"?ClipboardList:kind==="done"?CheckCircle2:kind==="overdue"?AlertCircle:CalendarDays;
 return <div className={"min-w-0 rounded-lg p-2 text-center sm:p-3 "+(kind==="overdue"&&value>0?"bg-[#ffead4] text-[#9a4108]":"bg-muted/70 text-primary")}><div className="flex items-center justify-center gap-1"><Icon className="size-4 shrink-0"/><strong className="text-lg tabular-nums sm:text-xl">{value}</strong></div><div className="break-words text-[11px] leading-tight sm:text-xs">{label}</div></div>;
}
export function CalendarCandidate(){return <CoreDataGate><CalendarView/></CoreDataGate>;}
function CalendarView(){
 const toast=useRouteToast();
 const {data:{jobs,people,addresses}}=useCoreData();
 const today=workDay();
 const [day,setDay]=useState(today);
 const [mode,setMode]=useState<CalendarMode>("savaite");
 const [create,setCreate]=useState(false);
 const [outcome,setOutcome]=useState<"pending"|"done"|"missed"|"overdue">("pending");
 const [personId,setPersonId]=useState("");
 const [printing,setPrinting]=useState(false),[preparing,setPreparing]=useState(false);

 const workers=useMemo(()=>people.filter(p=>p.role==="darbuotojas").sort((a,b)=>a.name.localeCompare(b.name,"lt")),[people]);
 const chosen=workers.find(p=>p.id===personId);
 const filteredJobs=useMemo(()=>{
   if(!personId)return jobs;
   if(!chosen)return [];
   return employeeJobs(jobs,chosen,people,true) as CoreJob[];
 },[jobs,chosen,personId,people]);
 const range=calendarRange(day,mode);
 const first=mode==="menuo"?startOfWeek(range.from):range.from;
 const count=mode==="diena"?1:mode==="savaite"?7:Math.ceil((diffDays(range.to,first)+1)/7)*7;
 const cells=Array.from({length:count},(_,i)=>addDays(first,i));
 const dayJobs=outcomeJobs(filteredJobs,day,today) as CoreJob[];
 const selected=[...sortJobs(dayJobs,today),...dayJobs.filter(isCancelledJob)];
 const categories=outcomeCounts(selected,day,today);
 const scheduled=jobsWithinRange(filteredJobs,range);
 const selectedStats={...calendarCounts(selected,today),total:selected.length,overdue:categories.overdue};
 const periodStats=calendarCounts(scheduled,today);
 const cellStats=useMemo(()=>new Map(cells.map(d=>{const list=outcomeJobs(filteredJobs,d,today);const counts=calendarCounts(list,today);for(const j of list.filter(isCancelledJob))if(TYPES.includes(j.type))counts.counts[j.type]++;return [d,{...counts,total:list.length,overdue:outcomeCounts(list,d,today).overdue}]})),[filteredJobs,first,count,today]);
 const periodTitle=mode==="menuo"?fmtMonth(day):mode==="savaite"?fmtShort(range.from)+" – "+fmtShort(range.to)+", "+range.to.slice(0,4):fmtLong(day)+", "+day.slice(0,4);
 const shift=(n:number)=>{
   if(mode==="diena")setDay(addDays(day,n));
   else if(mode==="savaite")setDay(addDays(day,7*n));
   else setDay(shiftCalendarMonth(day,n));
 };
 const print=async()=>{
   if(!chosen||printing||preparing)return;
   setPreparing(true);const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);
   try{
     const response=await fetch("/api/auth/access",{signal:controller.signal,cache:"no-store",credentials:"same-origin",redirect:"error",referrerPolicy:"no-referrer"});
     if(!response.ok||!workspaceAllowed(parseSession(await response.json())))throw Error("Spausdinimas prieinamas tik administratoriui");
     setPrinting(true);
   }catch(e){toast.error("Nepavyko paruošti spausdinimo. Patikrinkite prisijungimą ir bandykite dar kartą.");}
   finally{clearTimeout(timer);setPreparing(false)}
 };
 return <div>
   <PageHeader title="Kalendorius" subtitle="Dienos, savaitės ir mėnesio valymo grafikas" actions={<Button onClick={()=>setCreate(true)}><Plus/> Pridėti darbą</Button>}/>

   <CompactSettingsCard className="mb-4" title="Darbuotojo grafikas" subtitle={(chosen?.name??"Visų darbuotojų darbai")+" · "+scheduled.length+" darb."} icon={Users}>
     <label className="sr-only" htmlFor="schedule-worker">Pasirinkite darbuotoją</label>
     <select id="schedule-worker" className="w-full rounded-lg border bg-background p-3 text-sm" value={personId}
       onChange={e=>setPersonId(e.target.value)}>
       <option value="">Visų darbuotojų darbai</option>
       {workers.map(p=><option value={p.id} key={p.id}>{p.name}{p.status==="nebedirba"?" (archyvas)":""}</option>)}
     </select>
     {!workers.length&&<p className="text-xs text-muted-foreground">Darbuotojus pridėkite skiltyje „Darbuotojai“.</p>}
     {chosen&&<div className="space-y-2 rounded-lg border bg-muted/30 p-3">
       <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
         <span><strong>{chosen.name}</strong> · {scheduled.length} suplanuoti darbai šiame laikotarpyje</span>
         
       </div>
       {<>
         <Button type="button" variant="outline" disabled={printing||preparing} onClick={()=>void print()}>
           <Printer className="size-4"/> {preparing?"Ruošiama…":"Spausdinti grafiką (A4)"}
         </Button>
         <p className="text-xs font-medium text-muted-foreground">Administratoriaus spausdinime automatiškai įtraukiami objekto durų kodai. Spausdintą lapą perduokite tik įgaliotam darbuotojui.</p>
       </>}
       <p className="text-xs text-muted-foreground">Spausdinami pagal datą suplanuoti darbai. Vėluojantys darbai ekrane matomi šiandien, tačiau lape lieka jų pirminė data. Nuolatiniai grafikai generuojami artimiausioms 4 savaitėms.</p>
     </div>}
   </CompactSettingsCard>
   <section className="card-surface min-w-0 space-y-3 p-3 sm:p-4" aria-label="Kalendoriaus valdymas">
     <div className="grid grid-cols-3 gap-1 rounded-xl bg-muted p-1">{(["diena","savaite","menuo"] as CalendarMode[]).map(m=><button key={m} type="button" onClick={()=>setMode(m)} aria-pressed={mode===m}
       className={"min-h-10 rounded-lg px-1 text-sm font-semibold transition-colors "+(mode===m?"bg-primary text-primary-foreground shadow-sm":"text-muted-foreground hover:bg-card")}>{m==="diena"?"Diena":m==="savaite"?"Savaitė":"Mėnuo"}</button>)}</div>
     <div className="flex min-w-0 items-center gap-2">
       <Button variant="outline" size="icon" className="shrink-0" aria-label="Ankstesnis laikotarpis" onClick={()=>shift(-1)}><ChevronLeft/></Button>
       <div className="min-w-0 flex-1 text-center text-sm font-bold first-letter:uppercase sm:text-base">{periodTitle}</div>
       <Button variant="outline" size="icon" className="shrink-0" aria-label="Kitas laikotarpis" onClick={()=>shift(1)}><ChevronRight/></Button>
     </div>
     <div className="flex justify-end"><Button type="button" variant="outline" size="sm" onClick={()=>setDay(today)}>Šiandien</Button></div>
     {mode==="diena"?<div className="grid grid-cols-3 gap-2" data-testid="calendar-day-summary">
       <SummaryStat kind="all" label="Darbai" value={selectedStats.total}/>
       <SummaryStat kind="done" label="Atlikta" value={categories.done}/>
       <SummaryStat kind="overdue" label="Vėluoja" value={selectedStats.overdue}/>
     </div>:<>
       {mode==="menuo"&&<div className="grid grid-cols-3 gap-2" data-testid="calendar-month-summary">
         <SummaryStat kind="all" label="Suplanuota" value={periodStats.total}/>
         <SummaryStat kind="days" label="Dienos su darbais" value={periodStats.days}/>
         <SummaryStat kind="overdue" label="Vėluoja" value={periodStats.overdue}/>
       </div>}
       <div className="grid grid-cols-7 gap-1" data-testid="calendar-date-grid">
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
       </div>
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
   <div className="mb-3 mt-5 flex flex-wrap items-center justify-between gap-2">
     <h2 className="text-lg font-bold">{mode==="diena"?"Dienos darbai":"Pasirinktos dienos darbai"}</h2><Pill tone="primary">{selected.length} darb.</Pill>
     <p className="w-full text-sm text-muted-foreground first-letter:uppercase">{fmtLong(day)}</p>
     {day===today&&selectedStats.overdue>0&&<span className="rounded-full bg-[#ffead4] px-2 py-1 text-xs font-semibold text-[#9a4108]">Vėluojantys perkelti į šiandieną</span>}
   </div>
   <div className="mb-3 grid grid-cols-4 gap-1.5 sm:gap-2">{([["pending","Laukia"],["done","Atlikti"],["missed","Neatlikti"],["overdue","Vėluojantys"]] as const).map(([v,label])=><button type="button" key={v} aria-pressed={outcome===v} onClick={()=>setOutcome(v)} className={"min-w-0 rounded-xl border px-1.5 py-2 text-left sm:p-2 "+(outcome===v?(v==="overdue"?"border-[#e68b30] ":"border-primary "):"border-transparent ")+(v==="done"?"bg-[#d0efde] text-[#155b3c]":v==="missed"?"bg-[#fbe4e9] text-[#a73b50]":v==="overdue"?"bg-[#ffead4] text-[#9a4108]":"bg-muted text-foreground")}><span className="block break-words text-[11px] leading-tight sm:text-xs">{label}</span><strong className="text-xl tabular-nums">{categories[v]}</strong></button>)}</div>
   <div className="space-y-3" data-testid="calendar-selected-jobs">{categories[outcome]?TYPES.map(t=>{
     const list=selected.filter(j=>j.type===t&&dayOutcome(j,day,today)===outcome);if(!list.length)return null;
     return <details key={day+":"+t} open className="space-y-2">
       <summary className="flex cursor-pointer list-none items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold [&::-webkit-details-marker]:hidden" style={SERVICE_COLORS[t]??{backgroundColor:"#e9edf0",color:"#475569"}}>
         <span className="min-w-0 flex-1">{JOB_TYPE_LABEL[t]}</span><span className="shrink-0 rounded-md bg-white/70 px-2 py-0.5 text-xs">{list.length} darb.</span><ChevronDown className="size-4 shrink-0"/>
       </summary>
       <div className="space-y-2">{list.map(j=><div key={j.id}>{assignedStartTime(j)&&<p className="mb-1 flex items-center gap-1 pl-2 text-xs font-medium text-muted-foreground"><Clock3 className="size-3.5"/> {assignedStartTime(j)}</p>}<JobRow job={j} showDate inspectionDate={day} calendarOutcome={outcome} calendarToday={today}/></div>)}</div>
     </details>;
   }):<div className="card-surface p-7 text-center text-sm text-muted-foreground">Šioje kategorijoje darbų nėra.</div>}</div>
   <JobFormDialog open={create} onOpenChange={setCreate} defaultDate={day} manualSelection/>
   {printing&&chosen&&<EmployeeSchedulePrint person={chosen} jobs={filteredJobs} addresses={addresses} day={day} initialMode={mode} onClose={()=>setPrinting(false)}/>}
 </div>;
}
