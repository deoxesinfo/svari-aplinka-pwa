import {ScheduleWarnings,WarningOpenIcon} from "@/components/app/ScheduleWarnings";
import {SmartSelect} from "@/components/ui/smart-select";
import {useOptionalCoreData,type CoreJob} from "@/lib/core-data";
import {useWorkspace} from "@/lib/workspace";
import {applicationJobAction,applicationCanPrint,fullAddressEdit,applicationScheduleEdit,applicationView} from "@/lib/application-access.mjs";
import {parseSession,workspaceAllowed} from "@/lib/session-contract.mjs";
import { useEffect, useMemo, useState } from "react";
import {useSessionViewState} from "@/lib/session-navigation.tsx";
import {useRouterState,useNavigate} from "@tanstack/react-router";
import { ChevronLeft, ChevronRight, Plus, Printer, Users, ChevronDown, CalendarDays, Clock3, ClipboardList, CheckCircle2, AlertCircle } from "lucide-react";
import {useRouteToast} from "@/lib/route-toast";
import { Button } from "@/components/ui/button";
import {LoadingIndicator} from "@/components/app/LoadingIndicator";

import { JobFormDialog } from "@/components/app/forms";
import { EmployeeAssignments } from "@/components/app/EmployeeAssignments";
import { AssignedSchedules } from "@/components/app/AssignedSchedules";
import { WorkAssignmentDialog } from "@/components/app/WorkAssignmentDialog";
import {ADMIN_TASK_ID,isAdminResponsible} from "@/lib/task-instructions.mjs";
import { Dialog,DialogContent,DialogHeader,DialogTitle,DialogDescription,DialogFooter } from "@/components/ui/dialog";
import { Field,inputCls } from "@/components/app/ui-bits";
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
import {calendarCounts,assignedStartTime,linkedWorkDay} from "@/lib/calendar-presentation.mjs";

import { calendarRange,employeeJobs,jobsWithinRange,shiftCalendarMonth,type CalendarMode } from "@/lib/employee-calendar";

