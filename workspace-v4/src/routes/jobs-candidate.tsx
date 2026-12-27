import {ADMIN_TASK_ID} from "@/lib/task-instructions.mjs";
import {RemovedJobs} from "@/components/app/RecordTrash";
import {useCoreShell,CoreShellStatus} from "@/lib/core-data";
import {useWorkspace} from "@/lib/workspace";
import {applicationJobAction,applicationView} from "@/lib/application-access.mjs";
import {Link,useRouterState} from "@tanstack/react-router";
import { useState } from "react";
import {useSessionViewState} from "@/lib/session-navigation.tsx";
import { Plus, ClipboardList, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";

import {useRouteToast} from "@/lib/route-toast";

import { sortJobs } from "@/lib/scheduling";
import { addDays, startOfWeek, todayISO } from "@/lib/dates";
import { workDay,dayOutcome,cancellationEvent } from "@/lib/job-day-outcomes.mjs";
import { jobListBuckets,matchesJobPerson,completedWorkDay,defaultJobPerson,OWN_PERSON_UNAVAILABLE } from "@/lib/job-list-filter.mjs";
import {linkedWorkDay} from "@/lib/calendar-presentation.mjs";
import { JOB_TYPE_LABEL } from "@/lib/types";
import { JobRow } from "@/components/app/JobRow";
import {JobListControls} from "@/components/app/SharedJobListControls";
import { JobFormDialog } from "@/components/app/forms";
import { EmptyState, PageHeader, inputCls } from "@/components/app/ui-bits";

export function JobsCandidate(){return <Jobs/>;}
type View = "today" | "done" | "missed" | "cancelled" | "all" | "archive" | "removed";
type DateRange = "today" | "yesterday" | "week" | "custom" | "all";
export function finishedInRange(completedAt: string | undefined, range: DateRange, today: string, from: string, to: string): boolean {
  const day = completedWorkDay(completedAt);
  if (!day) return range === "all";
  if (range === "today") return day === today;
  if (range === "yesterday") return day === addDays(today,-1);
  if (range === "week") return day >= startOfWeek(today) && day <= today;
  if (range === "custom") return (!from || day >= from) && (!to || day <= to);
  return true;
}
function Jobs() {
 const toast=useRouteToast();
  const {data:{jobs,addresses,people},busy,mutate,ready,recordHidden}=useCoreShell();
  const {session}=useWorkspace();const employee=!applicationJobAction(session,"create"),canRestoreDeleted=applicationJobAction(session,"restoreDeleted");
  const calendarPlanningHome=applicationView(session,"calendar");
  const [q,setQ]=useSessionViewState("jobs.q","");
  const [type,setType]=useSessionViewState("jobs.type","");
  const ownPerson=defaultJobPerson(session);
  const [personFilter,setPersonFilter]=useSessionViewState("jobs.person",ownPerson);
  const personOptions=[...people.filter(p=>["darbuotojas","vadybininkas"].includes(p.role)&&p.status!=="nebedirba").map(p=>({id:p.id,name:p.name})),...(session?.role==="admin"||session?.role==="manager"?[{id:ADMIN_TASK_ID,name:"Administratorius"}]:[])].sort((a,b)=>a.name.localeCompare(b.name,"lt"));
  if(!personOptions.some(p=>p.id===ownPerson))personOptions.unshift({id:ownPerson,name:ownPerson===OWN_PERSON_UNAVAILABLE?"Mano darbai (ryšys nepatvirtintas)":"Mano darbai"});
  const [view,setView]=useSessionViewState<View>("jobs.view","today");
  const [doneRange,setDoneRange]=useSessionViewState<DateRange>("jobs.doneRange","today");
  const [from,setFrom]=useSessionViewState("jobs.from","");
  const [to,setTo]=useSessionViewState("jobs.to","");
  const [open, setOpen] = useState(false);
  const today = workDay();
  const search=useRouterState({select:r=>r.location.search}) as {jobId?:unknown;day?:unknown};
  const linkedJob=typeof search.jobId==="string"?search.jobId:"";
  const linkedDay=linkedWorkDay(search.day);
  const [outcomeDate,setOutcomeDate]=useSessionViewState("jobs.outcomeDate",today);
  // One filtered snapshot supplies both the badges and the visible lists.
  const selectedPersonName=personFilter===ownPerson?undefined:people.find(p=>p.id===personFilter)?.name;
  const matching = jobs.filter(j => {
    const a = addresses.find(x => x.id === j.addressId);
    const hay = [a?.street,a?.city,j.worker].join(" ").toLocaleLowerCase("lt");
    return hay.includes(q.toLocaleLowerCase("lt")) && (!type || j.type === type) && matchesJobPerson(j,personFilter,selectedPersonName);
  });
  const buckets = jobListBuckets(matching,today,j=>dayOutcome(j,outcomeDate,today)==="missed",j=>finishedInRange(j.completedAt,doneRange,today,from,to));
  const pending=buckets.today,done=buckets.done;
  const tabs: {id:View; title:string; count:number}[] = [
    {id:"today",title:"Šiandien",count:buckets.today.length},
    {id:"done",title:"Atlikti",count:buckets.done.length},
    {id:"missed",title:"Neatlikti",count:buckets.missed.length},
    {id:"cancelled",title:"Atšaukti",count:buckets.cancelled.length},
    {id:"all",title:"Visi darbai",count:buckets.all.length},
  ];
  const filtered = buckets[view];
  const list = linkedJob?jobs.filter(j=>j.id===linkedJob&&!j.deletedAt):view === "archive"
    ? filtered.sort((a,b)=>(b.archivedAt||"").localeCompare(a.archivedAt||""))
    : view==="removed"?filtered.sort((a,b)=>(b.deletedAt||"").localeCompare(a.deletedAt||""))
    : (view==="missed"||view==="cancelled")?[...sortJobs(filtered,today),...filtered.filter(j=>j.archivedAt&&!j.deletedAt).sort((a,b)=>(b.archivedAt||"").localeCompare(a.archivedAt||""))]
    : sortJobs(filtered,today);
  const visibleList=list.filter(j=>!recordHidden("jobs",j.id));
  return <div>
    <PageHeader title="Darbai" subtitle={ready?`Šiandien liko: ${pending.length} · Atlikta: ${done.length}`:"Darbų sąrašas"}
      actions={!employee?(calendarPlanningHome?<Button asChild variant="outline"><Link to="/kalendorius">Planuoti darbus</Link></Button>:<Button disabled={!ready} onClick={() => setOpen(true)}><Plus /> Naujas darbas</Button>):undefined}/>
    {linkedJob?<div className="mb-3 flex items-center justify-between gap-2 text-sm"><span>Pasirinktas darbas{linkedDay?" · "+linkedDay:""}</span><Link to="/darbai" search={{}} className="font-semibold text-primary underline">Visi darbai</Link></div>:<JobListControls dataPending={!ready} {...{tabs,view,setView,doneRange,setDoneRange,from,setFrom,to,setTo,q,setQ,type,setType,personFilter,setPersonFilter,personOptions}}/>}
    {!linkedJob&&view==="missed"&&<div className="mb-3 grid gap-2 sm:grid-cols-2"><label className="text-sm">Diena<input aria-label="Neatlikto darbo data" type="date" className={inputCls} value={outcomeDate} max={today} onChange={e=>{if(e.target.value)setOutcomeDate(e.target.value)}}/></label></div>}
    <CoreShellStatus/>
    {ready&&<><div className="space-y-2">
      {visibleList.length ? visibleList.map(j=>!linkedJob&&view==="removed"?<div key={j.id} className="card-surface space-y-2 p-4">
          <p className="font-semibold">{addresses.find(a=>a.id===j.addressId)?.street||"Nežinomas adresas"}</p>
          <p className="text-sm text-muted-foreground">{JOB_TYPE_LABEL[j.type]} · {j.date} · {j.worker||"Nepriskirta"}</p>
          <p className="text-xs text-muted-foreground">Pašalintas darbas. Adresas ir kiti darbai nebuvo ištrinti.</p>
          {canRestoreDeleted&&<Button variant="outline" className="min-h-11" disabled={busy} onClick={async()=>{try{await mutate("jobs",{action:"restoreDeleted",id:j.id,expectedUpdatedAt:j.updatedAt});toast.success("Tas pats darbas atkurtas su visa istorija");}catch{toast.error("Darbo atkūrimas nepatvirtintas.");}}}><RotateCcw className="size-4"/> Atkurti šį darbą</Button>}
        </div>:(()=>{const executionDay=linkedJob?(linkedDay||j.date):view==="today"?today:view==="missed"?outcomeDate:view==="cancelled"?(cancellationEvent(j)?.workDay||j.date):j.status==="atlikta"?(j.completedAt?workDay(j.completedAt):j.date):j.date>today?j.date:today;const outcome=!linkedJob&&view==="cancelled"?"cancelled":!linkedJob&&view==="archive"?undefined:dayOutcome(j,executionDay,today)??undefined;return <JobRow key={j.id} job={j} showDate surface="execution" inspectionDate={executionDay} calendarOutcome={outcome} calendarToday={today}/>;})())
       : list.length?<p role="status" className="text-sm text-muted-foreground">Vykdomas veiksmas…</p>: <EmptyState icon={<ClipboardList className="size-8"/>}
           title={linkedJob?"Pasirinktas darbas nepasiekiamas":view==="today"?"Šiandien neatliktų darbų nėra":view==="done"?"Atliktų darbų pagal filtrą nėra":"Darbų nerasta"}/>}
    </div>
    {!linkedJob&&<div className="mt-5 flex flex-wrap gap-4 text-sm">
      <button type="button" className="text-muted-foreground underline" onClick={()=>setView(view==="archive"?"all":"archive")}>
        {view==="archive"?"Grįžti į visus darbus":`Archyvas (${buckets.archive.length})`}
      </button>

    </div>}
    {!linkedJob&&view==="archive"&&canRestoreDeleted&&jobs.some(j=>j.deletedAt)&&<RemovedJobs/>}
    {!employee&&!calendarPlanningHome&&<JobFormDialog allowAdminTask={session?.role==="admin"||session?.role==="manager"} open={open} onOpenChange={setOpen}/>}</>}
  </div>;
}
