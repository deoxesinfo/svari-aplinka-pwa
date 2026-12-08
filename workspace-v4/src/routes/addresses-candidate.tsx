import {ImportPreviewDialog} from "@/components/app/ImportPreviewDialog";
import {addressRemovalError} from "@/lib/address-removal-message.mjs";
import {LegacyArchivedRecords} from "@/components/app/RecordTrash";
import {RecordShare} from "@/components/app/RecordShare";
import {CoreDataGate,useCoreData,type CoreAddress} from "@/lib/core-data";
import { useEffect,useMemo,useRef,useState,type ComponentProps } from "react";
import { Building2,Plus,Search } from "lucide-react";
import {useRouteToast} from "@/lib/route-toast";
import { Button } from "@/components/ui/button";
import { AddressFormDialog } from "@/components/app/forms";
import { WorkAssignmentDialog } from "@/components/app/WorkAssignmentDialog";
import { AddressCard } from "@/components/app/AddressCard";
import {Pagination,usePageSize} from "@/components/app/Pagination";
import {pageWindow} from "@/lib/pagination-contract.mjs";
import {useWorkspace} from "@/lib/workspace";
import {usePhotoCount} from "@/lib/photo-counts";
import { Confirm,EmptyState,PageHeader,inputCls } from "@/components/app/ui-bits";

