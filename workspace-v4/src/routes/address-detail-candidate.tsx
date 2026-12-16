import {territoryAccessInfo} from "@/lib/job-entrances.mjs";
import {commonBuildingFloors,propertyAdministratorLabel} from "@/lib/address-extensions.mjs";
import {addressRemovalError} from "@/lib/address-removal-message.mjs";
import {useWorkspace} from "@/lib/workspace";
import {applicationAddressAction,applicationView} from "@/lib/application-access.mjs";
import { Link, useNavigate,useParams } from "@tanstack/react-router";
import {CoreDataGate,useCoreData} from "@/lib/core-data";
import { useState } from "react";
import { ArrowLeft, MapPin, Pencil, Trash2, Star } from "lucide-react";
import {useRouteToast} from "@/lib/route-toast";
import { Button } from "@/components/ui/button";
import { AddressFormDialog } from "@/components/app/forms";
import { AssignedSchedules } from "@/components/app/AssignedSchedules";
import { AccessCode, Confirm, EmptyState, PageHeader, Pill, ServiceTypePill } from "@/components/app/ui-bits";

import { MapsLink, MapPinLink } from "@/components/app/MapsLink";
import {PagedPhotoGallery} from "@/components/app/PagedPhotoGallery";
import {ObjectPlanGallery} from "@/components/app/ObjectPlanGallery";
import { ADDRESS_TYPE_LABEL } from "@/lib/types";
export function AddressDetailCandidate(){return <CoreDataGate><AddressDetail/></CoreDataGate>;}
function AddressDetail(){
 const toast=useRouteToast(),{session}=useWorkspace();const canEdit=applicationAddressAction(session,"update"),canArchive=applicationAddressAction(session,"archive"),canPurge=applicationAddressAction(session,"purge");
  const {addressId}=useParams({strict:false}) as {addressId:string};
  const navigate=useNavigate();
  const {data:{addresses},busy,mutate}=useCoreData();
  const [edit,setEdit]=useState(false),[remove,setRemove]=useState(false),[archive,setArchive]=useState(false);
  const a=addresses.find(x=>x.id===addressId&&!x.deletedAt);
  if(!a)return <div className="space-y-4"><Link to="/adresai" className="text-primary underline">← Atgal į adresus</Link><EmptyState title="Adresas nerastas"/></div>;

  
  return <div>
    <Link to="/adresai" className="mb-4 inline-flex gap-2 items-center text-sm text-muted-foreground hover:text-primary"><ArrowLeft className="size-4"/> Visi adresai</Link>
    <PageHeader title={a.street} subtitle={<span className="inline-flex items-center gap-1"><MapPin className="size-4"/>{a.city} <ServiceTypePill type={a.type} label={ADDRESS_TYPE_LABEL[a.type]}/> {a.isPriority&&<Pill tone="warning"><Star className="size-3"/> Prioritetinis objektas</Pill>}</span>} actions={<><div className="flex items-center gap-2 [&>a]:!h-10 [&>a]:!min-h-10 [&>a]:!rounded-md [&>a>svg]:size-4"><MapPinLink street={a.street} city={a.city} latitude={a.latitude} longitude={a.longitude} confirmed={Boolean(a.gpsLocationConfirmed)}/><MapsLink street={a.street} city={a.city} latitude={a.latitude} longitude={a.longitude} confirmed={Boolean(a.gpsLocationConfirmed)}/></div>{canEdit&&<Button className="h-10 px-4" variant="outline" onClick={()=>setEdit(true)}><Pencil/> Redaguoti</Button>}{canArchive&&<Button className="h-10 px-4" variant="outline" onClick={()=>setArchive(true)}>{a.archivedAt?"Atkurti":"Archyvuoti"}</Button>}{(a.archivedAt?canPurge:canArchive)&&<Button className="h-10 px-4" variant="outline" onClick={()=>setRemove(true)}><Trash2/> Ištrinti</Button>}</>}/>
    <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]"><div className="min-w-0 space-y-4">
      <section className="card-surface space-y-4 p-5"><h2 className="text-lg font-semibold">Objekto informacija</h2>{propertyAdministratorLabel(a)&&<p className="text-sm">Administratorius: <strong>{propertyAdministratorLabel(a)}</strong></p>}<div><div className="text-xs text-muted-foreground">Laiptinių skaičius</div><div className="font-semibold">{a.entranceDetails?.length??a.entrances}</div></div>{commonBuildingFloors(a)!==null&&<div><div className="text-xs text-muted-foreground">Bendras namo aukštų skaičius</div><div className="font-semibold">{commonBuildingFloors(a)}</div></div>}<div className="rounded-lg bg-muted/50 p-3"><div className="mb-1 text-xs font-medium text-muted-foreground">Valymo kartai per savaitę</div>
{a.type !== "teritorija" && <p className="text-sm">Laiptinės: <strong>{a.stairwellVisitsPerWeek != null ? a.stairwellVisitsPerWeek+" k." : "Nenurodyta"}</strong></p>}
{a.type !== "laiptine" && <p className="text-sm">Teritorija: <strong>{a.territoryVisitsPerWeek != null ? a.territoryVisitsPerWeek+" k." : "Nenurodyta"}</strong></p>}</div>{(a.waterLocation||a.toolLocation)&&<div className="space-y-1 rounded-lg bg-muted/40 p-3 text-sm whitespace-pre-wrap break-words"><h3 className="font-semibold">Bendra objekto informacija</h3>{a.waterLocation&&<p>Vanduo: {a.waterLocation}</p>}{a.toolLocation&&<p>Įrankiai: {a.toolLocation}</p>}</div>}{Boolean(a.entranceDetails?.length)&&<div className="space-y-2"><h3 className="text-sm font-semibold">Laiptinės ir kodai</h3>{a.entranceDetails?.map(row=><div key={row.number} className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-muted/40 p-2"><span className="text-sm">{row.number} laiptinė{row.floorCount!=null&&row.floorCount!==commonBuildingFloors(a)?" · "+row.floorCount+" aukšt.":""}</span>{row.code?<AccessCode code={row.code}/>:<span className="text-xs text-muted-foreground">Kodo nėra</span>}{(row.waterLocation||row.toolLocation||row.notes||row.instructions)&&<div className="w-full whitespace-pre-wrap break-words text-xs text-muted-foreground">{row.waterLocation&&<p>Vanduo: {row.waterLocation}</p>}{row.toolLocation&&<p>Įrankiai: {row.toolLocation}</p>}{row.instructions&&<p>Instrukcijos: {row.instructions}</p>}{row.notes&&<p>{row.notes}</p>}</div>}</div>)}</div>}{a.accessCode&&<div><div className="mb-2 text-xs text-muted-foreground">{a.entranceDetails!==undefined?"Ankstesnis bendras durų kodas":"Durų kodas"}</div><AccessCode code={a.accessCode}/></div>}<div className="space-y-2 rounded-lg bg-muted/40 p-3 text-sm"><h3 className="font-semibold">Teritorijos informacija</h3><p>Plotas: {a.territoryAreaM2!=null?a.territoryAreaM2.toLocaleString("lt-LT")+" m²":"Nenurodyta"}</p>{a.territoryAreaOutdated&&<Pill tone="warning">Senas plotas – reikia atnaujinti</Pill>}{a.territoryObservations&&<p className="whitespace-pre-wrap break-words"><strong>Pastebėjimai: </strong>{a.territoryObservations}</p>}{a.type!=="laiptine"&&<>{a.territoryEntranceNumber!=null&&<p>Laiptinė: {a.territoryEntranceNumber} laiptinė</p>}{territoryAccessInfo(a,"teritorija",undefined)?.code&&<AccessCode code={territoryAccessInfo(a,"teritorija",undefined)!.code}/>}{a.territoryToolsLocation&&<p className="whitespace-pre-wrap break-words">Įrankiai: {a.territoryToolsLocation}</p>}{a.territoryInstructions&&<p className="whitespace-pre-wrap break-words">{a.territoryInstructions}</p>}</>}</div><div><div className="text-xs text-muted-foreground">Valymo instrukcijos</div><p className="mt-1 whitespace-pre-wrap text-sm">{a.instructions||"Instrukcijų dar nėra."}</p></div><div><div className="text-xs text-muted-foreground">Objekto pastabos</div><p className="mt-1 whitespace-pre-wrap text-sm">{a.notes||"Pastabų nėra."}</p></div></section>
      <ObjectPlanGallery addressId={a.id} archived={Boolean(a.archivedAt)} lazy/></div>
      <section className="card-surface min-w-0 p-4 sm:p-5"><PagedPhotoGallery addressId={a.id}/></section>
    </div>
    <AssignedSchedules addressId={a.id}/>
    {canEdit&&<AddressFormDialog open={edit} onOpenChange={setEdit} address={a}/>}
    <Confirm open={archive} onOpenChange={setArchive} title={a.archivedAt?"Atkurti objektą?":"Archyvuoti objektą?"} text={a.archivedAt?"Bus galima tęsti darbų generavimą.":"Būsimi darbai sustabdomi, istorija ir nuotraukos išlieka."} busy={busy} onConfirm={async()=>{if(busy)return;try{await mutate("addresses",{action:a.archivedAt?"restore":"archive",id:a.id,expectedUpdatedAt:a.updatedAt},undefined,()=>setArchive(false));toast.success(a.archivedAt?"Adresas atkurtas":"Adresas archyvuotas");}catch(e){toast.error(addressRemovalError(e));}}}/>
    <Confirm open={remove} onOpenChange={setRemove} title={a.archivedAt?"Ištrinti objektą visam laikui?":"Perkelti objektą į archyvą?"} text={a.archivedAt?"Objektas ir jo darbai bus pašalinti iš sąrašų, grafikai sustabdyti. Nuotraukos perkeliamos į šiukšliadėžę. Reikalingi techniniai ryšiai lieka duomenų bazėje; šis adreso pašalinimas neatšaukiamas.":"Objektas bus archyvuotas, jo istorija ir nuotraukos išliks. Būsimų darbų kūrimas sustabdomas."} busy={busy} onConfirm={async()=>{if(busy)return;try{const result=await mutate("addresses",a.archivedAt?{action:"purge",id:a.id,expectedUpdatedAt:a.updatedAt,confirmed:true}:{action:"archive",id:a.id,expectedUpdatedAt:a.updatedAt},undefined,()=>{setRemove(false);navigate({to:"/adresai"});});toast.info(a.archivedAt?(result.retainedForPhotos?"Adresas pašalintas, nuotraukos – šiukšliadėžėje":"Adresas ištrintas"):"Adresas archyvuotas");}catch(e){toast.error(addressRemovalError(e));}}}/>
  </div>;
}