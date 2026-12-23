import {isAdminTask} from "@/lib/task-instructions.mjs";
import { useRef, useState } from "react";
import { Link,useNavigate } from "@tanstack/react-router";
import {
  ArrowLeft, Camera, CheckCircle2, Clock3, MapPin, MessageSquare,
  Pencil, RotateCcw, Save, ShieldCheck, AlertCircle, Trash2, Star, LoaderCircle, X
} from "lucide-react";
import {useRouteToast} from "@/lib/route-toast";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { JobFormDialog } from "@/components/app/forms";
import { AccessCode, Confirm, Pill, ServiceTypePill, textareaCls } from "@/components/app/ui-bits";

import { MapsLink } from "./MapsLink";
import {JobPhotoGallery} from "./JobPhotoGallery";
import {usePendingPhotos} from "@/lib/photo-pending";
import {pendingPhotos} from "@/lib/pwa-update-contract.mjs";
import {useCoreData} from "@/lib/core-data";
import {useWorkspace} from "@/lib/workspace";
import {applicationJobAction,applicationEdit,applicationView,applicationActionBusy,canonicalWorkSurface} from "@/lib/application-access.mjs";
import {WorkerCompletion} from "./WorkerCompletion";
import { JOB_TYPE_LABEL, type Job } from "@/lib/types";
import {selectedEntranceInfo,isStairJob,territoryAccessInfo,entranceNumbersFor} from "@/lib/job-entrances.mjs";
import {EntranceCompletionPicker} from "./EntranceCompletionPicker";

import { fmtDateTime, fmtLong, overdueLabel, todayISO } from "@/lib/dates";

type Props = { jobId: string; open: boolean; onOpenChange: (open: boolean) => void; surface?:"legacy"|"execution" };

// This dialog deliberately does not navigate or reload the page. It works in a
// normal browser tab, iOS Safari/Chrome, Android, and when installed as a PWA.
export function JobDetailDialog({ jobId, open, onOpenChange,surface="legacy" }: Props) {
  return (
    <Dialog open={open} onOpenChange={o=>{if(o||!pendingPhotos())onOpenChange(o);}}>
      <DialogContent className="flex h-screen h-[100dvh] w-screen max-w-none flex-col gap-0 overflow-hidden rounded-none border-0 p-0 sm:h-[min(92dvh,920px)] sm:max-w-4xl sm:rounded-2xl sm:border">
        <JobDialogContent jobId={jobId} surface={surface} onClose={() => {if(!pendingPhotos())onOpenChange(false);}} />
      </DialogContent>
    </Dialog>
  );
}

