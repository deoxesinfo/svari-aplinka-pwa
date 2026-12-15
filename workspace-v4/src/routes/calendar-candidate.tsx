import {useOptionalCoreData,type CoreJob} from "@/lib/core-data";
import {useWorkspace} from "@/lib/workspace";
import {applicationJobAction,applicationCanPrint,fullAddressEdit} from "@/lib/application-access.mjs";
import {parseSession,workspaceAllowed} from "@/lib/session-contract.mjs";
import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Plus, Printer, Users, ChevronDown, CalendarDays, Clock3, ClipboardList, CheckCircle2, AlertCircle } from "lucide-react";
import {useRouteToast} from "@/lib/route-toast";
import { Button } from "@/components/ui/button";
import {LoadingIndicator} from "@/components/app/LoadingIndicator";

import { JobFormDialog } from "@/components/app/forms";
import { JobRow } from "@/components/app/JobRow";
import { EmployeeSchedulePrint } from "@/components/app/EmployeeSchedulePrint";
import { PageHeader, Pill, ServiceTypePill, SERVICE_COLORS } from "@/components/app/ui-bits";
import {CalendarModeSwitch} from "@/components/app/SharedRecordPresentation";
import {TYPES,CalendarPanel,CalendarOutcomeList,CalendarEmployeeFilter} from "@/components/app/SharedCalendarPresentation";
import { addDays,diffDays,fmtLong,fmtMonth,fmtShort,parseISO,startOfWeek } from "@/lib/dates";
import { sortJobs } from "@/lib/scheduling";
import {CompactSettingsCard} from "@/components/app/CompactSettingsCard";
import {workDay,outcomeJobs,outcomeCounts,dayOutcome,isCancelledJob} from "@/lib/job-day-outcomes.mjs";
import {JOB_TYPE_LABEL,type JobType} from "@/lib/types";
import {calendarCounts,assignedStartTime} from "@/lib/calendar-presentation.mjs";

import { calendarRange,employeeJobs,jobsWithinRange,shiftCalendarMonth,type CalendarMode } from "@/lib/employee-calendar";

export function CalendarCandidate(){return <CalendarView/>;}
function CalendarView(){
 const toast=useRouteToast(),{session}=useWorkspace();const canCreate=applicationJobAction(session,"create"),canPrint=applicationCanPrint(session);
 const core=useOptionalCoreData(),ready=!!core?.data;
 const jobsReady=ready||Array.isArray(core?.readParts.jobs),peopleReady=ready||Array.isArray(core?.readParts.people);
 const jobs=core?.data?.jobs??core?.readParts.jobs??[],people=core?.data?.people??core?.readParts.people??[],addresses=core?.data?.addresses??core?.readParts.addresses??[];
 useEffect(()=>{core?.refreshIfStale()},[]);
 const today=workDay();
 const [day,setDay]=useState(today);
 const [mode,setMode]=useState<CalendarMode>("savaite");
 const [create,setCreate]=useState(false);
 const [outcome,setOutcome]=useState<"pending"|"done"|"missed"|"overdue"|"cancelled">("pending");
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
 const selected=[...sortJobs(dayJobs.filter(j=>!isCancelledJob(j)),today),...dayJobs.filter(isCancelledJob)];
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
   if(!canPrint||!chosen||printing||preparing)return;
   setPreparing(true);const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);
   try{
     const response=await fetch("/api/auth/access",{signal:controller.signal,cache:"no-store",credentials:"same-origin",redirect:"error",referrerPolicy:"no-referrer"});
     if(!response.ok||!applicationCanPrint(parseSession(await response.json())))throw Error("Spausdinimas prieinamas tik administratoriui");
     setPrinting(true);
   }catch(e){toast.error("Nepavyko paruošti spausdinimo. Patikrinkite prisijungimą ir bandykite dar kartą.");}
   finally{clearTimeout(timer);setPreparing(false)}
 };
 return <div>
   <PageHeader title="Kalendorius" subtitle="Dienos, savaitės ir mėnesio valymo grafikas" actions={canCreate?<Button disabled={!ready} onClick={()=>setCreate(true)}><Plus/> Pridėti darbą</Button>:undefined}/>

   {ready&&core?.scheduleNotice&&<p role="alert" className="mb-2 rounded-lg border bg-card p-3 text-sm text-muted-foreground">{core.scheduleNotice}</p>}
   {jobsReady&&peopleReady?<CalendarEmployeeFilter {...{workers,personId,setPersonId,printing,preparing}} scheduledCount={scheduled.length} onPrint={ready&&canPrint?()=>void print():undefined} printIncludesCodes={fullAddressEdit(session)}/>:core?.error?<p role="alert" className="mb-2 text-sm text-muted-foreground">{core.error}<Button variant="ghost" size="sm" onClick={core.retry}>Atnaujinti</Button></p>:<LoadingIndicator compact/>}
   <CalendarPanel dataPending={!jobsReady||!!personId&&!peopleReady} {...{mode,setMode,day,today,setDay,shift,periodTitle,cells,cellStats,selectedStats,periodStats,categories,filteredJobs}}/>
   {jobsReady&&(!personId||peopleReady)&&<CalendarOutcomeList {...{mode,day,today,selected,selectedStats,categories,outcome,setOutcome}} renderJob={j=>ready?<JobRow job={j} showDate inspectionDate={day} calendarOutcome={outcome} calendarToday={today}/>:<div className="card-surface space-y-1 p-3"><strong>{addresses.find(a=>a.id===j.addressId)?.street||j.street||JOB_TYPE_LABEL[j.type as JobType]}</strong><p className="text-sm text-muted-foreground">{j.worker||" " } · {j.date}</p></div>}/>}
   {ready&&canCreate&&<JobFormDialog open={create} onOpenChange={setCreate} defaultDate={day} manualSelection/>}
   {printing&&chosen&&<EmployeeSchedulePrint person={chosen} jobs={filteredJobs} addresses={addresses} day={day} initialMode={mode} onClose={()=>setPrinting(false)}/>}
 </div>;
}
