import { useState } from "react";
import {useWorkspace} from "@/lib/workspace";
import {applicationEdit,applicationJobAction} from "@/lib/application-access.mjs";
import { ClipboardCheck, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCoreShell,CoreShellStatus } from "@/lib/core-data";
import { JobRow } from "@/components/app/JobRow";
import {InspectionSummary} from "@/components/app/SharedRecordPresentation";
import { JobFormDialog } from "@/components/app/forms";
import { EmptyState, PageHeader, Pill } from "@/components/app/ui-bits";
import { sortJobs } from "@/lib/scheduling";
import { todayISO } from "@/lib/dates";
export function InspectionsCandidate(){return <Inspections/>;}
function Inspections(){
 const {session}=useWorkspace(),canCreate=applicationEdit(session,"inspections")&&applicationJobAction(session,"create");
 const {data:{jobs:allJobs},ready}=useCoreShell();const jobs=allJobs.filter(j=>!j.deletedAt&&!j.archivedAt);const [create,setCreate]=useState(false);
 const list=sortJobs(jobs.filter(j=>j.type==="patikrinimas"||j.inspection!==null),todayISO());
 return <div><PageHeader title="Patikrinimai" subtitle="Darbų kokybės vertinimas ir papildomos patikros" actions={canCreate?<Button disabled={!ready} onClick={()=>setCreate(true)}><Plus/> Naujas patikrinimas</Button>:undefined}/>
 <CoreShellStatus/>{ready&&<><InspectionSummary checked={jobs.filter(j=>j.inspection==="patikrinta").length} repair={jobs.filter(j=>j.inspection==="taisyti").length}/>
 <div className="space-y-2">{list.length?list.map(j=><JobRow key={j.id} job={j} showDate/>):<EmptyState icon={<ClipboardCheck className="size-8"/>} title="Patikrinimų dar nėra" text="Atidarykite darbą ir pasirinkite „Patikrinta“ arba „Reikia taisyti“."/ >}</div>
 {canCreate&&<JobFormDialog open={create} onOpenChange={setCreate} defaultType="patikrinimas"/>}</>}
 </div>;
}