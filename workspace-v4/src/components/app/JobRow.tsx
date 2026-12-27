import {SmartSelect} from "@/components/ui/smart-select";
import {entranceNumbersFor,selectedEntranceInfo,isStairJob,territoryAccessInfo} from "@/lib/job-entrances.mjs";
import {isAdminTask,isAdminResponsible,displayJobInstructions} from "@/lib/task-instructions.mjs";
import { useRef, useState, type TouchEvent } from "react";
import {useNavigate} from "@tanstack/react-router";
import { toast } from "sonner";
import {WorkerCompletion} from "./WorkerCompletion";
import { JobDetailDialog } from "./JobDetailDialog";
import {JobQuickActions} from "./JobQuickActions";
import {jobNoteCount} from "./JobNotes";
import {pendingPhotos,updateHeld} from "@/lib/pwa-update-contract.mjs";
import { JobFormDialog } from "./forms";
import { Confirm,Pill,ServiceTypePill,AccessCode } from "./ui-bits";
import {JobCardHeading,CalendarOutcomeButtons} from "./SharedRecordPresentation";
import { Check, Camera, MessageSquare, User, AlertTriangle, ChevronRight, Star, MoreHorizontal, Pencil, Archive, ArchiveRestore, Trash2, ClipboardCheck,ArrowLeftRight,RotateCw,X,Clock3,RefreshCcw } from "lucide-react";
import {useCoreData,type CoreJob} from "@/lib/core-data";
import {workDay,isCancelledJob,canActOnDay,canCompleteOnDay,canCancelOnDay,undoTarget} from "@/lib/job-day-outcomes.mjs";
import { isOverdue } from "@/lib/scheduling";
import { fmtShort, overdueLabel, todayISO } from "@/lib/dates";
import type { Job } from "@/lib/types";
import { cn } from "@/lib/utils";
import { MapsLink,MapPinLink } from "./MapsLink";
import { Button } from "@/components/ui/button";
import {Dialog,DialogContent,DialogHeader,DialogTitle,DialogDescription} from "@/components/ui/dialog";
import { hasConfirmedPin } from "@/lib/address-gps";
import {useAppConfirm} from "./AppConfirmProvider";
import {usePhotoCount} from "@/lib/photo-counts";
import {useWorkspace} from "@/lib/workspace";
import {applicationJobAction,applicationEdit,applicationView,applicationActionBusy,canonicalWorkSurface} from "@/lib/application-access.mjs";

