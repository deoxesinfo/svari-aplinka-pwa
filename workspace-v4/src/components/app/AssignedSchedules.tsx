import {useRef,useState} from "react";
import {CalendarDays} from "lucide-react";
import {useCoreData,type CoreSchedule} from "@/lib/core-data";
import {useWorkspace} from "@/lib/workspace";
import {applicationScheduleEdit,applicationView} from "@/lib/application-access.mjs";
import {addressServiceContext} from "@/lib/address-card-access.mjs";
import {todayISO} from "@/lib/dates";
import {assignmentRefs,assignmentError} from "@/lib/service-assignment.mjs";
import {useRouteToast} from "@/lib/route-toast";
import {useAppConfirm} from "./AppConfirmProvider";
import {ServiceTypePill} from "./ui-bits";
import {ServiceAssignmentPanel,type Service} from "./ServiceAssignmentPanel";
import {WorkAssignmentDialog} from "./WorkAssignmentDialog";
import {AddressScheduleTransferDialog} from "./AddressScheduleTransferDialog";
export function AssignedSchedules({addressId,initialPersonId,initialDate}:{addressId:string;initialPersonId?:string;initialDate?:string}){
 const {data:{addresses,people,jobs,schedules},busy,mutate}=useCoreData(),{session}=useWorkspace(),ask=useAppConfirm(),toast=useRouteToast(),lock=useRef(false);
 const [edit,setEdit]=useState<{service:Service;rules?:CoreSchedule[]}|null>(null),[transfer,setTransfer]=useState<{service:Service;rules:CoreSchedule[]}|null>(null);
 const a=addresses.find(a=>a.id===addressId);
 if(!a)return null;
 const ready=applicationView(session,"people")&&(applicationView(session,"calendar")||applicationView(session,"jobs")),editable=ready&&applicationScheduleEdit(session)&&!a.archivedAt&&!a.deletedAt&&!["sustabdytas","nebeaptarnaujamas"].includes(a.status);
 const context=addressServiceContext(people,jobs,schedules,todayISO(),{showPeople:ready,showJobs:ready}).get(a.id);
 const remove=async(service:Service,rules:CoreSchedule[])=>{if(!editable||busy||lock.current||!rules.length)return;lock.current=true;try{const r=rules[0];if(!await ask({title:"Pašalinti darbuotojo priskyrimą?",text:"Nuo rytojaus. Atlikti darbai, nuotraukos ir darbuotojo paskyra lieka; jau pakeisti būsimi darbai saugomi.",confirmLabel:"Pašalinti priskyrimą",confirmVariant:"destructive"}))return;const v=await mutate("schedules",{action:"change",operation:"remove",scope:"assignment",id:r.id,expectedUpdatedAt:r.updated_at,confirmed:true,service,groupRules:assignmentRefs(rules)});toast.success("Priskyrimas pašalintas."+(v.preserved?" Išsaugoti ankstesni pakeisti darbai: "+v.preserved+".":""));}catch(e){toast.error(assignmentError(e));}finally{lock.current=false;}};
 return <section className="card-surface mt-5 space-y-3 p-4 sm:p-5"><h2 className="flex items-center gap-2 text-lg font-semibold"><CalendarDays className="size-5"/> Priskyrimai</h2><div className="grid gap-3 md:grid-cols-2">{(["laiptine","teritorija"] as const).filter(service=>a.type==="abu"||a.type===service).map(service=><section key={service} className="rounded-lg border p-3 text-xs"><h3 className="flex items-center gap-2 text-sm font-semibold"><ServiceTypePill type={service} label={service==="laiptine"?"Laiptinės":"Teritorija"}/></h3><ServiceAssignmentPanel service={service} data={context?.[service]} ready={ready} restricted={!ready} editable={editable} onServiceAssign={s=>{if(!busy)setEdit({service:s})}} onServiceEdit={(s,rules)=>{if(!busy)setEdit({service:s,rules})}} onServiceTransfer={(s,rules)=>{if(!busy)setTransfer({service:s,rules})}} onServiceRemove={(s,rules)=>void remove(s,rules)}/></section>)}</div>
 {edit&&editable&&<WorkAssignmentDialog address={a} open service={edit.service} initialPersonId={edit.rules?.length?undefined:initialPersonId} initialDate={edit.rules?.length?undefined:initialDate} initialDay={initialDate?(new Date(initialDate+"T00:00:00Z").getUTCDay()+6)%7+1:undefined} editRule={edit.rules?.[0]} groupRules={edit.rules} onOpenChange={v=>{if(!v)setEdit(null)}}/>}
 {transfer&&editable&&<AddressScheduleTransferDialog address={a} {...transfer} onClose={()=>setTransfer(null)}/>}
 </section>;
}
