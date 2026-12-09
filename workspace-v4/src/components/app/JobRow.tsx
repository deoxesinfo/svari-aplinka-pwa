import { useRef, useState, type TouchEvent } from "react";
import { toast } from "sonner";
import { JobDetailDialog } from "./JobDetailDialog";
import { JobFormDialog } from "./forms";
import { Confirm,Pill,ServiceTypePill } from "./ui-bits";
import { Check, Camera, MessageSquare, User, AlertTriangle, ChevronRight, Star, MoreHorizontal, Pencil, Archive, ArchiveRestore, Trash2, ClipboardCheck,ArrowLeftRight,RotateCw,X,Clock3,RefreshCcw } from "lucide-react";
import {useCoreData,type CoreJob} from "@/lib/core-data";
import {workDay,isCancelledJob,canActOnDay,undoTarget} from "@/lib/job-day-outcomes.mjs";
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

export function JobRow({ job, showDate, inspectionDate,calendarOutcome,calendarToday }: { job: CoreJob; showDate?: boolean; inspectionDate?: string; calendarOutcome?:"pending"|"done"|"missed"|"overdue"; calendarToday?:string }) {
  const {data:{addresses,people},busy,foregroundBusy,mutate,fastBusy,jobPending,mutateJobOutcome}=useCoreData();
  const outcomeBusy=jobPending(job.id)||busy&&!fastBusy;
  const ask=useAppConfirm();
  const [transferOpen,setTransferOpen]=useState(false),[target,setTarget]=useState(""),[temporary,setTemporary]=useState({firstName:"",lastName:"",phone:"",email:"",notes:""});
  const employee=false;const photoCount=usePhotoCount("jobs",job.id);
  const [detailsOpen,setDetailsOpen]=useState(false);
  const [editing,setEditing]=useState(false);
  const [inspectionOpen,setInspectionOpen]=useState(false);
  const [actionsOpen,setActionsOpen]=useState(false);
  const [deleteOpen,setDeleteOpen]=useState(false);
  const touch=useRef<{x:number;y:number}|null>(null);
  const justSwiped=useRef(false);
  const today=calendarToday??workDay();
  const address=addresses.find(a=>a.id===job.addressId);
  const done=calendarOutcome?calendarOutcome==="done":job.status==="atlikta";
  const overdueCard=calendarOutcome==="overdue";
  const actionable=(calendarOutcome==="pending"||overdueCard)&&!!inspectionDate&&canActOnDay(job,inspectionDate,today);
  const undoable=!!inspectionDate&&!!undoTarget(job,inspectionDate,today)&&(calendarOutcome==="done"||calendarOutcome==="missed");
  const transferAllowed=(calendarOutcome==="pending"||overdueCard)&&job.status==="laukia"&&!job.archivedAt&&!job.deletedAt;
  async function markOutcome(missed:boolean){if(outcomeBusy||!actionable)return;
   if(!missed&&["laiptine","abu"].includes(job.type)&&job.entranceNumbers?.length){setDetailsOpen(true);return;}
   if(inspectionDate!==today&&!await ask({title:missed?"Perkelti vėluojantį darbą dar viena diena?":"Užbaigti vėluojantį darbą šiandien?",text:missed?"Bus fiksuojamas šiandienos sprendimas dėl pasirinktos dienos.":"Faktinė atlikimo data bus šiandiena.",confirmLabel:missed?"Neatlikta":"Atlikta"}))return;
   try{await mutateJobOutcome(job,missed?{action:"missed",id:job.id,expectedUpdatedAt:job.updatedAt,day:inspectionDate}:{action:"status",id:job.id,expectedUpdatedAt:job.updatedAt,status:"atlikta"});toast.success(missed?"Darbas perkeltas į kitą dieną":"Darbas užbaigtas");}catch{toast.error("Darbo būsena nepatvirtinta. Patikrinkite duomenis.");}}
  async function undoOutcome(){if(outcomeBusy||!undoable)return;try{await mutateJobOutcome(job,{action:"undoOutcome",id:job.id,expectedUpdatedAt:job.updatedAt,day:inspectionDate});toast.success("Darbo būsena grąžinta");}catch{toast.error("Grąžinimas nepatvirtintas.");}}
  async function cancelOverdue(){if(outcomeBusy||!actionable||!overdueCard)return;if(!await ask({title:"Atšaukti vėluojantį darbą?",text:"Darbas nebebus perkeliamas. Istorija ir nuolatinis grafikas išliks. Jei darbas atliktas, rinkitės „Atlikta“.",confirmLabel:"Atšaukti darbą",confirmVariant:"destructive"}))return;try{await mutateJobOutcome(job,{action:"cancelOverdue",id:job.id,expectedUpdatedAt:job.updatedAt,day:inspectionDate});toast.success("Vėluojantis darbas atšauktas");}catch{toast.error("Atšaukimas nepatvirtintas.");}}
  const temporaryValid=temporary.firstName.trim()&&temporary.lastName.trim();
  async function transfer(){if(busy||!target||!transferAllowed||target==="other"&&!temporaryValid)return;try{await mutate("jobs",{action:"transfer",id:job.id,expectedUpdatedAt:job.updatedAt,...(target==="other"?{temporary}:{personId:target})});setTransferOpen(false);toast.success("Darbas perleistas");}catch{toast.error(target==="other"?"Perleidimas nepatvirtintas. Patikrinkite duomenis arba pasirinkite jau esamą darbuotoją.":"Perleidimas nepatvirtintas.");}}
  const overdue=isOverdue(job,today);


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
    if(busy)return;
    try{await mutate("jobs",{action:job.archivedAt?"restore":"archive",id:job.id,expectedUpdatedAt:job.updatedAt});toast.info(job.archivedAt?"Darbas grąžintas iš archyvo":"Darbas perkeltas į archyvą");setActionsOpen(false);}catch{toast.error("Darbo archyvavimo rezultatas nepatvirtintas.");}
  };
  const confirmDelete=async()=>{
    if(busy||jobPending(job.id))return;
    setDeleteOpen(false);setActionsOpen(false);toast.info("Trinama…");
    try{if(job.archivedAt)await mutate("jobs",{action:"purge",id:job.id,expectedUpdatedAt:job.updatedAt,confirmed:true});else await mutateJobOutcome(job,{action:"archive",id:job.id,expectedUpdatedAt:job.updatedAt});toast.success(job.archivedAt?"Darbas ištrintas":"Darbas perkeltas į archyvą");}catch{toast.error("Darbo pašalinimas nepatvirtintas. Patikrinkite sąrašą.");}
  };

  return <>
    <div className="relative overflow-hidden rounded-xl" onTouchStart={startTouch} onTouchEnd={endTouch}>
      {!employee&&<div aria-hidden={!actionsOpen} className="absolute inset-y-0 right-0 flex w-[186px] items-stretch justify-end gap-px bg-muted/80 p-1">
        <button type="button" className="flex w-[61px] flex-col items-center justify-center gap-1 rounded-lg bg-card px-1 text-[11px] font-semibold text-primary disabled:opacity-40"
          disabled={busy} tabIndex={actionsOpen?0:-1} onClick={changeArchive} aria-label={job.archivedAt?"Atkurti darbą":"Archyvuoti darbą"}>
          {job.archivedAt?<ArchiveRestore className="size-5"/>:<Archive className="size-5"/>}
          {job.archivedAt?"Atkurti":"Archyvas"}
        </button>
        <button type="button" className="flex w-[61px] flex-col items-center justify-center gap-1 rounded-lg bg-card px-1 text-[11px] font-semibold text-primary"
          tabIndex={actionsOpen?0:-1} onClick={()=>{setEditing(true);setActionsOpen(false)}} aria-label="Redaguoti darbą">
          <Pencil className="size-5"/>Redaguoti
        </button>
        <button type="button" className="flex w-[61px] flex-col items-center justify-center gap-1 rounded-lg bg-destructive/10 px-1 text-[11px] font-semibold text-destructive"
          tabIndex={actionsOpen?0:-1} onClick={()=>{setDeleteOpen(true);setActionsOpen(false)}} aria-label="Ištrinti darbą (administratoriui)">
          <Trash2 className="size-5"/>Ištrinti
        </button>
      </div>}
      <div className={cn("card-surface relative min-w-0 overflow-hidden bg-card transition-transform duration-200 ease-out",overdueCard&&"border-[#f2a04b] bg-[#fffbf5] ring-1 ring-inset ring-[#f2a04b]")}
        style={{transform:!employee&&actionsOpen?"translateX(-186px)":"translateX(0)"}}>
        {overdue&&!overdueCard&&<span data-testid="job-overdue-stripe" aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-0 z-10 w-1 bg-warning"/>}
        <button type="button" onClick={()=>{
          if(justSwiped.current){justSwiped.current=false;return}
          if(actionsOpen){setActionsOpen(false);return}
          setDetailsOpen(true);
        }} aria-label={"Atidaryti darbą: "+(address?.street??"Adresas ištrintas")}
          className={cn("group relative flex w-full items-start gap-3 p-3 pr-12 text-left transition-all hover:bg-muted/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:p-4 sm:pr-12",
            overdue&&"pl-4 sm:pl-5",done&&"bg-muted/30")}>
          <span aria-hidden="true" className={cn("mt-0.5 grid size-8 shrink-0 place-items-center rounded-full border-2",
            done?"border-primary bg-primary text-primary-foreground":"border-input text-transparent")}>
            <Check className="size-4"/>
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
              <span className={cn("break-words font-semibold text-foreground group-hover:text-primary",done&&"line-through decoration-muted-foreground/50")}>
                {address?.street??"Adresas ištrintas"}
              </span>
              <span className="text-sm text-muted-foreground">{address?.city}</span>
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              <ServiceTypePill type={job.type}/>
              {overdue&&!calendarOutcome&&<Pill tone="warning"><AlertTriangle className="size-3"/>{overdueLabel(job.date,today)} · {fmtShort(job.date)}</Pill>}
              {overdueCard?<span className="inline-flex items-center gap-1 rounded-full bg-[#ffead4] px-2 py-1 text-xs font-semibold text-[#9a4108]"><Clock3 className="size-3"/>Vėluojantis (nuo {fmtShort(job.date)})</span>:showDate&&(!overdue||calendarOutcome)&&<Pill>{fmtShort(job.date)}</Pill>}
              {address?.isPriority&&<Pill tone="warning"><Star className="size-3"/>Prioritetinis objektas</Pill>}
              {job.priority==="auksta"&&!done&&<Pill tone="danger">Skubu</Pill>}
              {job.inspection==="patikrinta"&&<Pill tone="success">Patikrinta</Pill>}
              {job.inspection==="taisyti"&&<Pill tone="danger">Reikia taisyti</Pill>}
              {/* Legacy follow-ups retain their history; do not add a second redundant „Taisymas“ badge. */}
              {job.archivedAt&&<Pill>{isCancelledJob(job)?"Atšaukta":"Archyvuota"}</Pill>}{calendarOutcome==="missed"&&<Pill tone="danger">Neatlikta</Pill>}
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1"><User className="size-3.5"/>{job.worker||"Nepriskirta"}</span>
              {job.managerId&&<span className="inline-flex items-center gap-1 text-primary"><User className="size-3.5"/>Vadyba: {people.find(p=>p.id===job.managerId)?.name||"Nežinoma"}</span>}
              <span className="inline-flex items-center gap-1"><Camera className="size-3.5"/>Nuotr. {photoCount===null?"–":photoCount}</span>
              <span className="inline-flex items-center gap-1"><MessageSquare className="size-3.5"/>{job.comments.length}</span>
              {done&&<span className="inline-flex items-center gap-1 text-primary"><Check className="size-3.5"/>{job.tabelisCompletion?.partialEntrances||job.tabelisCompletion?.partialTerritory?"Dalinai atlikta":"Atlikta"}</span>}{jobPending(job.id)&&<span role="status" className="text-xs text-muted-foreground">Saugoma…</span>}
            </div>
          </div>
          <ChevronRight aria-hidden="true" className="mt-2 size-5 shrink-0 text-muted-foreground"/>
        </button>
        {address&&calendarOutcome&&<div className="border-t border-border/70 px-3 py-2.5 space-y-2" data-testid="calendar-job-actions"><div className="flex items-center justify-center gap-2"><Button type="button" variant="outline" className="size-10 p-0 text-primary" title="Planuoti patikrą" aria-label="Planuoti patikrą" disabled={foregroundBusy||job.type==="patikrinimas"||!inspectionDate||address.status==="sustabdytas"||address.status==="nebeaptarnaujamas"||Boolean(address.archivedAt||address.deletedAt)} onClick={()=>setInspectionOpen(true)}><ClipboardCheck className="size-4"/></Button><Button type="button" variant="outline" className="size-10 p-0 text-primary" title="Perleisti darbą" aria-label="Perleisti darbą kitam darbuotojui" disabled={busy||!transferAllowed} onClick={()=>{setTarget("");setTemporary({firstName:"",lastName:"",phone:"",email:"",notes:""});setTransferOpen(true)}}><ArrowLeftRight className="size-4"/></Button><MapPinLink street={address.street} city={address.city} latitude={address.latitude} longitude={address.longitude} confirmed={hasConfirmedPin(address)}/><MapsLink street={address.street} city={address.city} latitude={address.latitude} longitude={address.longitude} confirmed={hasConfirmedPin(address)} iconOnly/>{(calendarOutcome==="done"||calendarOutcome==="missed")&&<Button type="button" variant="outline" className="size-10 p-0 text-primary" title="Grąžinti darbą" aria-label="Grąžinti darbą į ankstesnę būseną" disabled={outcomeBusy||!undoable} onClick={()=>void undoOutcome()}><RefreshCcw className="size-4"/></Button>}</div>{(calendarOutcome==="pending"||overdueCard)&&<div className={cn("grid gap-2",overdueCard?"grid-cols-3":"grid-cols-2")}><Button type="button" className={cn("min-h-11 justify-center bg-[#d0efde] text-[#155b3c] hover:bg-[#bfe6d1]",overdueCard&&"gap-1 px-1 text-xs sm:text-sm")} disabled={outcomeBusy||!actionable||address.gpsProtectionEnabled===true} title={address.gpsProtectionEnabled?"GPS patikra būtina":"Atlikta"} onClick={()=>void markOutcome(false)}><Check/>Atlikta</Button><Button type="button" className={cn("min-h-11 justify-center bg-[#fbe4e9] text-[#a73b50] hover:bg-[#f5d6df]",overdueCard&&"gap-1 px-1 text-xs sm:text-sm")} disabled={outcomeBusy||!actionable} onClick={()=>void markOutcome(true)}><RotateCw/>Neatlikta</Button>{overdueCard&&<Button type="button" variant="outline" className="min-h-11 justify-center gap-1 px-1 text-xs bg-[#edf0ef] text-[#485753] sm:text-sm" disabled={outcomeBusy||!actionable} onClick={()=>void cancelOverdue()}><X className="size-4"/>Atšaukti</Button>}</div>}</div>}
        {address&&!calendarOutcome&&<div className="relative flex items-center justify-end gap-2 border-t border-border/70 px-3 py-2.5 sm:px-4" data-testid="job-card-footer">
          <MapPinLink street={address.street} city={address.city} latitude={address.latitude} longitude={address.longitude} confirmed={hasConfirmedPin(address)}/>
          {inspectionDate&&job.type!=="patikrinimas"&&!job.archivedAt&&<Button type="button" variant="outline" className="min-h-10 shrink-0 gap-1.5 whitespace-nowrap px-2 text-xs font-semibold text-primary hover:bg-primary/10 hover:text-primary sm:px-3" disabled={foregroundBusy||address.status==="sustabdytas"||address.status==="nebeaptarnaujamas"||Boolean(address.archivedAt||address.deletedAt)} onClick={()=>setInspectionOpen(true)}><ClipboardCheck className="size-4 shrink-0"/>Planuoti patikrą</Button>}
          <MapsLink street={address.street} city={address.city}
            {...(address.latitude===undefined?{}:{latitude:address.latitude})}
            {...(address.longitude===undefined?{}:{longitude:address.longitude})}
            confirmed={hasConfirmedPin(address)} compact/>
        </div>}
        {!employee&&<button type="button" aria-label={actionsOpen?"Uždaryti darbo veiksmus":"Rodyti darbo veiksmus"} aria-expanded={actionsOpen}
          className="absolute right-1 top-1 grid size-10 place-items-center rounded-lg text-muted-foreground hover:bg-muted/70"
          onClick={()=>setActionsOpen(v=>!v)}><MoreHorizontal className="size-5"/></button>}
      </div>
    </div>
    {transferOpen&&<Dialog open={transferOpen} onOpenChange={v=>{if(!busy)setTransferOpen(v)}}><DialogContent className="max-w-sm"><DialogHeader><DialogTitle>Perleisti šį darbą</DialogTitle><DialogDescription>Dabar: {job.worker||"Nepriskirta"}. Nuolatinis grafikas nesikeis.</DialogDescription></DialogHeader><label className="block text-sm">Naujas darbuotojas<select className="mt-1 w-full rounded border bg-background p-3" value={target} onChange={e=>setTarget(e.target.value)}><option value="">Pasirinkite darbuotoją</option>{people.filter(p=>p.role==="darbuotojas"&&p.status==="aktyvus"&&p.id!==job.assignedPersonId).map(p=><option key={p.id} value={p.id}>{p.name}{p.temporaryWorker?" · Laikinas":""}</option>)}<option value="other">Kitas / laikinas darbuotojas</option></select></label>{target==="other"&&<div className="space-y-2">{([["firstName","Vardas *"],["lastName","Pavardė *"],["phone","Telefonas"],["email","El. paštas"],["notes","Pastabos"]] as const).map(([k,label])=><label key={k} className="block text-xs">{label}<input className="mt-1 w-full rounded border bg-background p-2 text-sm" maxLength={k==="email"?254:k==="phone"?22:k==="notes"?500:70} type={k==="email"?"email":k==="phone"?"tel":"text"} value={temporary[k]} onChange={e=>setTemporary(v=>({...v,[k]:e.target.value}))}/></label>)}<p className="text-xs text-muted-foreground">Sukuriamas laikino darbuotojo profilis be prisijungimo. Jei žmogus jau yra sąraše, pasirinkite esamą profilį.</p></div>}<div className="grid grid-cols-2 gap-2"><Button variant="outline" disabled={busy} onClick={()=>setTransferOpen(false)}>Atšaukti</Button><Button disabled={busy||!target||target==="other"&&!temporaryValid} onClick={()=>void transfer()}>Perleisti</Button></div></DialogContent></Dialog>}
    {detailsOpen&&<JobDetailDialog jobId={job.id} open={detailsOpen} onOpenChange={setDetailsOpen}/>}
    {!employee&&editing&&<JobFormDialog job={job} open={editing} onOpenChange={setEditing}/>}
    {inspectionOpen&&inspectionDate&&address&&<JobFormDialog open={inspectionOpen} onOpenChange={setInspectionOpen} defaultAddressId={address.id} defaultDate={inspectionDate<today?today:inspectionDate} manualSelection/> }
    {!employee&&<Confirm open={deleteOpen} onOpenChange={o=>{if(!busy)setDeleteOpen(o);}} title={job.archivedAt?"Ištrinti darbą visam laikui?":"Archyvuoti darbą?"}
      text={job.archivedAt?"Darbas bus galutinai pašalintas, jeigu nėra saugomų priklausomybių.":"Darbas ir istorija bus perkelti į archyvą."}
      busy={busy} onConfirm={()=>void confirmDelete()}/>}
  </>;
}