import type { Address } from "@/lib/types";
function CountedAddressCard(props:Omit<ComponentProps<typeof AddressCard>,"photoCount">){const photoCount=usePhotoCount("addresses",props.address.id);return <AddressCard {...props} photoCount={photoCount}/>;}
export function AddressesCandidate(){return <CoreDataGate><Addresses/></CoreDataGate>;}
let remembered:{scope:string;term:string;priority:boolean;archived:boolean;page:number;scroll:number}|null=null;
function Addresses(){
 const {session}=useWorkspace(),scope=session.organization.id+":"+session.user.id;
 const restore=remembered?.scope===scope?remembered:null;
 const toast=useRouteToast();
 const {data:{addresses,jobs},busy,foregroundBusy,mutate}=useCoreData();
 const [term,setTerm]=useState(restore?.term??"");
 const [priorityOnly,setPriorityOnly]=useState(restore?.priority??false);
 const [archived,setArchived]=useState(restore?.archived??false);
 const [shareIds,setShareIds]=useState<string[]>([]),[selectMode,setSelectMode]=useState(false),[shareOpen,setShareOpen]=useState(false);const clearSelection=()=>{setShareIds([]);setSelectMode(false);setShareOpen(false)};useEffect(()=>{setShareIds([]);setSelectMode(false);setShareOpen(false)},[term,priorityOnly,archived]);
 const [page,setPage]=useState(restore?.page??1),size=usePageSize();
 const [open,setOpen]=useState(false);
 const [edit,setEdit]=useState<CoreAddress|undefined>();
 const [remove,setRemove]=useState<CoreAddress|null>(null),[batchRemove,setBatchRemove]=useState<CoreAddress[]>([]),[batchBusy,setBatchBusy]=useState(false);const batchLock=useRef(false);
 const [archiveConfirm,setArchiveConfirm]=useState<CoreAddress|null>(null);
 const [assignTo,setAssignTo]=useState<CoreAddress|null>(null);
 const active=addresses.filter(a=>!a.archivedAt&&!a.deletedAt);
 const archivedAddresses=addresses.filter(a=>a.archivedAt&&!a.deletedAt);
 const filtered=useMemo(()=>addresses.filter(a=>!a.deletedAt&&Boolean(a.archivedAt)===archived
   &&(a.street+" "+a.city).toLocaleLowerCase("lt").includes(term.toLocaleLowerCase("lt"))
   &&(!priorityOnly||Boolean(a.isPriority)))
   .sort((a,b)=>Number(Boolean(b.isPriority))-Number(Boolean(a.isPriority))),[addresses,term,priorityOnly,archived]);
 const w=pageWindow(filtered.length,page,size);
 useEffect(()=>{if(page!==w.page)setPage(w.page);},[w.page,page]);
 useEffect(()=>{if(restore?.scroll)requestAnimationFrame(()=>window.scrollTo(0,restore.scroll));},[]);
 useEffect(()=>{const save=()=>{remembered={scope,term,priority:priorityOnly,archived,page:w.page,scroll:window.scrollY}};save();window.addEventListener("scroll",save,{passive:true});return()=>window.removeEventListener("scroll",save)},[scope,term,priorityOnly,archived,w.page]);
 const submitArchive=async()=>{
   const a=archiveConfirm;if(!a||busy)return;
   try{
    await mutate("addresses",{action:a.archivedAt?"restore":"archive",id:a.id,expectedUpdatedAt:a.updatedAt});
    toast.success(a.archivedAt?"Adresas atkurtas":"Adresas archyvuotas, būsimi darbai sustabdyti");
    setArchiveConfirm(null);
   }catch(e){toast.error(e instanceof Error?e.message:"Veiksmas negalimas")}

 };
 const submitBatchRemove=async()=>{
   if(batchLock.current||busy||!batchRemove.length)return;batchLock.current=true;setBatchBusy(true);let n=0;
   try{for(const a of batchRemove){await mutate("addresses",a.archivedAt?{action:"purge",id:a.id,expectedUpdatedAt:a.updatedAt,confirmed:true}:{action:"archive",id:a.id,expectedUpdatedAt:a.updatedAt});n++;}toast.success("Patvirtinti veiksmai: "+n);clearSelection();}
   catch(e){setShareIds(old=>old.filter(id=>!batchRemove.slice(0,n).some(a=>a.id===id)));toast.error("Patvirtinta: "+n+" iš "+batchRemove.length+". "+addressRemovalError(e)+" Prieš kartodami atnaujinkite duomenis.");}
   finally{setBatchRemove([]);setBatchBusy(false);batchLock.current=false;}
 };
 const submitDelete=async()=>{
   const a=remove;if(!a||busy)return;
   try{
     const result=await mutate("addresses",a.archivedAt?{action:"purge",id:a.id,expectedUpdatedAt:a.updatedAt,confirmed:true}:{action:"archive",id:a.id,expectedUpdatedAt:a.updatedAt});
     toast.success(a.archivedAt?(result.retainedForPhotos?"Adresas pašalintas, susietos nuotraukos – šiukšliadėžėje":"Adresas ištrintas"):"Adresas perkeltas į archyvą");
     setRemove(null);clearSelection();
   }catch(e){toast.error(addressRemovalError(e))}

 };
 return <div>
  <PageHeader title="Adresai" subtitle={"Objektai: "+active.length+" · Archyve: "+archivedAddresses.length}
   actions={<div className="flex flex-wrap gap-2"><ImportPreviewDialog/><Button onClick={()=>{setEdit(undefined);setOpen(true)}}><Plus/>Pridėti adresą</Button></div>}/>
  <div className="relative mb-4"><Search className="absolute left-3 top-3 size-4 text-muted-foreground"/>
   <input aria-label="Ieškoti adresų" className={inputCls+" pl-10"} placeholder="Ieškoti pagal gatvę arba miestą…"
    value={term} onChange={e=>{setTerm(e.target.value);setPage(1)}}/></div>
  <div className="mb-3 flex flex-wrap gap-2">
   <Button type="button" size="sm" variant={archived?"outline":"default"} onClick={()=>{setArchived(false);setPage(1)}}>Aktyvūs ({active.length})</Button>
   <Button type="button" size="sm" variant={archived?"default":"outline"} onClick={()=>{setArchived(true);setPage(1)}}>Archyvas ({archivedAddresses.length})</Button>
  </div>
  <label className="mb-3 flex w-fit cursor-pointer items-center gap-2 text-sm font-medium">
   <input type="checkbox" checked={priorityOnly} onChange={e=>{setPriorityOnly(e.target.checked);setPage(1)}} className="size-4 accent-amber-600"/>Tik prioritetiniai objektai
  </label>
  <div className="mb-3 flex flex-wrap items-center gap-2">
   <Button type="button" size="sm" variant={selectMode?"default":"outline"} aria-pressed={selectMode} disabled={busy} onClick={()=>selectMode?clearSelection():setSelectMode(true)}>{selectMode?"Atšaukti pasirinkimą":"Pasirinkti"}</Button>
   {selectMode&&<Button type="button" size="sm" variant="outline" disabled={busy||!filtered.length} onClick={()=>setShareIds(shareIds.length===filtered.length?[]:filtered.map(a=>a.id))}>{shareIds.length===filtered.length?"Atžymėti visus":"Pasirinkti visus"}</Button>}
   {selectMode&&<span className="text-sm text-muted-foreground">Pažymėkite korteles, kurias norite valdyti.</span>}
  </div>
  {selectMode&&shareOpen&&<RecordShare records={filtered.filter(a=>shareIds.includes(a.id)).map(a=>({id:a.id,title:a.street+", "+a.city,fields:{"Tipas":a.type==="abu"?"Laiptinė ir teritorija":a.type==="laiptine"?"Laiptinė":"Teritorija","Laiptinių skaičius":String(a.entrances??0),"Aptarnavimo pradžia":a.serviceStartedAt||"Nežinoma"}}))} fields={["Tipas","Laiptinių skaičius","Aptarnavimo pradžia"]} defaults={["Tipas","Laiptinių skaičius"]} disabled={busy} onClear={clearSelection}/>}
  <div className="space-y-3">{filtered.length?filtered.slice(w.offset,w.to).map(a=><div key={a.id}><CountedAddressCard address={a} selection={selectMode?{checked:shareIds.includes(a.id),disabled:busy,onChange:()=>setShareIds(v=>v.includes(a.id)?v.filter(x=>x!==a.id):[...v,a.id])}:undefined}
   jobCount={jobs.filter(j=>j.addressId===a.id&&!j.deletedAt).length}
   onAssign={()=>setAssignTo(a)} onEdit={()=>{setEdit(a);setOpen(true)}} onRemove={()=>setRemove(a)} onArchive={()=>setArchiveConfirm(a)}/></div>):
   <EmptyState icon={<Building2 className="size-8"/>} title={archived?"Archyvas tuščias":"Adresų nerasta"}
    text="Pabandykite pakeisti paiešką arba pridėti adresą."/>}</div>
  {selectMode&&<section className="my-3 flex flex-wrap items-center gap-2 rounded-xl border border-primary bg-card p-3" aria-label="Pasirinktų objektų veiksmai">
   <strong className="mr-auto text-sm" role="status">Pasirinkta: {filtered.filter(a=>shareIds.includes(a.id)).length}</strong>
   <Button type="button" size="sm" variant="outline" disabled={busy||!shareIds.length} onClick={()=>setShareOpen(v=>!v)}>{shareOpen?"Slėpti dalijimąsi":"Dalintis"}</Button>
   <Button type="button" size="sm" variant="destructive" disabled={busy||batchBusy||!filtered.some(a=>shareIds.includes(a.id))} onClick={()=>{const selected=filtered.filter(a=>shareIds.includes(a.id));if(selected.length===1)setRemove(selected[0]);else setBatchRemove(selected)}}>Šalinti</Button>
   <Button type="button" size="sm" variant="ghost" onClick={clearSelection}>Atšaukti</Button>

  </section>}
  <Pagination total={filtered.length} page={w.page} size={size} onPage={p=>{setPage(p);window.scrollTo(0,0)}}/>
  {archived&&<LegacyArchivedRecords kind="addresses"/>}
  <AddressFormDialog open={open} onOpenChange={setOpen} address={edit}/>
  <WorkAssignmentDialog address={assignTo} open={Boolean(assignTo)} onOpenChange={v=>!foregroundBusy&&!v&&setAssignTo(null)}/>
  <Confirm open={Boolean(archiveConfirm)} onOpenChange={v=>!foregroundBusy&&!v&&setArchiveConfirm(null)}
   title={archiveConfirm?.archivedAt?"Atkurti adresą?":"Archyvuoti adresą?"}
   text={archiveConfirm?.archivedAt
    ?"Atkūrus adresą "+archiveConfirm.street+" bus galima tęsti grafikų generavimą."
    :"Archyvuoti "+(archiveConfirm?.street||"")+"? Naujų darbų generavimas bus sustabdytas, jau sukurti būsimi neatlikti darbai paslėpti. Istorija bei nuotraukos išliks."}
   busy={busy} closeBusy={foregroundBusy} confirmLabel={archiveConfirm?.archivedAt?"Atkurti":"Archyvuoti"} onConfirm={()=>void submitArchive()}/>
  <Confirm open={batchRemove.length>0} onOpenChange={v=>!foregroundBusy&&!batchBusy&&!v&&setBatchRemove([])}
   title={archived?"Pašalinti "+batchRemove.length+" archyvuotus adresus?":"Archyvuoti "+batchRemove.length+" adresus?"}
   text={archived?"Objektai ir jų darbai pašalinami iš sąrašų; grafikai sustabdomi, nuotraukos perkeliamos į šiukšliadėžę. Veiksmai vykdomi eilės tvarka, sustojama ties pirmu nepatvirtintu rezultatu. Jau patvirtinti veiksmai neatšaukiami.":"Pasirinkti objektai archyvuojami eilės tvarka. Istorija ir nuotraukos išlieka. Nepavykus vienam veiksmui, likę nevykdomi."}
   busy={busy||batchBusy} closeBusy={foregroundBusy||batchBusy} confirmLabel={archived?"Pašalinti":"Archyvuoti"} onConfirm={()=>void submitBatchRemove()}/>
  <Confirm open={Boolean(remove)} onOpenChange={v=>!foregroundBusy&&!v&&setRemove(null)}
   title={remove?.archivedAt?"Ištrinti adresą visam laikui?":"Archyvuoti adresą?"}
   text={remove?.archivedAt?"Adresas ir jo darbai bus pašalinti iš sąrašų, grafikai sustabdyti. Nuotraukos perkeliamos į nuotraukų šiukšliadėžę. Reikalingi techniniai ryšiai lieka duomenų bazėje; šis adreso pašalinimas neatšaukiamas.":"Adresas bus perkeltas į archyvą. Susijusi istorija išliks."}
   busy={busy} closeBusy={foregroundBusy} confirmLabel="Ištrinti" onConfirm={()=>void submitDelete()}/>
 </div>;
}
