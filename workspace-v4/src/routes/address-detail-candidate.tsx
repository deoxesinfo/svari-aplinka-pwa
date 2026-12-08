import {addressRemovalError} from "@/lib/address-removal-message.mjs";
import { Link, useNavigate,useParams } from "@tanstack/react-router";
import {CoreDataGate,useCoreData} from "@/lib/core-data";
import { useState } from "react";
import { ArrowLeft, MapPin, Pencil, Trash2, ClipboardList, Plus, Star } from "lucide-react";
import {useRouteToast} from "@/lib/route-toast";
import { Button } from "@/components/ui/button";
import { AddressFormDialog, JobFormDialog } from "@/components/app/forms";
import { WorkAssignmentDialog } from "@/components/app/WorkAssignmentDialog";
import { AssignedSchedules } from "@/components/app/AssignedSchedules";
import { AccessCode, Confirm, EmptyState, PageHeader, Pill } from "@/components/app/ui-bits";

import { MapsLink, MapPinLink } from "@/components/app/MapsLink";
import {PagedPhotoGallery} from "@/components/app/PagedPhotoGallery";
import {ObjectPlanGallery} from "@/components/app/ObjectPlanGallery";
import { JobRow } from "@/components/app/JobRow";

import { ADDRESS_TYPE_LABEL } from "@/lib/types";
import { sortJobs } from "@/lib/scheduling";
import { todayISO } from "@/lib/dates";
export function AddressDetailCandidate(){return <CoreDataGate><AddressDetail/></CoreDataGate>;}
function AddressDetail(){
 const toast=useRouteToast();
  const {addressId}=useParams({strict:false}) as {addressId:string};
  const navigate=useNavigate();
  const {data:{addresses,jobs},busy,mutate}=useCoreData();
  const [edit,setEdit]=useState(false),[newJob,setNewJob]=useState(false),[remove,setRemove]=useState(false);
  const [assign,setAssign]=useState(false),[assignmentRefresh,setAssignmentRefresh]=useState(0);
  const a=addresses.find(x=>x.id===addressId&&!x.deletedAt);
  if(!a)return <div className="space-y-4"><Link to="/adresai" className="text-primary underline">← Atgal į adresus</Link><EmptyState title="Adresas nerastas"/></div>;
  const related=sortJobs(jobs.filter(j=>j.addressId===a.id&&!j.archivedAt&&!j.deletedAt),todayISO());
  
  return <div>
    <Link to="/adresai" className="mb-4 inline-flex gap-2 items-center text-sm text-muted-foreground hover:text-primary"><ArrowLeft className="size-4"/> Visi adresai</Link>
    <PageHeader title={a.street} subtitle={<span className="inline-flex items-center gap-1"><MapPin className="size-4"/>{a.city} · {ADDRESS_TYPE_LABEL[a.type]} {a.isPriority&&<Pill tone="warning"><Star className="size-3"/> Prioritetinis objektas</Pill>}</span>} actions={<><div className="flex items-center gap-2"><MapPinLink street={a.street} city={a.city} latitude={a.latitude} longitude={a.longitude} confirmed={Boolean(a.gpsLocationConfirmed)}/><MapsLink street={a.street} city={a.city} latitude={a.latitude} longitude={a.longitude} confirmed={Boolean(a.gpsLocationConfirmed)}/></div><Button variant="outline" onClick={()=>setEdit(true)}><Pencil/> Redaguoti</Button><Button variant="outline" onClick={()=>setRemove(true)}><Trash2/> Ištrinti</Button></>}/>
    <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]"><div className="min-w-0 space-y-4">
      <section className="card-surface space-y-4 p-5"><h2 className="text-lg font-semibold">Objekto informacija</h2><div><div className="text-xs text-muted-foreground">Laiptinių skaičius</div><div className="font-semibold">{a.entranceDetails?.length??a.entrances}</div></div><div className="rounded-lg bg-muted/50 p-3"><div className="mb-1 text-xs font-medium text-muted-foreground">Valymo kartai per savaitę</div>
{a.type !== "teritorija" && <p className="text-sm">Laiptinės: <strong>{a.stairwellVisitsPerWeek != null ? a.stairwellVisitsPerWeek+" k." : "Nenurodyta"}</strong></p>}
{a.type !== "laiptine" && <p className="text-sm">Teritorija: <strong>{a.territoryVisitsPerWeek != null ? a.territoryVisitsPerWeek+" k." : "Nenurodyta"}</strong></p>}</div>{Boolean(a.entranceDetails?.length)&&<div className="space-y-2"><h3 className="text-sm font-semibold">Laiptinės ir kodai (administratoriui)</h3>{a.entranceDetails?.map(row=><div key={row.number} className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-muted/40 p-2"><span className="text-sm">{row.number} laiptinė{row.floorCount!=null?" · "+row.floorCount+" aukšt.":""}</span>{row.code?<AccessCode code={row.code}/>:<span className="text-xs text-muted-foreground">Kodo nėra</span>}{(row.waterLocation||row.toolLocation||row.notes)&&<div className="w-full whitespace-pre-wrap break-words text-xs text-muted-foreground">{row.waterLocation&&<p>Vanduo: {row.waterLocation}</p>}{row.toolLocation&&<p>Įrankiai: {row.toolLocation}</p>}{row.notes&&<p>{row.notes}</p>}</div>}</div>)}</div>}{a.accessCode&&<div><div className="mb-2 text-xs text-muted-foreground">{a.entranceDetails!==undefined?"Ankstesnis bendras durų kodas (administratoriui)":"Durų kodas (administratoriui)"}</div><AccessCode code={a.accessCode}/></div>}{a.type!=="laiptine"&&<div className="space-y-2 rounded-lg bg-muted/40 p-3 text-sm"><h3 className="font-semibold">Teritorijos informacija</h3><p>Plotas: {a.territoryAreaM2!=null?a.territoryAreaM2.toLocaleString("lt-LT")+" m²":"Nenurodyta"}</p>{a.territoryAccessCode&&<AccessCode code={a.territoryAccessCode}/>}{a.territoryToolsLocation&&<p className="whitespace-pre-wrap break-words">Įrankiai: {a.territoryToolsLocation}</p>}{a.territoryInstructions&&<p className="whitespace-pre-wrap break-words">{a.territoryInstructions}</p>}</div>}<div><div className="text-xs text-muted-foreground">Valymo instrukcijos</div><p className="mt-1 whitespace-pre-wrap text-sm">{a.instructions||"Instrukcijų dar nėra."}</p></div><div><div className="text-xs text-muted-foreground">Objekto pastabos</div><p className="mt-1 whitespace-pre-wrap text-sm">{a.notes||"Pastabų nėra."}</p></div></section>
      <ObjectPlanGallery addressId={a.id} archived={Boolean(a.archivedAt)}/></div>
      <section className="card-surface min-w-0 p-4 sm:p-5"><PagedPhotoGallery addressId={a.id}/></section>
    </div>
    <AssignedSchedules addressId={a.id} refreshToken={assignmentRefresh}/>
    <section className="mt-5"><div className="mb-3 flex flex-wrap items-center justify-between gap-2"><h2 className="text-xl font-bold">Darbų istorija</h2><div className="flex flex-wrap gap-2">{!a.archivedAt&&<><Button onClick={()=>setAssign(true)}><Plus/> Sukurti darbą</Button><Button variant="outline" onClick={()=>setNewJob(true)}>Vienas darbas (sena forma)</Button></>}</div></div><div className="space-y-2">{related.length?related.map(j=><JobRow key={j.id} job={j} showDate/>):<EmptyState icon={<ClipboardList className="size-8"/>} title="Šiam adresui darbų dar nėra"/>}</div></section>
    <WorkAssignmentDialog address={a} open={assign} onOpenChange={setAssign} onSaved={()=>setAssignmentRefresh(x=>x+1)}/>
    <AddressFormDialog open={edit} onOpenChange={setEdit} address={a}/><JobFormDialog open={newJob} onOpenChange={setNewJob} defaultAddressId={a.id}/>
    <Confirm open={remove} onOpenChange={setRemove} title={a.archivedAt?"Ištrinti objektą visam laikui?":"Perkelti objektą į archyvą?"} text={a.archivedAt?"Objektas ir jo darbai bus pašalinti iš sąrašų, grafikai sustabdyti. Nuotraukos perkeliamos į šiukšliadėžę. Reikalingi techniniai ryšiai lieka duomenų bazėje; šis adreso pašalinimas neatšaukiamas.":"Objektas bus archyvuotas, jo istorija ir nuotraukos išliks. Būsimų darbų kūrimas sustabdomas."} busy={busy} onConfirm={async()=>{if(busy)return;try{const result=await mutate("addresses",a.archivedAt?{action:"purge",id:a.id,expectedUpdatedAt:a.updatedAt,confirmed:true}:{action:"archive",id:a.id,expectedUpdatedAt:a.updatedAt});toast.info(a.archivedAt?(result.retainedForPhotos?"Adresas pašalintas, nuotraukos – šiukšliadėžėje":"Adresas ištrintas"):"Adresas archyvuotas");setRemove(false);navigate({to:"/adresai"});}catch(e){toast.error(addressRemovalError(e));}}}/>
  </div>;
}