export function CalendarCandidate(){return <CalendarView/>;}
function CalendarView(){
 const toast=useRouteToast(),{session}=useWorkspace();const canCreate=applicationJobAction(session,"create"),canPrint=applicationCanPrint(session);
 const core=useOptionalCoreData(),ready=!!core?.data;
 const jobsReady=ready||Array.isArray(core?.readParts.jobs),peopleReady=ready||Array.isArray(core?.readParts.people);
 const jobs=core?.data?.jobs??core?.readParts.jobs??[],people=core?.data?.people??core?.readParts.people??[],addresses=core?.data?.addresses??core?.readParts.addresses??[];
 useEffect(()=>{core?.refreshIfStale()},[]);
 const today=workDay();
 const navigate=useNavigate(),search=useRouterState({select:r=>r.location.search}) as {personId?:unknown;addressId?:unknown;editJobId?:unknown;day?:unknown;plan?:unknown;warning?:unknown};
 const linkedPerson=typeof search.personId==="string"?search.personId:"",linkedAddress=typeof search.addressId==="string"?search.addressId:"";
 const linkedDay=linkedWorkDay(search.day);
 const linkedEdit=typeof search.editJobId==="string"?search.editJobId:"";
 const editTarget=ready&&applicationJobAction(session,"update")?jobs.find(j=>j.id===linkedEdit&&!j.deletedAt):undefined;
 const [day,setDay]=useSessionViewState("calendar.day",linkedDay||today);
 const [mode,setMode]=useSessionViewState<CalendarMode>("calendar.mode","savaite");
 const [create,setCreate]=useState(false),[planMode,setPlanMode]=useState<"work"|"task">("work"),[cadence,setCadence]=useState<"once"|"onceSchedule"|"weekly"|"biweekly"|"monthly">("once"),[scheduleAddress,setScheduleAddress]=useState(""),[manageAddress,setManageAddress]=useSessionViewState("calendar.address",linkedAddress),[addressPanelOpen,setAddressPanelOpen]=useSessionViewState("calendar.addressPanel",Boolean(linkedAddress));
 const canSchedule=applicationScheduleEdit(session), canReadSchedules=applicationView(session,"people")&&applicationView(session,"addresses")&&applicationView(session,"calendar");
 const schedules=core?.data?.schedules??[],availableAddresses=addresses.filter(a=>!a.archivedAt&&!a.deletedAt&&!["sustabdytas","nebeaptarnaujamas"].includes(a.status)).sort((a,b)=>a.street.localeCompare(b.street,"lt"));
 const [outcome,setOutcome]=useSessionViewState<"pending"|"done"|"missed"|"overdue"|"cancelled">("calendar.outcome","pending");
 const [dimension,setDimension]=useSessionViewState<"people"|"addresses">("calendar.dimension",linkedAddress?"addresses":"people");
 const [addressFilter,setAddressFilter]=useSessionViewState("calendar.addressFilter",linkedAddress);
 const [addressStatus,setAddressStatus]=useSessionViewState("calendar.addressStatus","all");
 useEffect(()=>{if(linkedAddress){setDimension("addresses");setAddressStatus("all");setAddressFilter(linkedAddress);setManageAddress(linkedAddress);}if(search.warning==="1")setAddressPanelOpen(true);if(linkedDay)setDay(linkedDay);if((search.plan==="1"||search.plan==="task")&&canCreate&&ready){setScheduleAddress(linkedAddress);setPlanMode(search.plan==="task"?"task":"work");setCadence("once");setCreate(true);}},[linkedAddress,linkedDay,search.plan,search.warning,ready]);
 useEffect(()=>{if(!ready||search.warning!=="1")return;const frame=requestAnimationFrame(()=>document.getElementById("sa-schedule-management")?.scrollIntoView({block:"start"}));return()=>cancelAnimationFrame(frame);},[ready,linkedAddress,search.warning]);
 const [personId,setPersonId]=useSessionViewState("calendar.person",linkedPerson);
 // Navigation from a personnel or address card selects the same existing Calendar controls.
 // Linked controls initialize the corresponding history entry; returning restores user choices.
 const [printing,setPrinting]=useState(false),[preparing,setPreparing]=useState(false);

 const workers=useMemo(()=>people.filter(p=>p.role==="darbuotojas").sort((a,b)=>a.name.localeCompare(b.name,"lt")),[people]);
 const chosen=dimension==="people"?workers.find(p=>p.id===personId):undefined;
 const managers=people.filter(p=>p.role==="vadybininkas").sort((a,b)=>a.name.localeCompare(b.name,"lt"));
 const personOptions=[...workers,...managers,...(session?.role==="admin"||session?.role==="manager"?[{id:ADMIN_TASK_ID,name:"Administratorius"}]:[])];
 const unassignedAddresses=useMemo(()=>availableAddresses.filter(a=>!schedules.some(r=>r.address_id===a.id&&r.active&&r.person_id&&(r.recurrence!=="once"||!!r.single_date&&r.single_date>=today))&&!jobs.some(j=>j.addressId===a.id&&!j.archivedAt&&!j.deletedAt&&j.status==="laukia"&&(j.assignedPersonId||j.managerId||isAdminResponsible(j)))),[availableAddresses,schedules,jobs,today]);
 const addressIds=new Set((addressStatus==="unassigned"?unassignedAddresses:availableAddresses).map(a=>a.id));
 const filteredJobs=useMemo(()=>{
   if(dimension==="addresses")return jobs.filter(j=>(!addressFilter||j.addressId===addressFilter)&&(addressStatus==="all"||addressIds.has(j.addressId)));
   if(!personId)return jobs;
   if(personId===ADMIN_TASK_ID)return jobs.filter(isAdminResponsible);
   if(!chosen)return jobs.filter(j=>j.managerId===personId);
   return employeeJobs(jobs,chosen,people,true) as CoreJob[];
 },[jobs,chosen,personId,people,dimension,addressFilter,addressStatus,unassignedAddresses]);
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
   <PageHeader title="Planavimas" subtitle="Dienos, savaitės ir mėnesio valymo grafikas" actions={canCreate?<Button disabled={!ready} onClick={()=>{setScheduleAddress(dimension==="addresses"?addressFilter:manageAddress);setPlanMode("work");setCadence("once");setCreate(true)}}><Plus/> Pridėti darbą</Button>:undefined}/>

   {ready&&core?.scheduleNotice&&<ScheduleWarnings warnings={core.scheduleWarnings} renderAction={w=><Button variant="outline" type="button" className="size-9 shrink-0 p-0" aria-label="Peržiūrėti grafiką" onClick={()=>{if(w.addressId){setDimension("addresses");setAddressStatus("all");setAddressFilter(w.addressId);setManageAddress(w.addressId);}setAddressPanelOpen(true);requestAnimationFrame(()=>document.getElementById("sa-schedule-management")?.scrollIntoView({block:"start"}));}}><WarningOpenIcon/></Button>}/>}
   <div className="mb-3 grid grid-cols-2 gap-2" role="tablist" aria-label="Planavimo rodinys">{(["people","addresses"] as const).map(x=><Button key={x} role="tab" aria-selected={dimension===x} variant={dimension===x?"default":"outline"} onClick={()=>setDimension(x)}>{x==="people"?"Darbuotojai":"Adresai"}</Button>)}</div>
   {dimension==="addresses"?<div className="card-surface mb-3 space-y-2 p-3"><Field label="Adresas"><SmartSelect className={inputCls} value={addressFilter} onChange={e=>{setAddressFilter(e.target.value);setManageAddress(e.target.value)}}><option value="">Visi adresai</option>{availableAddresses.map(a=><option key={a.id} value={a.id}>{a.street}, {a.city}</option>)}</SmartSelect></Field><Field label="Priskyrimas"><SmartSelect className={inputCls} value={addressStatus} onChange={e=>{setAddressStatus(e.target.value);setAddressFilter("")}}><option value="all">Visi adresai</option><option value="unassigned">Nepriskirti adresai ({ready?unassignedAddresses.length:"–"})</option></SmartSelect></Field>{ready&&addressStatus==="unassigned"&&unassignedAddresses.filter(a=>!addressFilter||a.id===addressFilter).map(a=><div key={a.id} className="flex items-center justify-between gap-2 border-t pt-2 text-sm"><span>{a.street}, {a.city}</span>{canCreate&&<Button size="sm" variant="outline" onClick={()=>{setScheduleAddress(a.id);setPlanMode("work");setCadence("once");setCreate(true)}}>Planuoti</Button>}</div>)}</div>:jobsReady&&peopleReady?<CalendarEmployeeFilter workers={personOptions} {...{personId,setPersonId,printing,preparing}} scheduledCount={scheduled.length} onPrint={ready&&canPrint&&chosen?()=>void print():undefined} printIncludesCodes={fullAddressEdit(session)}/>:core?.error?<p role="alert" className="mb-2 text-sm text-muted-foreground">{core.error}<Button variant="ghost" size="sm" onClick={core.retry}>Atnaujinti</Button></p>:<LoadingIndicator compact/>}
   <CalendarPanel dataPending={!jobsReady||dimension==="people"&&!!personId&&!peopleReady} {...{mode,setMode,day,today,setDay,shift,periodTitle,cells,cellStats,selectedStats,periodStats,categories,filteredJobs}}/>
   {jobsReady&&(dimension==="addresses"||!personId||peopleReady)&&<CalendarOutcomeList {...{mode,day,today,selected,selectedStats,categories,outcome,setOutcome}} renderJob={j=>ready?<JobRow job={j} showDate surface="planning" inspectionDate={day} calendarOutcome={outcome} calendarToday={today}/>:<div className="card-surface space-y-1 p-3"><strong>{addresses.find(a=>a.id===j.addressId)?.street||j.street||JOB_TYPE_LABEL[j.type as JobType]}</strong><p className="text-sm text-muted-foreground">{j.worker||" " } · {j.date}</p></div>}/>}
   {ready&&canReadSchedules&&dimension==="people"&&chosen&&<EmployeeAssignments key={chosen.id} person={chosen} rules={schedules} addresses={addresses} jobs={jobs} canEdit={canSchedule&&chosen.status==="aktyvus"} selectedDate={day}/>}
   {ready&&canReadSchedules&&<details id="sa-schedule-management" className="card-surface mt-3 space-y-3 p-3 scroll-mt-20" open={addressPanelOpen} onToggle={e=>setAddressPanelOpen(e.currentTarget.open)}><summary className="cursor-pointer text-sm font-semibold">Grafikų valdymas pagal adresą</summary><Field label="Objektas"><SmartSelect className={inputCls} value={manageAddress} onChange={e=>setManageAddress(e.target.value)}><option value="">Pasirinkite adresą</option>{availableAddresses.map(a=><option key={a.id} value={a.id}>{a.street}, {a.city}</option>)}</SmartSelect></Field>{manageAddress&&addresses.some(a=>a.id===manageAddress)&&<AssignedSchedules key={manageAddress} addressId={manageAddress} initialPersonId={dimension==="people"?chosen?.id:undefined} initialDate={day}/>}</details>}
   {editTarget&&<JobFormDialog planningOnly={applicationView(session,"jobs")} key={editTarget.id} job={editTarget} allowAdminTask={session?.role==="admin"||session?.role==="manager"} open onOpenChange={v=>{if(!v)void navigate({to:"/kalendorius",search:{day}});}}/>}
   {ready&&canCreate&&<Dialog open={create} onOpenChange={v=>{if(!core?.busy){setCreate(v);if(!v&&(search.plan==="1"||search.plan==="task"))void navigate({to:"/kalendorius",search:{addressId:linkedAddress,day}})}}}><DialogContent className="sa-job-dialog max-h-[90dvh] min-w-0 overflow-x-hidden overflow-y-auto overscroll-x-none px-4 py-6 sm:px-6"><DialogHeader><DialogTitle>Pridėti darbą / užduotį</DialogTitle><DialogDescription>Planuokite darbus arba patikrinimus.</DialogDescription></DialogHeader><div className="grid gap-3"><Field label="Ką planuojame?"><SmartSelect className={inputCls} disabled={core?.busy} value={planMode} onChange={x=>setPlanMode(x.target.value as "work"|"task")}><option value="work">Darbas</option><option value="task">Užduotis (patikrinimas)</option></SmartSelect></Field>{planMode==="work"&&<Field label="Periodiškumas"><SmartSelect className={inputCls} disabled={core?.busy} value={cadence} onChange={x=>setCadence(x.target.value as typeof cadence)}><option value="once">Vienkartinis darbas</option>{canSchedule&&<><option value="onceSchedule">Vienkartinis grafikas (su laiku)</option><option value="weekly">Savaitinis darbas</option><option value="biweekly">Kas dvi savaites</option><option value="monthly">Mėnesinis darbas</option></>}</SmartSelect></Field>}<Field label="Adresas"><SmartSelect className={inputCls} value={scheduleAddress} disabled={core?.busy} onChange={x=>setScheduleAddress(x.target.value)}><option value="">Pasirinkite adresą</option>{availableAddresses.map(a=><option key={a.id} value={a.id}>{a.street}, {a.city}</option>)}</SmartSelect></Field></div>{create&&availableAddresses.some(a=>a.id===scheduleAddress)?planMode==="task"||cadence==="once"?<JobFormDialog key={planMode+":"+scheduleAddress} embedded taskMode={planMode==="task"} allowAdminTask={session?.role==="admin"||session?.role==="manager"} planningOnly={applicationView(session,"jobs")} open={create} onOpenChange={v=>{setCreate(v);if(!v&&(search.plan==="1"||search.plan==="task"))void navigate({to:"/kalendorius",search:{addressId:linkedAddress,day}})}} defaultDate={day} manualSelection defaultAddressId={scheduleAddress} defaultPersonId={chosen?.id} defaultResponsibleId={dimension==="people"&&planMode==="task"?personId:undefined}/>:canSchedule&&<WorkAssignmentDialog key={cadence+":"+scheduleAddress} embedded initialRecurrence={cadence==="onceSchedule"?"once":cadence} initialDate={day} address={availableAddresses.find(a=>a.id===scheduleAddress)??null} open initialPersonId={dimension==="people"?chosen?.id:undefined} initialDay={(new Date(day+"T00:00:00Z").getUTCDay()+6)%7+1} onOpenChange={v=>{setCreate(v);if(!v&&(search.plan==="1"||search.plan==="task"))void navigate({to:"/kalendorius",search:{addressId:linkedAddress,day}})}}/>:<DialogFooter><Button variant="outline" type="button" onClick={()=>{setCreate(false);if(search.plan==="1"||search.plan==="task")void navigate({to:"/kalendorius",search:{addressId:linkedAddress,day}})}}>Atšaukti</Button></DialogFooter>}</DialogContent></Dialog>}
   {printing&&chosen&&<EmployeeSchedulePrint person={chosen} jobs={filteredJobs} addresses={addresses} day={day} initialMode={mode} onClose={()=>setPrinting(false)}/>}
 </div>;
}
