import {useRef,useState} from "react";
import {CalendarDays} from "lucide-react";
import {useCoreData,type CoreSchedule} from "@/lib/core-data";
import {useWorkspace} from "@/lib/workspace";
import {applicationScheduleEdit,applicationView} from "@/lib/application-access.mjs";
import {addressServiceContext} from "@/lib/address-card-access.mjs";
import {scheduleTypeRepairDraft} from "@/lib/schedule-type-repair.mjs";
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
 const [repair,setRepair]=useState<{rule:CoreSchedule;draft:Omit<CoreSchedule,"id"|"active"|"created_at"|"updated_at">}|null>(null);
 const [customEdit,setCustomEdit]=useState<CoreSchedule|null>(null);
 const a=addresses.find(a=>a.id===addressId);
 if(!a)return null;
 const ready=applicationView(session,"people")&&(applicationView(session,"calendar")||applicationView(session,"jobs")),editable=ready&&applicationScheduleEdit(session)&&!a.archivedAt&&!a.deletedAt&&!["sustabdytas","nebeaptarnaujamas"].includes(a.status);
 const context=addressServiceContext(people,jobs,schedules,todayISO(),{showPeople:ready,showJobs:ready}).get(a.id);
 const customRules=ready?schedules.filter(r=>r.active&&r.address_id===a.id&&r.service_types.includes("kita")):[];
 const correctionRules=ready?schedules.filter(r=>!r.service_types.includes("kita")&&r.active&&r.address_id===a.id&&(r.recurrence!=="once"||!!r.single_date&&r.single_date>todayISO())):[];
 const corrections=correctionRules.map(rule=>({rule,target:a.type==="abu"?(rule.service_types[0]==="laiptine"?"teritorija":"laiptine"):a.type})).map(({rule,target})=>({rule,target,draft:scheduleTypeRepairDraft(rule,a,target)})).filter(c=>c.draft);
 const incompatible=correctionRules.filter(r=>a.type!=="abu"&&r.service_types.some(t=>t!==a.type)&&!corrections.some(c=>c.rule.id===r.id));
 const remove=async(service:Service,rules:CoreSchedule[])=>{if(!editable||busy||lock.current||!rules.length)return;lock.current=true;try{const r=rules[0];if(!await ask({title:"Pašalinti darbuotojo priskyrimą?",text:"Nuo rytojaus. Atlikti darbai, nuotraukos ir darbuotojo paskyra lieka; jau pakeisti būsimi darbai saugomi.",confirmLabel:"Pašalinti priskyrimą",confirmVariant:"destructive"}))return;const v=await mutate("schedules",{action:"change",operation:"remove",scope:"assignment",id:r.id,expectedUpdatedAt:r.updated_at,confirmed:true,service,groupRules:assignmentRefs(rules)});toast.success("Priskyrimas pašalintas."+(v.preserved?" Išsaugoti ankstesni pakeisti darbai: "+v.preserved+".":""));}catch(e){toast.error(assignmentError(e));}finally{lock.current=false;}};
 return <section className="card-surface mt-5 space-y-3 p-4 sm:p-5"><h2 className="flex items-center gap-2 text-lg font-semibold"><CalendarDays className="size-5"/> Priskyrimai</h2><div className="grid gap-3 md:grid-cols-2">{(["laiptine","teritorija"] as const).filter(service=>a.type==="abu"||a.type===service).map(service=><section key={service} className="rounded-lg border p-3 text-xs"><h3 className="flex items-center gap-2 text-sm font-semibold"><ServiceTypePill type={service} label={service==="laiptine"?"Laiptinės":"Teritorija"}/></h3><ServiceAssignmentPanel service={service} data={context?.[service]} ready={ready} restricted={!ready} editable={editable} onServiceAssign={s=>{if(!busy)setEdit({service:s})}} onServiceEdit={(s,rules)=>{if(!busy)setEdit({service:s,rules})}} onServiceTransfer={(s,rules)=>{if(!busy)setTransfer({service:s,rules})}} onServiceRemove={(s,rules)=>void remove(s,rules)}/></section>)}</div>
 {customRules.length>0&&<section className="rounded-lg border p-3 space-y-2"><h3 className="font-semibold text-sm">Kiti darbai</h3>{customRules.map(r=><div key={r.id} className="flex items-center justify-between border-t pt-2 gap-2 text-sm"><div>{r.notes.split("\n")[0].replace(/^Darbo pavadinimas: /,"")} · {people.find(p=>p.id===r.person_id)?.name}</div>{editable&&<div className="flex gap-1"><button type="button" className="rounded border px-2 py-1" onClick={()=>setCustomEdit(r)}>Redaguoti</button><button type="button" className="rounded border px-2 py-1" disabled={busy} onClick={async()=>{if(!await ask({title:"Pašalinti individualų grafiką?",text:"Atlikti darbai ir istorija lieka.",confirmLabel:"Pašalinti",confirmVariant:"destructive"}))return;try{await mutate("schedules",{action:"change",operation:"remove",scope:"rule",id:r.id,expectedUpdatedAt:r.updated_at,confirmed:true});toast.success("Grafikas pašalintas.");}catch{toast.error("Grafiko pašalinimas nepatvirtintas.");}}}>Pašalinti</button></div>}</div>)}</section>}{customEdit&&editable&&<WorkAssignmentDialog address={a} open editRule={customEdit} onOpenChange={v=>{if(!v)setCustomEdit(null)}}/>}
 {corrections.length>0&&<details className="rounded-lg border p-3 text-sm" open={a.type!=="abu"||undefined}><summary className="cursor-pointer font-semibold">Valymo tipo keitimas ({corrections.length})</summary><p className="my-2 text-muted-foreground">Keičiamas tik pasirinktas būsimas grafikas. Darbuotojas, dienos ir istorija išsaugomi; konfliktai stabdo pakeitimą.</p>{corrections.map(({rule,target,draft})=><div key={rule.id} className="flex flex-wrap items-center justify-between gap-2 border-t py-2"><span>{people.find(p=>p.id===rule.person_id)?.name||"Darbuotojas"} · {rule.service_types[0]==="laiptine"?"Laiptinės":"Teritorija"} → {target==="laiptine"?"Laiptinės":"Teritorija"}</span>{editable&&<button type="button" className="rounded-lg border px-3 py-2 font-medium" disabled={busy} onClick={()=>setRepair({rule,draft})}>Keisti tipą</button>}</div>)}</details>}
 {incompatible.length>0&&<p role="alert" className="rounded-lg border border-amber-400 p-3 text-sm">Yra kelių tipų nesuderinamų grafikų. Jų duomenys nekeičiami automatiškai; patikrinkite objekto tipą ir atskirus priskyrimus.</p>}
 {repair&&editable&&<WorkAssignmentDialog address={a} open editRule={repair.rule} repairDraft={repair.draft} onOpenChange={v=>{if(!v)setRepair(null)}}/>}
 {edit&&editable&&<WorkAssignmentDialog address={a} open service={edit.service} initialPersonId={edit.rules?.length?undefined:initialPersonId} initialDate={edit.rules?.length?undefined:initialDate} initialDay={initialDate?(new Date(initialDate+"T00:00:00Z").getUTCDay()+6)%7+1:undefined} editRule={edit.rules?.[0]} groupRules={edit.rules} onOpenChange={v=>{if(!v)setEdit(null)}}/>}
 {transfer&&editable&&<AddressScheduleTransferDialog address={a} {...transfer} onClose={()=>setTransfer(null)}/>}
 </section>;
}