function JobDialogContent({ jobId, onClose,surface }: { jobId: string; onClose: () => void; surface:"legacy"|"execution" }) {
 const toast=useRouteToast(),navigate=useNavigate();
  const {data:{jobs,addresses,people},busy:coreBusy,foregroundBusy,fastBusy,mutate,mutateJobOutcome,jobPending,refreshWorkerCompletion}=useCoreData();const pending=usePendingPhotos();const busy=coreBusy||pending>0||jobPending(jobId);
  const job = jobs.find(j => j.id === jobId);
  const address = addresses.find(a => a.id === job?.addressId);
  const [draft, setDraft] = useState("");
  const [noteState,setNoteState]=useState<"saved"|"dirty"|"saving"|"error">("saved"),noteLock=useRef(false);
  const [editOpen, setEditOpen] = useState(false);
  const completionBusy=applicationActionBusy({foregroundBusy,fastBusy,rowPending:jobPending(jobId)})||pending>0||noteState==="saving";
  const [completionSelection,setCompletionSelection]=useState<number[]|null>(null),[territoryDone,setTerritoryDone]=useState(true);

  const [deleteOpen, setDeleteOpen] = useState(false);
  const {session}=useWorkspace();const canComment=applicationJobAction(session,"comment"),canInspect=applicationJobAction(session,"inspection"),canEditJob=applicationJobAction(session,"update"),canArchive=applicationJobAction(session,"archive"),canOutcome=applicationJobAction(session,"status");
  const {editInCalendar}=canonicalWorkSurface(session,surface);
  const inspectionProof=job?.type==="patikrinimas"&&job.status==="laukia"&&(session?.role==="admin"&&isAdminTask(job)||session?.role==="manager"&&job.canCompleteInspection===true)&&applicationEdit(session,"jobs")&&applicationEdit(session,"photos");
  const ownProof=!canOutcome&&job?.canCompleteOwn===true&&applicationEdit(session,"jobs")&&applicationEdit(session,"photos");
  const canRemove=job?.archivedAt?applicationJobAction(session,"purge"):canArchive,employee=!(canComment||canEditJob||canRemove||canOutcome);

  if (!job) {
    return <div className="p-5">
      <DialogTitle>Darbas nerastas</DialogTitle>
      <DialogDescription>Galbūt užduotis jau buvo ištrinta.</DialogDescription>
      <Button className="mt-5" onClick={onClose}>Grįžti</Button>
    </div>;
  }


  const done = job.status === "atlikta";
  const completionNumbers=["laiptine","abu"].includes(job.type)?(job.entranceNumbers??[]):[],selectedCompletion=completionSelection??completionNumbers,combined=job.type==="abu"&&completionNumbers.length>0,partial=completionNumbers.length>0&&(selectedCompletion.length<completionNumbers.length||combined&&!territoryDone),noWork=completionNumbers.length>0&&!selectedCompletion.length&&(!combined||!territoryDone);

  const save=async()=>{
    if(!canComment||busy||noteLock.current||!draft.trim())return;noteLock.current=true;setNoteState("saving");
    try{await mutate("jobs",{action:"comment",id:job.id,expectedUpdatedAt:job.updatedAt,text:draft.trim()});setDraft("");setNoteState("saved");toast.success("Pastaba išsaugota");}catch{setNoteState("error");toast.error("Pastabos išsaugojimas nepatvirtintas. Prieš kartodami patikrinkite istoriją.");}finally{noteLock.current=false;}
  };
  const inspect=async(inspection:"patikrinta"|"taisyti")=>{if(!canInspect||busy||!done||job.inspection===inspection)return;try{await mutate("jobs",{action:"inspection",id:job.id,expectedUpdatedAt:job.updatedAt,inspection});toast.success(inspection==="patikrinta"?"Darbas patikrintas":"Pažymėta: reikia taisyti");}catch{toast.error("Patikrinimo rezultatas nepatvirtintas.");}};
  const changeStatus=async(status:"laukia"|"atlikta")=>{
    if(!canOutcome||(status==="atlikta"?completionBusy||noWork:busy))return;
    if(status==="atlikta"&&(address?.gpsProtectionEnabled===true||job.gpsRequired===true)){toast.error("GPS patikra dar neaktyvi.");return;}
    if(draft.trim()){toast.error("Pirmiausia išsaugokite pastabą.");return;}
    try{
      if(status==="atlikta")await mutateJobOutcome(job,{action:"status",id:job.id,expectedUpdatedAt:job.updatedAt,status,...(completionNumbers.length?{completedEntranceNumbers:selectedCompletion,...(combined?{territoryCompleted:territoryDone}:{})}:{})});
      else await mutate("jobs",{action:"status",id:job.id,expectedUpdatedAt:job.updatedAt,status});
      if(status==="atlikta")onClose();else toast.success("Darbas atidarytas iš naujo");
    }catch{toast.error("Darbo būsenos pakeitimas nepatvirtintas.");}
  };

  return <>
    <header className="flex shrink-0 items-center gap-3 border-b bg-background px-4 py-4 pr-12 sm:px-6">
      <button type="button" onClick={onClose} aria-label="Grįžti į darbų sąrašą"
        className="grid size-10 shrink-0 place-items-center rounded-lg hover:bg-muted">
        <ArrowLeft className="size-5" />
      </button>
      <div className="min-w-0 flex-1">
        <DialogTitle className="truncate text-lg font-bold sm:text-xl">{address?.street ?? "Darbas"}</DialogTitle>
        <DialogDescription className="truncate text-xs sm:text-sm">
          {JOB_TYPE_LABEL[job.type]} · {address?.city ?? ""} · {fmtLong(job.date)}
        </DialogDescription>
      </div>
    </header>

    <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain bg-background p-4 pb-8 sm:p-6">
      <div className="flex flex-wrap gap-2">
        <ServiceTypePill type={job.type}/>
        {address?.isPriority && <Pill tone="warning"><Star className="size-3"/> Prioritetinis objektas</Pill>}
        <Pill tone={done ? "success" : "warning"}>{done ? job.tabelisCompletion?.partialEntrances||job.tabelisCompletion?.partialTerritory?"Dalinai atlikta":"Atlikta" : "Laukia atlikimo"}</Pill>
        {!done && job.date < todayISO() && <Pill tone="danger">{overdueLabel(job.date, todayISO())}</Pill>}
        <Pill>{job.worker || "Nepriskirta"}</Pill>
        {isAdminTask(job)&&<Pill>Atsakingas: Administratorius</Pill>}{job.managerId && <Pill>Vadybininkas: {people.find(p=>p.id===job.managerId)?.name || "Nežinomas"}</Pill>}
        {job.priority === "auksta" && !done && <Pill tone="danger">Skubu</Pill>}
        {job.inspection === "patikrinta" && <Pill tone="success">Patikrinta</Pill>}
        {job.inspection === "taisyti" && <Pill tone="danger">Reikia taisyti</Pill>}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card-surface space-y-3 p-4 sm:p-5">
          <h3 className="text-base font-bold">Objekto informacija</h3>
          {address && <Link to="/adresai/$addressId" params={{ addressId: address.id }}
            onClick={onClose} className="inline-flex items-center gap-2 text-sm text-primary hover:underline">
            <MapPin className="size-4" />{address.street}, {address.city} →
          </Link>}
          {address && <MapsLink street={address.street} city={address.city} />}
          {address && !["teritorija","abu"].includes(job.type) && !job.entranceNumbers?.length && <div><p className="mb-1 text-xs text-muted-foreground">Patekimo kodas</p>
            <AccessCode code={address.accessCode} /></div>}
          <div><p className="text-xs text-muted-foreground">Laiptinių skaičius</p>
            <p className="font-medium">{job.entranceNumbers?.length??job.tabelisPlan?.stairs??address?.entrances??"—"}</p></div>{(address?.waterLocation||address?.toolLocation||job.assignedWaterLocation||job.assignedToolLocation)&&<div className="rounded border p-2 text-sm whitespace-pre-wrap break-words">{(address?.waterLocation||job.assignedWaterLocation)&&<p>Vanduo: {address?.waterLocation||job.assignedWaterLocation}</p>}{(address?.toolLocation||job.assignedToolLocation)&&<p>Įrankiai: {address?.toolLocation||job.assignedToolLocation}</p>}</div>}
          {["teritorija","abu"].includes(job.type)&&(()=>{const access=job.assignedTerritoryAccess??territoryAccessInfo(address,job.type,job.entranceNumbers);return access?<div className="rounded border p-2 text-sm"><p className="font-semibold">Teritorijos prieiga</p><p className="text-xs text-muted-foreground">{access.entranceNumber?access.entranceNumber+" laiptinė":access.source==="firstEntrance"?"1 laiptinė":"Teritorijos kodas"}</p><AccessCode code={access.code}/></div>:null})()}
          {(isStairJob(job.type)&&job.entranceNumbers?.length||job.type==="patikrinimas"&&address&&entranceNumbersFor(address).length)? <div className="space-y-2"><p className="font-semibold text-sm">Priskirtos laiptinės</p>{(job.assignedEntrances??selectedEntranceInfo(address,job.type==="patikrinimas"?entranceNumbersFor(address):job.entranceNumbers)).map((r:any)=><div key={r.number} className="rounded border p-2 text-sm"><strong>{r.number} laiptinė</strong>{r.available?<>{r.code?<AccessCode code={r.code}/>:<p className="text-xs text-muted-foreground">Kodas neįvestas</p>}{r.floorCount&&<p>Aukštai: {r.floorCount}</p>}{r.waterLocation&&<p className="whitespace-pre-wrap break-words">Vanduo: {r.waterLocation}</p>}{r.toolLocation&&<p className="whitespace-pre-wrap break-words">Įrankiai: {r.toolLocation}</p>}{r.instructions&&<p className="whitespace-pre-wrap break-words"><strong>Instrukcijos: </strong>{r.instructions}</p>}{r.notes&&<p className="whitespace-pre-wrap">{r.notes}</p>}</>:<p className="text-xs text-muted-foreground">Adreso informacija nepasiekiama.</p>}</div>)}</div>:null}
          <div><p className="text-xs text-muted-foreground">Valymo instrukcijos</p>
            <p className="whitespace-pre-wrap text-sm">{job.instructions || address?.instructions || "Instrukcijų nėra"}</p></div>
          <div><p className="text-xs text-muted-foreground">Atsakingas</p>
            <p className="font-medium">{job.worker || "Nepriskirta"}</p></div>
          {job.notes && <div><p className="text-xs text-muted-foreground">Papildoma informacija</p>
            <p className="whitespace-pre-wrap text-sm">{job.notes}</p></div>}
          <div className="inline-flex items-center gap-2 border-t pt-3 text-xs text-muted-foreground">
            <Clock3 className="size-4" />
            {done && job.completedAt ? "Užbaigta: " + fmtDateTime(job.completedAt) : "Suplanuota: " + fmtLong(job.date)}
          </div>
        </section>

        <section className="card-surface space-y-3 p-4 sm:p-5">
          {applicationView(session,"photos")?<JobPhotoGallery jobId={job.id} addressId={job.addressId} allowCapture={applicationEdit(session,"photos")&&applicationEdit(session,"jobs")} showTitle/>:<h3 className="flex items-center gap-2 text-base font-bold"><Camera className="size-5 text-primary"/> Nuotraukos</h3>}

        </section>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card-surface space-y-3 p-4 sm:p-5">
          <h3 className="flex items-center gap-2 text-base font-bold"><MessageSquare className="size-5 text-primary" /> Pastabos apie darbą</h3>
          {canComment&&<><label className="text-sm font-medium" htmlFor={"note-" + job.id}>Darbo komentaras</label>
          <textarea id={"note-" + job.id} className={textareaCls} rows={4} value={draft}
            disabled={noteState==="saving"} onChange={e => {setDraft(e.target.value);setNoteState("dirty");}} placeholder="Įrašykite, ką reikia atlikti ar patikrinti…" />
          <Button variant="outline" disabled={busy||!draft.trim()||noteState==="saving"} onClick={save}>{noteState==="saving"?<><LoaderCircle className="animate-spin"/> Išsaugoma…</>:noteState==="error"?<><AlertCircle/> Nepatvirtinta</>:<><Save/> Išsaugoti pastabą</>}</Button></>}
          <div className="space-y-2">{[...job.comments].reverse().map(c =>
            <div className="rounded-lg bg-muted p-3 text-sm" key={c.id}>
              <div className="mb-2 flex flex-wrap items-baseline justify-between gap-1"><div><p className="font-semibold">{c.authorName||"Autorius nenurodytas"}</p>{c.authorRole&&<p className="text-xs text-muted-foreground">{{admin:"Administratorius",manager:"Vadybininkas",worker:"Darbuotojas"}[c.authorRole]}</p>}</div><p className="text-xs text-muted-foreground">{fmtDateTime(c.at)}</p></div>
              <p className="whitespace-pre-wrap">{c.text}</p>
            </div>
          )}</div>
        </section>

        <section className="card-surface space-y-3 p-4 sm:p-5">
          <h3 className="text-base font-bold">Patikrinimas ir istorija</h3>
          {canInspect&&<div className="flex flex-wrap gap-2">
            <Button variant={job.inspection==="patikrinta"?"default":"outline"} disabled={busy||!done||job.inspection==="patikrinta"} onClick={()=>inspect("patikrinta")}>
              <ShieldCheck /> Patikrinta
            </Button>
            <Button variant={job.inspection==="taisyti"?"destructive":"outline"} disabled={busy||!done||job.inspection==="taisyti"} onClick={()=>inspect("taisyti")}>
              <AlertCircle /> Reikia taisyti
            </Button>
          </div>}
          {!done&&<p className="text-xs text-muted-foreground">Patikrinti galima užbaigtą darbą.</p>}
          {[...job.history].reverse().map((h, i) =>
            <div className="border-l-2 border-primary/20 pl-3 text-sm" key={i}>
              <p className="text-xs text-muted-foreground">{fmtDateTime(h.at)}</p>{h.text}
            </div>
          )}
        </section>
      </div>

      {!canOutcome&&job.canCompleteOwn===true&&applicationEdit(session,"jobs")&&!applicationEdit(session,"photos")&&<p role="status" className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">Darbo užbaigimui reikalinga nuotraukų įkėlimo teisė. Kreipkitės į vadybininką arba administratorių.</p>}
      {ownProof&&<section className="card-surface space-y-3 p-4 sm:p-5"><h3 className="text-base font-bold">Darbo valdymas</h3><WorkerCompletion key={job.id+":"+job.updatedAt} item={job} refresh={refreshWorkerCompletion} onCompleted={onClose} blocked={completionBusy||!!draft.trim()} gpsRequired={address?address.gpsProtectionEnabled===true:job.gpsRequired===true}/></section>}
      {!employee&&<section className="card-surface space-y-3 border border-input p-4 sm:p-5" aria-label="Darbo valdymas">
        <h3 className="text-base font-bold">Darbo valdymas</h3>
        <p className="text-sm text-muted-foreground">Šie veiksmai skirti tik šiam darbui: {JOB_TYPE_LABEL[job.type]} · {address?.street || "Nežinomas adresas"}, {address?.city || ""}. Adresas ir kiti jo darbai nebus pašalinti.</p>
        {canComment&&<Button type="button" className="min-h-11 w-full" disabled={busy||!draft.trim()||noteState==="saving"} onClick={save}>
          {noteState==="saving"?<><LoaderCircle className="animate-spin"/> Išsaugoma…</>:<><Save/> Išsaugoti</>}
        </Button>}
        <p role="status" className="text-xs text-muted-foreground">{pending>0?"Nuotraukos saugomos…":noteState==="error"?"Pastabos išsaugojimas nepatvirtintas. Patikrinkite istoriją.":draft.trim()?"Yra neišsaugota pastaba.":"Nėra neišsaugotų pastabų."}</p>
        <div className="grid grid-cols-2 gap-2">
          {canEditJob&&<Button type="button" variant="outline" className="min-h-11 w-full whitespace-normal border-primary text-primary" disabled={busy||editInCalendar&&!!draft.trim()} onClick={() => {if(editInCalendar){void navigate({to:"/kalendorius",search:{editJobId:job.id,day:job.date}});}else setEditOpen(true);}}>
            <Pencil className="size-4"/> {editInCalendar?"Redaguoti planavimo skiltyje":"Redaguoti"}
          </Button>}
          {canRemove&&<Button type="button" variant="outline" className="min-h-11 w-full whitespace-normal border-destructive text-destructive hover:bg-destructive/10 hover:text-destructive" disabled={busy} onClick={() => setDeleteOpen(true)}>
            <Trash2 className="size-4"/> Pašalinti
          </Button>}
        </div>
        {inspectionProof&&<WorkerCompletion key={job.id+":"+job.updatedAt} item={job} refresh={refreshWorkerCompletion} onCompleted={onClose} blocked={completionBusy||!!draft.trim()} gpsRequired={address?address.gpsProtectionEnabled===true:job.gpsRequired===true}/>}
        {canOutcome&&!inspectionProof&&(done
          ? <Button type="button" variant="outline" className="min-h-11 w-full" disabled={busy} onClick={()=>void changeStatus("laukia")}><RotateCcw/> Atidaryti iš naujo</Button>
          : <><div>{completionNumbers.length>0&&<EntranceCompletionPicker numbers={completionNumbers} selected={selectedCompletion} onChange={setCompletionSelection} disabled={completionBusy}/>} {combined&&<label className="mt-2 flex items-center gap-2 rounded border p-3 text-sm"><input type="checkbox" className="size-5 accent-primary" checked={territoryDone} disabled={completionBusy} onChange={e=>setTerritoryDone(e.target.checked)}/>Teritorija išvalyta</label>}</div>{partial&&<p className="text-xs text-muted-foreground">Nepasirinktos laiptinės arba teritorija bus apskaitytos kaip neatliktos.</p>}<Button type="button" className="min-h-11 w-full" disabled={completionBusy||Boolean(address?.gpsProtectionEnabled===true||job.gpsRequired===true)||noWork} onClick={()=>void changeStatus("atlikta")}><CheckCircle2/> {partial?"Užbaigti dalinai":"Užbaigti darbą"}</Button></>)}
        <Button type="button" variant="secondary" className="min-h-11 w-full" disabled={pending>0||noteState==="saving"} onClick={onClose}><X/> Uždaryti</Button>
        <p className="rounded-lg bg-muted/50 p-3 text-xs text-muted-foreground">Pašalinimas nėra galutinis: darbas ir jo istorija išsaugomi, jį galėsite atkurti per „Darbai“.</p>
      </section>}
    </div>

    {canEditJob&&!editInCalendar&&<JobFormDialog open={editOpen} onOpenChange={setEditOpen} job={job} />}
    {canRemove&&<Confirm open={deleteOpen} onOpenChange={setDeleteOpen} title={job.archivedAt?"Ištrinti šį darbą visam laikui?":"Archyvuoti šį darbą?"}
      text={job.archivedAt?"Galutinis ištrynimas galimas tik kai nėra saugomų priklausomybių.":"Darbas ir jo istorija bus archyvuoti. Adresas ir kiti darbai išliks."}
      confirmLabel="Taip, pašalinti šį darbą"
      busy={busy} closeBusy={foregroundBusy||pending>0} onConfirm={async()=>{if(busy||jobPending(job.id))return;setDeleteOpen(false);toast.info("Trinama…");try{if(job.archivedAt)await mutate("jobs",{action:"purge",id:job.id,expectedUpdatedAt:job.updatedAt,confirmed:true},undefined,onClose);else{const task=mutateJobOutcome(job,{action:"archive",id:job.id,expectedUpdatedAt:job.updatedAt});onClose();await task;}toast.success(job.archivedAt?"Darbas ištrintas":"Darbas perkeltas į archyvą");}catch{toast.error("Darbo pašalinimas nepatvirtintas. Patikrinkite sąrašą.");}}} />}
  </>;
}
