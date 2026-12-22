import {ADMIN_TASK_ID,isAdminTask} from "@/lib/task-instructions.mjs";
import {RemovedJobs} from "@/components/app/RecordTrash";
import {useCoreShell,CoreShellStatus} from "@/lib/core-data";
import {useWorkspace} from "@/lib/workspace";
import {applicationJobAction,applicationView} from "@/lib/application-access.mjs";
import {Link,useRouterState} from "@tanstack/react-router";
import { useState } from "react";
import { Plus, ClipboardList, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";

import {useRouteToast} from "@/lib/route-toast";

import { sortJobs } from "@/lib/scheduling";
import { addDays, startOfWeek, todayISO } from "@/lib/dates";
import { workDay,dayOutcome } from "@/lib/job-day-outcomes.mjs";
import {linkedWorkDay} from "@/lib/calendar-presentation.mjs";
import { JOB_TYPE_LABEL } from "@/lib/types";
import { JobRow } from "@/components/app/JobRow";
import {JobListControls} from "@/components/app/SharedJobListControls";
import { JobFormDialog } from "@/components/app/forms";
import { EmptyState, PageHeader, inputCls } from "@/components/app/ui-bits";

export function JobsCandidate(){return <Jobs/>;}
type View = "today" | "done" | "missed" | "all" | "archive" | "removed";
type DateRange = "today" | "yesterday" | "week" | "custom" | "all";
export function finishedInRange(completedAt: string | undefined, range: DateRange, today: string, from: string, to: string): boolean {
  if (!completedAt) return range === "all";
  const iso = new Date(completedAt);
  if (Number.isNaN(iso.getTime())) return range === "all";
  const day = [iso.getFullYear(),String(iso.getMonth()+1).padStart(2,"0"),String(iso.getDate()).padStart(2,"0")].join("-");
  if (range === "today") return day === today;
  if (range === "yesterday") return day === addDays(today,-1);
  if (range === "week") return day >= startOfWeek(today) && day <= today;
  if (range === "custom") return (!from || day >= from) && (!to || day <= to);
  return true;
}
function Jobs() {
 const toast=useRouteToast();
  const {data:{jobs,addresses,people},busy,mutate,ready}=useCoreShell();
  const {session}=useWorkspace();const employee=!applicationJobAction(session,"create"),canRestoreDeleted=applicationJobAction(session,"restoreDeleted");
  const calendarPlanningHome=applicationView(session,"calendar");
  const [q, setQ] = useState("");
  const [type, setType] = useState("");
  const [personFilter,setPersonFilter]=useState("");
  const personOptions=[...people.filter(p=>["darbuotojas","vadybininkas"].includes(p.role)&&p.status!=="nebedirba").map(p=>({id:p.id,name:p.name})),...(session?.role==="admin"||session?.role==="manager"?[{id:ADMIN_TASK_ID,name:"Administratorius"}]:[])].sort((a,b)=>a.name.localeCompare(b.name,"lt"));
  const [view, setView] = useState<View>("today");
  const [doneRange, setDoneRange] = useState<DateRange>("today");
  const [from,setFrom] = useState("");
  const [to,setTo] = useState("");
  const [open, setOpen] = useState(false);
  const today = workDay();
  const search=useRouterState({select:r=>r.location.search}) as {jobId?:unknown;day?:unknown};
  const linkedJob=typeof search.jobId==="string"?search.jobId:"";
  const linkedDay=linkedWorkDay(search.day);
  const [outcomeDate,setOutcomeDate]=useState(today);
  const [outcomeKind,setOutcomeKind]=useState<"missed"|"cancelled">("missed");
  const active = jobs.filter(j => !j.archivedAt && !j.deletedAt);
  const pending = active.filter(j => ["pending","overdue"].includes(dayOutcome(j,today,today)));
  const done = active.filter(j => j.status === "atlikta");
  const tabs: {id:View; title:string; count:number}[] = [
    {id:"today",title:"Šiandien",count:pending.length},
    {id:"done",title:"Atlikti",count:done.length},
    {id:"missed",title:"Neatlikti",count:jobs.filter(j=>dayOutcome(j,outcomeDate,today)===outcomeKind).length},
    {id:"all",title:"Visi darbai",count:active.length},
  ];
  const filtered = jobs.filter(j => {
    if (view === "removed"){if(!j.deletedAt)return false;}
    else if(j.deletedAt)return false;
    if (view === "archive") { if(!j.archivedAt) return false; }
    else if (view!=="removed"&&view!=="missed"&&j.archivedAt) return false;
    if (view === "today" && !["pending","overdue"].includes(dayOutcome(j,today,today))) return false;
    if(view==="missed"&&dayOutcome(j,outcomeDate,today)!==outcomeKind)return false;
    if (view === "done" && !(j.status === "atlikta" && finishedInRange(j.completedAt,doneRange,today,from,to))) return false;
    const a = addresses.find(x => x.id === j.addressId);
    const hay = [a?.street,a?.city,j.worker].join(" ").toLocaleLowerCase("lt");
    return hay.includes(q.toLocaleLowerCase("lt")) && (!type || j.type === type) && (!personFilter||(personFilter===ADMIN_TASK_ID?isAdminTask(j):j.assignedPersonId===personFilter||j.managerId===personFilter||!j.assignedPersonId&&j.worker&&people.find(p=>p.id===personFilter)?.name===j.worker));
  });
  const list = linkedJob?jobs.filter(j=>j.id===linkedJob&&!j.deletedAt):view === "archive"
    ? filtered.sort((a,b)=>(b.archivedAt||"").localeCompare(a.archivedAt||""))
    : view==="removed"?filtered.sort((a,b)=>(b.deletedAt||"").localeCompare(a.deletedAt||""))
    : sortJobs(filtered,today);
  return <div>
    <PageHeader title="Darbai" subtitle={ready?`Šiandien liko: ${pending.length} · Atlikta: ${done.length}`:"Darbų sąrašas"}
      actions={!employee?(calendarPlanningHome?<Button asChild variant="outline"><Link to="/kalendorius">Planuoti kalendoriuje</Link></Button>:<Button disabled={!ready} onClick={() => setOpen(true)}><Plus /> Naujas darbas</Button>):undefined}/>
    {linkedJob?<div className="mb-3 flex items-center justify-between gap-2 text-sm"><span>Pasirinktas darbas{linkedDay?" · "+linkedDay:""}</span><Link to="/darbai" search={{}} className="font-semibold text-primary underline">Visi darbai</Link></div>:<JobListControls dataPending={!ready} {...{tabs,view,setView,doneRange,setDoneRange,from,setFrom,to,setTo,q,setQ,type,setType,personFilter,setPersonFilter,personOptions}}/>}
    {!linkedJob&&view==="missed"&&<div className="mb-3 grid gap-2 sm:grid-cols-2"><label className="text-sm">Diena<input aria-label="Neatlikto darbo data" type="date" className={inputCls} value={outcomeDate} max={today} onChange={e=>{if(e.target.value)setOutcomeDate(e.target.value)}}/></label><label className="text-sm">Būsena<select className={inputCls} value={outcomeKind} onChange={e=>setOutcomeKind(e.target.value as "missed"|"cancelled")}><option value="missed">Neatlikti</option><option value="cancelled">Atšaukti</option></select></label></div>}
    <CoreShellStatus/>
    {ready&&<><div className="space-y-2">
      {list.length ? list.map(j=>!linkedJob&&view==="removed"?<div key={j.id} className="card-surface space-y-2 p-4">
          <p className="font-semibold">{addresses.find(a=>a.id===j.addressId)?.street||"Nežinomas adresas"}</p>
          <p className="text-sm text-muted-foreground">{JOB_TYPE_LABEL[j.type]} · {j.date} · {j.worker||"Nepriskirta"}</p>
          <p className="text-xs text-muted-foreground">Pašalintas darbas. Adresas ir kiti darbai nebuvo ištrinti.</p>
          {canRestoreDeleted&&<Button variant="outline" className="min-h-11" disabled={busy} onClick={async()=>{try{await mutate("jobs",{action:"restoreDeleted",id:j.id,expectedUpdatedAt:j.updatedAt});toast.success("Tas pats darbas atkurtas su visa istorija");}catch{toast.error("Darbo atkūrimas nepatvirtintas.");}}}><RotateCcw className="size-4"/> Atkurti šį darbą</Button>}
        </div>:(()=>{const executionDay=linkedJob?(linkedDay||j.date):view==="today"?today:view==="missed"?outcomeDate:j.status==="atlikta"?(j.completedAt?workDay(j.completedAt):j.date):j.date>today?j.date:today;const outcome=!linkedJob&&view==="archive"?undefined:dayOutcome(j,executionDay,today)??undefined;return <JobRow key={j.id} job={j} showDate surface="execution" inspectionDate={executionDay} calendarOutcome={outcome} calendarToday={today}/>;})())
       : <EmptyState icon={<ClipboardList className="size-8"/>}
           title={linkedJob?"Pasirinktas darbas nepasiekiamas":view==="today"?"Šiandien neatliktų darbų nėra":view==="done"?"Atliktų darbų pagal filtrą nėra":"Darbų nerasta"}/>}
    </div>
    {!linkedJob&&<div className="mt-5 flex flex-wrap gap-4 text-sm">
      <button type="button" className="text-muted-foreground underline" onClick={()=>setView(view==="archive"?"all":"archive")}>
        {view==="archive"?"Grįžti į visus darbus":`Archyvas (${jobs.filter(j=>j.archivedAt&&!j.deletedAt).length})`}
      </button>

    </div>}
    {!linkedJob&&view==="archive"&&canRestoreDeleted&&jobs.some(j=>j.deletedAt)&&<RemovedJobs/>}
    {!employee&&!calendarPlanningHome&&<JobFormDialog open={open} onOpenChange={setOpen}/>}</>}
  </div>;
}