export function JobRow({ job, showDate, inspectionDate,calendarOutcome,calendarToday,surface="legacy" }: { job: CoreJob; showDate?: boolean; inspectionDate?: string; calendarOutcome?:"pending"|"done"|"missed"|"overdue"|"cancelled"; calendarToday?:string;surface?:"legacy"|"execution"|"planning" }) {
  const {data:{addresses,people},busy,foregroundBusy,mutate,fastBusy,jobPending,recordHidden,mutateJobOutcome,refreshWorkerCompletion}=useCoreData();
  const {session}=useWorkspace(),navigate=useNavigate();
  // Respect independent module grants. Calendar-only managers retain their existing narrow actions.
  const {planningOnly,editInCalendar}=canonicalWorkSurface(session,surface);
  const canEditJob=applicationJobAction(session,"update"),canArchive=!planningOnly&&applicationJobAction(session,"archive"),canPurge=!planningOnly&&applicationJobAction(session,"purge"),canPlan=surface!=="execution"&&applicationJobAction(session,"create")&&applicationEdit(session,"inspections"),canTransfer=surface!=="execution"&&applicationJobAction(session,"transfer"),canTemporary=applicationJobAction(session,"temporaryTransfer"),canOutcome=!planningOnly&&applicationJobAction(session,"status");
  const inspectionProof=!planningOnly&&job.type==="patikrinimas"&&job.status==="laukia"&&(session?.role==="admin"&&isAdminTask(job)||session?.role==="manager"&&job.canCompleteInspection===true)&&applicationEdit(session,"jobs")&&applicationEdit(session,"photos");
  const ownProof=!planningOnly&&!canOutcome&&job.canCompleteOwn===true&&applicationEdit(session,"jobs")&&applicationEdit(session,"photos");
  const outcomeBusy=applicationActionBusy({foregroundBusy,fastBusy,rowPending:jobPending(job.id)});
  const ask=useAppConfirm();
  const [transferOpen,setTransferOpen]=useState(false),[target,setTarget]=useState(""),[temporary,setTemporary]=useState({firstName:"",lastName:"",phone:"",email:"",notes:""});
  const employee=!(canArchive||canEditJob||canPurge);const photoCount=usePhotoCount("jobs",job.id);
  const [detailsOpen,setDetailsOpen]=useState(false);
  const [editing,setEditing]=useState(false);
  const [inspectionOpen,setInspectionOpen]=useState(false);
  const [actionsOpen,setActionsOpen]=useState(false);
  const [deleteOpen,setDeleteOpen]=useState(false);
  const touch=useRef<{x:number;y:number}|null>(null);
  const justSwiped=useRef(false);
  const today=calendarToday??workDay();
  const openExecution=()=>void navigate({to:"/darbai",search:{jobId:job.id,day:inspectionDate??job.date}});
  const openEdit=()=>{setActionsOpen(false);if(editInCalendar)void navigate({to:"/kalendorius",search:{editJobId:job.id,day:inspectionDate??job.date}});else setEditing(true);};
  const address=addresses.find(a=>a.id===job.addressId);
  const done=calendarOutcome?calendarOutcome==="done":job.status==="atlikta";
  const cardEntrances=job.assignedEntrances??(address&&(isStairJob(job.type)||job.type==="patikrinimas")?selectedEntranceInfo(address,job.entranceNumbers??entranceNumbersFor(address)):[]);
  const cardTerritory=job.assignedTerritoryAccess??territoryAccessInfo(address,job.type==="patikrinimas"?"abu":job.type,job.entranceNumbers);
  const overdueCard=calendarOutcome==="overdue";
  const actionable=(calendarOutcome==="pending"||overdueCard)&&!!inspectionDate&&canActOnDay(job,inspectionDate,today);
  const completable=(calendarOutcome==="pending"||overdueCard)&&!!inspectionDate&&(canOutcome?canCompleteOnDay(job,inspectionDate,today):(ownProof||inspectionProof)&&actionable);
  const undoable=!!inspectionDate&&!!undoTarget(job,inspectionDate,today)&&(calendarOutcome==="done"||calendarOutcome==="missed");
  const transferAllowed=(calendarOutcome==="pending"||overdueCard)&&job.status==="laukia"&&!job.archivedAt&&!job.deletedAt;
  async function markOutcome(missed:boolean){if(outcomeBusy||!(missed?actionable:completable))return;if(!missed&&(ownProof||inspectionProof))return;if(!canOutcome)return;
   if(!missed&&(address?.gpsProtectionEnabled===true||job.gpsRequired===true))return;
   if(missed&&inspectionDate!==today&&!await ask({title:"Perkelti vėluojantį darbą dar viena diena?",text:"Bus fiksuojamas šiandienos sprendimas dėl pasirinktos dienos.",confirmLabel:"Neatlikta"}))return;
   const numbers=["laiptine","abu"].includes(job.type)?job.entranceNumbers??[]:[];
   try{await mutateJobOutcome(job,missed?{action:"missed",id:job.id,expectedUpdatedAt:job.updatedAt,day:inspectionDate}:{action:"status",id:job.id,expectedUpdatedAt:job.updatedAt,status:"atlikta",...(numbers.length?{completedEntranceNumbers:numbers,...(job.type==="abu"?{territoryCompleted:true}:{})}:{})});if(missed)toast.success("Darbas perkeltas į kitą dieną");return true;}catch{toast.error("Darbo būsena nepatvirtinta. Patikrinkite duomenis.");return false;}}
  async function undoOutcome(){if(!canOutcome||outcomeBusy||!undoable)return;try{await mutateJobOutcome(job,{action:"undoOutcome",id:job.id,expectedUpdatedAt:job.updatedAt,day:inspectionDate});toast.success("Darbo būsena grąžinta");}catch{toast.error("Grąžinimas nepatvirtintas.");}}
  const cancellable=!!inspectionDate&&canCancelOnDay(job,inspectionDate,today);
  async function cancelOverdue(){if(!canOutcome||outcomeBusy||!cancellable)return;if(!await ask({title:"Atšaukti darbą?",text:"Darbas nebebus perkeliamas. Istorija ir nuolatinis grafikas išliks. Jei darbas atliktas, rinkitės „Atlikta“.",confirmLabel:"Atšaukti darbą",confirmVariant:"destructive"}))return;try{await mutateJobOutcome(job,{action:"cancelOverdue",id:job.id,expectedUpdatedAt:job.updatedAt,day:inspectionDate});toast.success("Darbas atšauktas");}catch{toast.error("Atšaukimas nepatvirtintas.");}}
  const temporaryValid=temporary.firstName.trim()&&temporary.lastName.trim();
  async function transfer(){if(!canTransfer||busy||jobPending(job.id)||!target||!transferAllowed||target==="other"&&(!canTemporary||!temporaryValid))return;try{await mutate("jobs",{action:"transfer",id:job.id,expectedUpdatedAt:job.updatedAt,...(target==="other"?{temporary}:{personId:target})},undefined,()=>setTransferOpen(false));toast.success("Darbas perleistas");}catch{toast.error(target==="other"?"Perleidimas nepatvirtintas. Patikrinkite duomenis arba pasirinkite jau esamą darbuotoją.":"Perleidimas nepatvirtintas.");}}
  const overdue=isOverdue(job,today),removeAllowed=job.archivedAt?canPurge:canArchive,swipeWidth=62*(Number(canArchive)+Number(canEditJob)+Number(removeAllowed));


  const startTouch=(e:TouchEvent<HTMLDivElement>)=>{
    const point=e.changedTouches[0];
    if(point)touch.current={x:point.clientX,y:point.clientY};
  };
  const endTouch=(e:TouchEvent<HTMLDivElement>)=>{
    const point=e.changedTouches[0],starting=touch.current;
    touch.current=null;
    if(employee||!point||!starting)return;
    const dx=point.clientX-starting.x,dy=point.clientY-starting.y;
    if(Math.abs(dx)>55&&Math.abs(dx)>Math.abs(dy)*1.35){
      justSwiped.current=true;
      setActionsOpen(dx<0);
      window.setTimeout(()=>{justSwiped.current=false},250);
    }
  };
  const changeArchive=async()=>{
    if(!canArchive||busy||jobPending(job.id))return;
    try{await mutate("jobs",{action:job.archivedAt?"restore":"archive",id:job.id,expectedUpdatedAt:job.updatedAt},undefined,()=>setActionsOpen(false));toast.info(job.archivedAt?"Darbas grąžintas iš archyvo":"Darbas perkeltas į archyvą");}catch{toast.error("Darbo archyvavimo rezultatas nepatvirtintas.");}
  };
  const confirmDelete=async()=>{
    if(!(job.archivedAt?canPurge:canArchive)||busy||jobPending(job.id))return;
    setDeleteOpen(false);setActionsOpen(false);toast.info("Trinama…");
    try{if(job.archivedAt)await mutate("jobs",{action:"purge",id:job.id,expectedUpdatedAt:job.updatedAt,confirmed:true});else await mutateJobOutcome(job,{action:"archive",id:job.id,expectedUpdatedAt:job.updatedAt});toast.success(job.archivedAt?"Darbas ištrintas":"Darbas perkeltas į archyvą");}catch{toast.error("Darbo pašalinimas nepatvirtintas. Patikrinkite sąrašą.");}
  };

  if(recordHidden("jobs",job.id))return null;
  return <>
    <div className="relative overflow-hidden rounded-xl" onTouchStart={startTouch} onTouchEnd={endTouch}>
      {!employee&&<div aria-hidden={!actionsOpen} style={{width:swipeWidth}} className="absolute inset-y-0 right-0 flex items-stretch justify-end gap-px bg-muted/80 p-1">
        {canArchive&&<button type="button" className="flex w-[61px] flex-col items-center justify-center gap-1 rounded-lg bg-card px-1 text-[11px] font-semibold text-primary disabled:opacity-40"
          disabled={busy||jobPending(job.id)} tabIndex={actionsOpen?0:-1} onClick={changeArchive} aria-label={job.archivedAt?"Atkurti darbą":"Archyvuoti darbą"}>
          {job.archivedAt?<ArchiveRestore className="size-5"/>:<Archive className="size-5"/>}
          {job.archivedAt?"Atkurti":"Archyvas"}
        </button>}
        {canEditJob&&<button type="button" className="flex w-[61px] flex-col items-center justify-center gap-1 rounded-lg bg-card px-1 text-[11px] font-semibold text-primary"
          disabled={jobPending(job.id)} tabIndex={actionsOpen?0:-1} onClick={openEdit} aria-label="Redaguoti darbą">
          <Pencil className="size-5"/>Redaguoti
        </button>}
        {removeAllowed&&<button type="button" className="flex w-[61px] flex-col items-center justify-center gap-1 rounded-lg bg-destructive/10 px-1 text-[11px] font-semibold text-destructive"
          disabled={jobPending(job.id)} tabIndex={actionsOpen?0:-1} onClick={()=>{setDeleteOpen(true);setActionsOpen(false)}} aria-label={job.archivedAt?"Ištrinti darbą":"Perkelti darbą į archyvą"}>
          <Trash2 className="size-5"/>Ištrinti
        </button>}
      </div>}
      <div className={cn("card-surface relative min-w-0 overflow-hidden rounded-xl border bg-card transition-transform duration-200 ease-out",overdueCard&&"border-[#e5a545] bg-[#fffbf5] ring-0")}
        style={{transform:!employee&&actionsOpen?`translateX(-${swipeWidth}px)`:"translateX(0)"}}>
        {overdue&&!overdueCard&&<span data-testid="job-overdue-stripe" aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-0 z-10 w-1 bg-warning"/>}
        <button type="button" onClick={()=>{
          if(justSwiped.current){justSwiped.current=false;return}
          if(actionsOpen){setActionsOpen(false);return}
          if(planningOnly)openExecution();else setDetailsOpen(true);
        }} aria-label={"Atidaryti darbą: "+(address?.street??"Adreso informacija neprieinama")}
          className={cn("group relative flex w-full items-start gap-3 p-3 pr-12 text-left transition-all hover:bg-muted/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:p-4 sm:pr-12",
            overdue&&"pl-4 sm:pl-5",done&&"bg-muted/30")}>
          <JobCardHeading serviceBadge={<ServiceTypePill type={job.type}/>} job={job} street={address?.street??"Adreso informacija neprieinama"} city={address?.city} done={done} overdue={overdue} overdueCard={overdueCard} calendarOutcome={calendarOutcome} showDate={showDate} today={today} priorityObject={address?.isPriority} managerName={isAdminResponsible(job)?"Administratorius":job.managerId?people.find(p=>p.id===job.managerId)?.name||"Nežinoma":undefined} photoCount={photoCount} commentCount={jobNoteCount(job)} pending={jobPending(job.id)}/>
        </button>
        {!done&&!job.archivedAt&&surface==="execution"&&(job.instructions||address?.instructions||cardEntrances.length||cardTerritory)&&<div className="space-y-2 border-t border-border/70 px-3 py-2 text-sm"><p className="whitespace-pre-wrap break-words">{displayJobInstructions(job.instructions||address?.instructions||"")}</p>{cardEntrances.length>0&&<div className="flex flex-wrap gap-2">{cardEntrances.map((row:any)=><div key={row.number} className="min-w-0 rounded-lg border px-2 py-1"><span className="font-medium">{row.number} laiptinė</span>{row.code&&<AccessCode code={row.code}/>}</div>)}</div>}{cardTerritory&&<div className="flex flex-wrap items-center gap-2"><span className="font-medium">Teritorijos kodas</span><AccessCode code={cardTerritory.code}/></div>}</div>}
        {calendarOutcome&&<div className="border-t border-border/70 px-3 py-2.5 space-y-2" data-testid="calendar-job-actions" data-action-surface={surface}><div className="flex flex-wrap items-center justify-center gap-2">{address&&canPlan&&<Button type="button" variant="outline" className="size-10 p-0 text-primary" title="Planuoti patikrą" aria-label="Planuoti patikrą" disabled={foregroundBusy||job.type==="patikrinimas"||!inspectionDate||address.status==="sustabdytas"||address.status==="nebeaptarnaujamas"||Boolean(address.archivedAt||address.deletedAt)} onClick={()=>{if(applicationView(session,"calendar"))void navigate({to:"/kalendorius",search:{addressId:job.addressId,day:inspectionDate&&inspectionDate>today?inspectionDate:today,plan:"task"}});else setInspectionOpen(true)}}><ClipboardCheck className="size-4"/></Button>}{canTransfer&&<Button type="button" variant="outline" className="size-10 p-0 text-primary" title="Perleisti darbą" aria-label="Perleisti darbą kitam darbuotojui" disabled={outcomeBusy||!transferAllowed} onClick={()=>{setTarget("");setTemporary({firstName:"",lastName:"",phone:"",email:"",notes:""});setTransferOpen(true)}}><ArrowLeftRight className="size-4"/></Button>}{!planningOnly&&address&&<><MapPinLink street={address.street} city={address.city} latitude={address.latitude} longitude={address.longitude} confirmed={hasConfirmedPin(address)}/><MapsLink street={address.street} city={address.city} latitude={address.latitude} longitude={address.longitude} confirmed={hasConfirmedPin(address)} iconOnly/></>}{canOutcome&&(calendarOutcome==="done"||calendarOutcome==="missed")&&<Button type="button" variant="outline" className="size-10 p-0 text-primary" title="Grąžinti darbą" aria-label="Grąžinti darbą į ankstesnę būseną" disabled={outcomeBusy||!undoable} onClick={()=>void undoOutcome()}><RefreshCcw className="size-4"/></Button>}{surface==="execution"&&<JobQuickActions job={job} renderCompletion={completable&&(calendarOutcome==="pending"||overdueCard)?close=>(ownProof||inspectionProof)?<WorkerCompletion key={job.id+":"+job.updatedAt} item={job} refresh={refreshWorkerCompletion} onCompleted={close} gpsRequired={address?.gpsProtectionEnabled===true||job.gpsRequired===true} blocked={outcomeBusy}/>:<Button type="button" className="min-h-11 w-full" disabled={outcomeBusy||address?.gpsProtectionEnabled===true||job.gpsRequired===true} onClick={()=>{if(!pendingPhotos()&&!updateHeld())void markOutcome(false).then(ok=>{if(ok)close();});}}>Užbaigti darbą</Button>:undefined}/>}</div>{(canOutcome||ownProof||inspectionProof)&&(calendarOutcome==="pending"||overdueCard)&&((ownProof||inspectionProof)&&completable?<WorkerCompletion key={job.id+":"+job.updatedAt} item={job} refresh={refreshWorkerCompletion} gpsRequired={address?.gpsProtectionEnabled===true||job.gpsRequired===true} blocked={outcomeBusy} renderAction={({complete,disabled,busy,needsGps})=><CalendarOutcomeButtons overdueCard={overdueCard} disabled={outcomeBusy||busy} missedDisabled={!actionable||busy} completeDisabled={disabled} completeTitle={needsGps?"Atlikta · GPS patikra":"Atlikta"} complete={complete} missed={canOutcome?()=>void markOutcome(true):undefined} cancel={canOutcome?()=>void cancelOverdue():undefined} cancelDisabled={outcomeBusy||busy||!cancellable}/>}/>: <CalendarOutcomeButtons overdueCard={overdueCard} disabled={outcomeBusy} missedDisabled={!actionable} completeDisabled={!completable||!ownProof&&!inspectionProof&&(address?.gpsProtectionEnabled===true||job.gpsRequired===true)} completeTitle={!ownProof&&!inspectionProof&&(address?.gpsProtectionEnabled||job.gpsRequired)?"GPS patikra būtina":"Atlikta"} complete={()=>void markOutcome(false)} missed={canOutcome?()=>void markOutcome(true):undefined} cancel={canOutcome?()=>void cancelOverdue():undefined} cancelDisabled={outcomeBusy||!cancellable}/>)} </div>}
        {(address||surface==="execution")&&!calendarOutcome&&<div className="relative flex flex-wrap items-center justify-center gap-2 border-t border-border/70 px-3 py-2.5 sm:px-4" data-testid="job-card-footer">
          {address&&<><MapPinLink street={address.street} city={address.city} latitude={address.latitude} longitude={address.longitude} confirmed={hasConfirmedPin(address)}/>
          {canPlan&&inspectionDate&&job.type!=="patikrinimas"&&!job.archivedAt&&<Button type="button" variant="outline" className="min-h-10 shrink-0 gap-1.5 whitespace-nowrap px-2 text-xs font-semibold text-primary hover:bg-primary/10 hover:text-primary sm:px-3" disabled={foregroundBusy||address.status==="sustabdytas"||address.status==="nebeaptarnaujamas"||Boolean(address.archivedAt||address.deletedAt)} onClick={()=>{if(applicationView(session,"calendar"))void navigate({to:"/kalendorius",search:{addressId:job.addressId,day:inspectionDate&&inspectionDate>today?inspectionDate:today,plan:"task"}});else setInspectionOpen(true)}}><ClipboardCheck className="size-4 shrink-0"/>Planuoti patikrą</Button>}
          <MapsLink street={address.street} city={address.city}
            {...(address.latitude===undefined?{}:{latitude:address.latitude})}
            {...(address.longitude===undefined?{}:{longitude:address.longitude})}
            confirmed={hasConfirmedPin(address)} compact/></>}{surface==="execution"&&<JobQuickActions job={job}/>}
        </div>}
        {!employee&&<button type="button" aria-label={actionsOpen?"Uždaryti darbo veiksmus":"Rodyti darbo veiksmus"} aria-expanded={actionsOpen}
          className="absolute right-1 top-1 grid size-10 place-items-center rounded-lg text-muted-foreground hover:bg-muted/70"
          onClick={()=>setActionsOpen(v=>!v)}><MoreHorizontal className="size-5"/></button>}
      </div>
    </div>
    {transferOpen&&<Dialog open={transferOpen} onOpenChange={v=>{if(!busy)setTransferOpen(v)}}><DialogContent className="max-w-sm"><DialogHeader><DialogTitle>Perleisti šį darbą</DialogTitle><DialogDescription>Dabar: {job.worker||"Nepriskirta"}. Nuolatinis grafikas nesikeis.</DialogDescription></DialogHeader><label className="block text-sm">Naujas darbuotojas<SmartSelect className="mt-1 w-full rounded border bg-background p-3" value={target} onChange={e=>setTarget(e.target.value)}><option value="">Pasirinkite darbuotoją</option>{people.filter(p=>p.role==="darbuotojas"&&p.status==="aktyvus"&&p.id!==job.assignedPersonId).map(p=><option key={p.id} value={p.id}>{p.name}{p.temporaryWorker?" · Laikinas":""}</option>)}{canTemporary&&<option value="other">Kitas / laikinas darbuotojas</option>}</SmartSelect></label>{target==="other"&&<div className="space-y-2">{([["firstName","Vardas *"],["lastName","Pavardė *"],["phone","Telefonas"],["email","El. paštas"],["notes","Pastabos"]] as const).map(([k,label])=><label key={k} className="block text-xs">{label}<input className="mt-1 w-full rounded border bg-background p-2 text-sm" maxLength={k==="email"?254:k==="phone"?22:k==="notes"?500:70} type={k==="email"?"email":k==="phone"?"tel":"text"} value={temporary[k]} onChange={e=>setTemporary(v=>({...v,[k]:e.target.value}))}/></label>)}<p className="text-xs text-muted-foreground">Sukuriamas laikino darbuotojo profilis be prisijungimo. Jei žmogus jau yra sąraše, pasirinkite esamą profilį.</p></div>}<div className="grid grid-cols-2 gap-2"><Button variant="outline" disabled={busy} onClick={()=>setTransferOpen(false)}>Atšaukti</Button><Button disabled={busy||!target||target==="other"&&!temporaryValid} onClick={()=>void transfer()}>Perleisti</Button></div></DialogContent></Dialog>}
    {detailsOpen&&<JobDetailDialog jobId={job.id} surface={surface==="execution"?"execution":"legacy"} open={detailsOpen} onOpenChange={setDetailsOpen}/>}
    {canEditJob&&!editInCalendar&&editing&&<JobFormDialog planningOnly={planningOnly} job={job} allowAdminTask={session?.role==="admin"||session?.role==="manager"} open={editing} onOpenChange={setEditing}/>}
    {inspectionOpen&&inspectionDate&&address&&<JobFormDialog planningOnly={planningOnly} open={inspectionOpen} onOpenChange={setInspectionOpen} defaultAddressId={address.id} defaultDate={inspectionDate<today?today:inspectionDate} manualSelection allowAdminTask={session?.role==="admin"||session?.role==="manager"}/> }
    {removeAllowed&&<Confirm open={deleteOpen} onOpenChange={o=>{if(!busy)setDeleteOpen(o);}} title={job.archivedAt?"Ištrinti darbą visam laikui?":"Archyvuoti darbą?"}
      text={job.archivedAt?"Darbas ir tik jo nuotraukos bei miniatiūros bus galutinai pašalinti, jeigu nėra saugomų priklausomybių. Matomos nuotraukos: "+(photoCount??"nepatvirtinta")+". Adresas, kiti darbai ir tabelio istorija išliks.":"Darbas ir istorija bus perkelti į archyvą."}
      busy={busy} onConfirm={()=>void confirmDelete()}/>}
  </>;
}
