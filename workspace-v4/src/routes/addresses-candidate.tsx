import {CoreDataGate,useCoreData,type CoreAddress} from "@/lib/core-data";
import { useMemo,useState,type ComponentProps } from "react";
import { Building2,Plus,Search } from "lucide-react";
import {useRouteToast} from "@/lib/route-toast";
import { Button } from "@/components/ui/button";
import { AddressFormDialog } from "@/components/app/forms";
import { WorkAssignmentDialog } from "@/components/app/WorkAssignmentDialog";
import { AddressCard } from "@/components/app/AddressCard";
import {usePhotoCount} from "@/lib/photo-counts";
import { Confirm,EmptyState,PageHeader,inputCls } from "@/components/app/ui-bits";

import type { Address } from "@/lib/types";
function CountedAddressCard(props:Omit<ComponentProps<typeof AddressCard>,"photoCount">){const photoCount=usePhotoCount("addresses",props.address.id);return <AddressCard {...props} photoCount={photoCount}/>;}
export function AddressesCandidate(){return <CoreDataGate><Addresses/></CoreDataGate>;}
function Addresses(){
 const toast=useRouteToast();
 const {data:{addresses,jobs},busy,mutate}=useCoreData();
 const [term,setTerm]=useState("");
 const [priorityOnly,setPriorityOnly]=useState(false);
 const [archived,setArchived]=useState(false);
 const [open,setOpen]=useState(false);
 const [edit,setEdit]=useState<CoreAddress|undefined>();
 const [remove,setRemove]=useState<CoreAddress|null>(null);
 const [archiveConfirm,setArchiveConfirm]=useState<CoreAddress|null>(null);
 const [assignTo,setAssignTo]=useState<CoreAddress|null>(null);
 const active=addresses.filter(a=>!a.archivedAt&&!a.deletedAt);
 const archivedAddresses=addresses.filter(a=>a.archivedAt&&!a.deletedAt);
 const filtered=useMemo(()=>addresses.filter(a=>!a.deletedAt&&Boolean(a.archivedAt)===archived
   &&(a.street+" "+a.city).toLocaleLowerCase("lt").includes(term.toLocaleLowerCase("lt"))
   &&(!priorityOnly||Boolean(a.isPriority)))
   .sort((a,b)=>Number(Boolean(b.isPriority))-Number(Boolean(a.isPriority))),[addresses,term,priorityOnly,archived]);
 const submitArchive=async()=>{
   const a=archiveConfirm;if(!a||busy)return;
   try{
    await mutate("addresses",{action:a.archivedAt?"restore":"archive",id:a.id,expectedUpdatedAt:a.updatedAt});
    toast.success(a.archivedAt?"Adresas atkurtas":"Adresas archyvuotas, būsimi darbai sustabdyti");
    setArchiveConfirm(null);
   }catch(e){toast.error(e instanceof Error?e.message:"Veiksmas negalimas")}

 };
 const submitDelete=async()=>{
   const a=remove;if(!a||busy)return;
   try{
     await mutate("addresses",{action:"delete",id:a.id,expectedUpdatedAt:a.updatedAt});
     toast.success("Adresas pažymėtas ištrintu. Susiję duomenys išsaugoti.");
     setRemove(null);
   }catch(e){toast.error(e instanceof Error?e.message:"Tik administratorius gali ištrinti adresą")}

 };
 return <div>
  <PageHeader title="Adresai" subtitle={"Objektai: "+active.length+" · Archyve: "+archivedAddresses.length}
   actions={<Button onClick={()=>{setEdit(undefined);setOpen(true)}}><Plus/>Pridėti adresą</Button>}/>
  <div className="relative mb-4"><Search className="absolute left-3 top-3 size-4 text-muted-foreground"/>
   <input aria-label="Ieškoti adresų" className={inputCls+" pl-10"} placeholder="Ieškoti pagal gatvę arba miestą…"
    value={term} onChange={e=>setTerm(e.target.value)}/></div>
  <div className="mb-3 flex flex-wrap gap-2">
   <Button type="button" size="sm" variant={archived?"outline":"default"} onClick={()=>setArchived(false)}>Aktyvūs ({active.length})</Button>
   <Button type="button" size="sm" variant={archived?"default":"outline"} onClick={()=>setArchived(true)}>Archyvas ({archivedAddresses.length})</Button>
  </div>
  <label className="mb-3 flex w-fit cursor-pointer items-center gap-2 text-sm font-medium">
   <input type="checkbox" checked={priorityOnly} onChange={e=>setPriorityOnly(e.target.checked)} className="size-4 accent-amber-600"/>Tik prioritetiniai objektai
  </label>
  <div className="space-y-3">{filtered.length?filtered.map(a=><CountedAddressCard key={a.id} address={a}
   jobCount={jobs.filter(j=>j.addressId===a.id&&!j.deletedAt).length}
   onAssign={()=>setAssignTo(a)} onEdit={()=>{setEdit(a);setOpen(true)}} onRemove={()=>setRemove(a)} onArchive={()=>setArchiveConfirm(a)}/>):
   <EmptyState icon={<Building2 className="size-8"/>} title={archived?"Archyvas tuščias":"Adresų nerasta"}
    text="Pabandykite pakeisti paiešką arba pridėti adresą."/>}</div>
  <AddressFormDialog open={open} onOpenChange={setOpen} address={edit}/>
  <WorkAssignmentDialog address={assignTo} open={Boolean(assignTo)} onOpenChange={v=>!busy&&!v&&setAssignTo(null)}/>
  <Confirm open={Boolean(archiveConfirm)} onOpenChange={v=>!busy&&!v&&setArchiveConfirm(null)}
   title={archiveConfirm?.archivedAt?"Atkurti adresą?":"Archyvuoti adresą?"}
   text={archiveConfirm?.archivedAt
    ?"Atkūrus adresą "+archiveConfirm.street+" bus galima tęsti grafikų generavimą."
    :"Archyvuoti "+(archiveConfirm?.street||"")+"? Naujų darbų generavimas bus sustabdytas, jau sukurti būsimi neatlikti darbai paslėpti. Istorija bei nuotraukos išliks."}
   busy={busy} confirmLabel={archiveConfirm?.archivedAt?"Atkurti":"Archyvuoti"} onConfirm={()=>void submitArchive()}/>
  <Confirm open={Boolean(remove)} onOpenChange={v=>!busy&&!v&&setRemove(null)}
   title="Ištrinti adresą?"
   text={"Tik administratoriui. "+(remove?.street||"")+" bus paslėptas be atkūrimo mygtuko; darbų, grafikų ir nuotraukų įrašai išliks. Būsimi darbai sustabdomi. Patvirtinate?"}
   busy={busy} confirmLabel="Ištrinti" onConfirm={()=>void submitDelete()}/>
 </div>;
}
