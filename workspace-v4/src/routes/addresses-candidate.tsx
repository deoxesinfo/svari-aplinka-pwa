import {SmartSelect} from "@/components/ui/smart-select";
import {useSessionViewState} from "@/lib/session-navigation.tsx";
// Address import UI intentionally hidden; existing import implementations and API remain intact.
import {useNavigate} from "@tanstack/react-router";
import {useAppConfirm} from "@/components/app/AppConfirmProvider";
import {PILOT_ADDRESS,PILOT_TEST_HOST} from "@/lib/territory-pilot.mjs";
import {addressRemovalError} from "@/lib/address-removal-message.mjs";

import {RecordShare} from "@/components/app/RecordShare";
import {useCoreShell,CoreShellStatus,type CoreAddress,type CoreSchedule} from "@/lib/core-data";
import { useEffect,useMemo,useRef,useState,type ComponentProps } from "react";
import { Building2,Plus,ArrowDownUp,SlidersHorizontal } from "lucide-react";
import {ADDRESS_SORTS,DEFAULT_ADDRESS_FILTERS,addressListContext,addressListView} from "@/lib/address-list-view.mjs";
import {todayISO} from "@/lib/dates";
import {addressServiceContext} from "@/lib/address-card-access.mjs";
import {assignmentRefs,assignmentError} from "@/lib/service-assignment.mjs";
import {useRouteToast} from "@/lib/route-toast";
import { Button } from "@/components/ui/button";
import { AddressFormDialog } from "@/components/app/forms";
import { WorkAssignmentDialog } from "@/components/app/WorkAssignmentDialog";
import {AddressQuickView} from "@/components/app/AddressQuickView";
import { AddressCard } from "@/components/app/AddressCard";
import {AddressScheduleTransferDialog} from "@/components/app/AddressScheduleTransferDialog";
import {Pagination,usePageSize} from "@/components/app/Pagination";
import {pageWindow} from "@/lib/pagination-contract.mjs";
import {useWorkspace} from "@/lib/workspace";
import {applicationAddressAction,applicationScheduleEdit,applicationView,applicationJobAction} from "@/lib/application-access.mjs";
import {usePhotoCount} from "@/lib/photo-counts";
import { Confirm,EmptyState,PageHeader,inputCls } from "@/components/app/ui-bits";

import {ADDRESS_TYPE_LABEL,OBJECT_STATUS_LABEL} from "@/lib/types";
type SortKey=keyof typeof ADDRESS_SORTS;
type ListFilters={city:string;type:string;person:string;code:string;assigned:string;status:string};
function CountedAddressCard({fullReady,...props}:Omit<ComponentProps<typeof AddressCard>,"photoCount"|"onPreview">&{fullReady:boolean}){const photoCount=usePhotoCount("addresses",props.address.id);const [preview,setPreview]=useState(false);const trigger=useRef<HTMLButtonElement|null>(null);const {session}=useWorkspace();const allowed=applicationView(session,"addresses");return <><AddressCard {...props} photoCount={photoCount} inlineAccess={allowed} showAccessCodes={applicationAddressAction(session,"update")} onPreview={fullReady&&allowed&&!props.selection?button=>{trigger.current=button;setPreview(true)}:undefined}/>{fullReady&&allowed&&preview&&<AddressQuickView addressId={props.address.id} photoCount={photoCount} open={preview} onOpenChange={v=>{setPreview(v);if(!v)requestAnimationFrame(()=>trigger.current?.focus())}}/>}</>;}
export function AddressesCandidate(){return <Addresses/>;}
export function AddressArchiveCandidate(){return <Addresses archiveMode/>;}
function Addresses({archiveMode=false}:{archiveMode?:boolean}){
 const {session}=useWorkspace();
 const canEdit=applicationAddressAction(session,"update"),canCreate=applicationAddressAction(session,"create"),canArchive=applicationAddressAction(session,"archive"),canPurge=applicationAddressAction(session,"purge"),canAssign=applicationScheduleEdit(session);
 const calendarPlanningHome=applicationView(session,"calendar")&&applicationView(session,"people")&&applicationView(session,"addresses");
 const useCalendarFor=(a:CoreAddress)=>calendarPlanningHome&&!a.archivedAt&&!a.deletedAt&&!["sustabdytas","nebeaptarnaujamas"].includes(a.status);
 const toast=useRouteToast(),navigate=useNavigate(),ask=useAppConfirm(),pilotLock=useRef(false);
 const {data:{addresses,jobs,people,schedules},busy,foregroundBusy,mutate,ready,readParts,recordPending,recordHidden}=useCoreShell(true);
 const addressReady=ready||Array.isArray(readParts.addresses);
 const [term,setTerm]=useSessionViewState("address.selectedId","");
 const [priorityOnly,setPriorityOnly]=useSessionViewState("address.priority",false);
 const archived=archiveMode;
 const [sort,setSort]=useSessionViewState<SortKey>("address.sort","az"),[filters,setFilters]=useSessionViewState<ListFilters>("address.filters",{...DEFAULT_ADDRESS_FILTERS});
 const [panel,setPanel]=useState<"sort"|"filter"|null>(null);
 const updateFilter=(key:keyof ListFilters,value:string)=>{setFilters(f=>({...f,[key]:value}));setPage(1);};
 const filterCount=Object.values(filters).filter(Boolean).length+Number(priorityOnly);
 const [shareIds,setShareIds]=useState<string[]>([]),[selectMode,setSelectMode]=useState(false),[shareOpen,setShareOpen]=useState(false);const clearSelection=()=>{setShareIds([]);setSelectMode(false);setShareOpen(false)};useEffect(()=>{setShareIds([]);setSelectMode(false);setShareOpen(false)},[term,priorityOnly,archived,sort,filters]);
 const [page,setPage]=useSessionViewState("address.page",1),size=usePageSize();
 const [open,setOpen]=useState(false);
 const [edit,setEdit]=useState<CoreAddress|undefined>();
 const [remove,setRemove]=useState<CoreAddress|null>(null),[batchRemove,setBatchRemove]=useState<CoreAddress[]>([]),[batchBusy,setBatchBusy]=useState(false);const batchLock=useRef(false);
 const [archiveConfirm,setArchiveConfirm]=useState<CoreAddress|null>(null);
 const [assignTo,setAssignTo]=useState<CoreAddress|null>(null),[assignService,setAssignService]=useState<"laiptine"|"teritorija"|undefined>(),[editRule,setEditRule]=useState<CoreSchedule|null>(null),[groupRules,setGroupRules]=useState<CoreSchedule[]|null>(null),[transfer,setTransfer]=useState<{address:CoreAddress;rules:CoreSchedule[];service:"laiptine"|"teritorija"}|null>(null);
 const assignmentLock=useRef(false);
 const startAssignment=(a:CoreAddress,service?:"laiptine"|"teritorija",rules?:CoreSchedule[])=>{if(busy)return;setGroupRules(rules??null);setAssignService(service);setEditRule(rules?.[0]??null);setAssignTo(a);};
 const removeAssignment=async(a:CoreAddress,service:"laiptine"|"teritorija",rules:CoreSchedule[])=>{
  if(busy||assignmentLock.current||!rules.length)return;assignmentLock.current=true;
  try{const r=rules[0],name=people.find(p=>p.id===r.person_id)?.name??"Darbuotojas";
   if(!await ask({title:"Pašalinti darbuotojo priskyrimą?",text:name+" · "+a.street+" · "+(service==="laiptine"?"Laiptinės":"Teritorija")+". Nuo rytojaus. Atlikti darbai, nuotraukos ir darbuotojo paskyra lieka; jau pakeisti būsimi darbai saugomi.",confirmLabel:"Pašalinti priskyrimą",confirmVariant:"destructive"}))return;
   const v=await mutate("schedules",{action:"change",operation:"remove",scope:"assignment",id:r.id,expectedUpdatedAt:r.updated_at,confirmed:true,service,groupRules:assignmentRefs(rules)});
   toast.success("Priskyrimas pašalintas."+(v.preserved?" Išsaugoti ankstesni pakeisti darbai: "+v.preserved+".":""));
  }catch(e){toast.error(assignmentError(e));}finally{assignmentLock.current=false;}
 };
 const pilotSeedAllowed=ready&&session.role==="admin"&&location.hostname===PILOT_TEST_HOST&&!addresses.some(a=>a.street===PILOT_ADDRESS.street&&a.city===PILOT_ADDRESS.city);
 const seedPilot=async()=>{if(!pilotSeedAllowed||busy||pilotLock.current)return;pilotLock.current=true;try{if(!await ask({title:"Sukurti izoliuotą TEST adresą?",text:"V. Krėvės pr. 65, Kaunas. Tik bandomasis objektas, be darbuotojų, laiptinių kodų ir grafikų. LIVE nepaveikiamas.",confirmLabel:"Sukurti TEST adresą"}))return;
 const result=await mutate("addresses",{action:"create",data:{street:PILOT_ADDRESS.street,city:PILOT_ADDRESS.city,type:"abu",status:"aktyvus",entrances:0,instructions:"",accessCode:"",notes:""}});if(result.item?.street!==PILOT_ADDRESS.street||result.item?.city!==PILOT_ADDRESS.city)throw Error("TEST adresas nepatvirtintas");toast.success("TEST adresas parengtas");navigate({to:"/adresai/$addressId",params:{addressId:result.item.id}});}catch(e){toast.error("TEST adresas nepatvirtintas. Patikrinkite sąrašą prieš kartodami.")}finally{pilotLock.current=false;}};
 const active=addresses.filter(a=>!a.archivedAt&&!a.deletedAt);
 const archivedAddresses=addresses.filter(a=>a.archivedAt&&!a.deletedAt);
 const addressOptions=archived?archivedAddresses:active;
 const selectedAddressId=addressOptions.some(a=>a.id===term)?term:"";
 useEffect(()=>{if(addressReady&&term&&!selectedAddressId){setTerm("");setPage(1);}},[addressReady,term,selectedAddressId]);
 const today=todayISO();
 const {counts,assignments}=useMemo(()=>addressListContext(addresses,jobs,schedules,today),[addresses,jobs,schedules,today]);
 const showPeople=applicationView(session,"people"),showJobs=applicationView(session,"jobs")||applicationView(session,"calendar");
 const cardContext=useMemo(()=>addressServiceContext(people,jobs,schedules,today,{showPeople,showJobs}),[people,jobs,schedules,today,showPeople,showJobs]);
 const cities=useMemo(()=>Array.from(new Set(addresses.filter(a=>!a.deletedAt).map(a=>a.city))).sort((a,b)=>a.localeCompare(b,"lt")),[addresses]);
 const workers=useMemo(()=>people.filter(p=>p.role==="darbuotojas").slice().sort((a,b)=>a.name.localeCompare(b.name,"lt")),[people]);
 const filtered=useMemo<CoreAddress[]>(()=>addressListView(addresses,{addressId:selectedAddressId,priorityOnly,archived,sort,filters,counts,assignments}),[addresses,selectedAddressId,priorityOnly,archived,sort,filters,counts,assignments]);
 const listReady=addressReady&&(ready||!filters.person&&!filters.assigned&&sort!=="jobs");
 const visibleFiltered=filtered.filter(a=>!recordHidden("addresses",a.id));
 const w=pageWindow(visibleFiltered.length,page,size);
 useEffect(()=>{if(listReady&&page!==w.page)setPage(w.page);},[listReady,w.page,page]);
 const undoArchive=(a:CoreAddress,result:any)=>result.item?.id===a.id&&result.item?.updatedAt?async()=>{try{await mutate("addresses",{action:"restore",id:a.id,expectedUpdatedAt:result.item.updatedAt});toast.success("Adresas atkurtas");}catch{toast.error("Atkurti nepavyko. Patikrinkite adresų archyvą.");}}:undefined;
 const submitArchive=async()=>{
   const a=archiveConfirm;if(!a||busy)return;
   try{
    const result=await mutate("addresses",{action:a.archivedAt?"restore":"archive",id:a.id,expectedUpdatedAt:a.updatedAt},undefined,()=>setArchiveConfirm(null));
    toast.success(a.archivedAt?"Adresas atkurtas":"Adresas archyvuotas, būsimi darbai sustabdyti",!a.archivedAt?undoArchive(a,result):undefined);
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
     const result=await mutate("addresses",a.archivedAt?{action:"purge",id:a.id,expectedUpdatedAt:a.updatedAt,confirmed:true}:{action:"archive",id:a.id,expectedUpdatedAt:a.updatedAt},undefined,()=>{setRemove(null);clearSelection();});
     toast.success(a.archivedAt?(result.retainedForPhotos?"Adresas pašalintas, susietos nuotraukos – šiukšliadėžėje":"Adresas ištrintas"):"Adresas perkeltas į archyvą",!a.archivedAt?undoArchive(a,result):undefined);
   }catch(e){toast.error(addressRemovalError(e))}

 };
 return <div>
  <PageHeader title={archived?"Adresų archyvas":"Adresai"} subtitle={addressReady?"Objektai: "+(archived?archivedAddresses.length:active.length):"Objektų sąrašas"}
   actions={!archived&&canCreate?<div className="flex flex-wrap gap-2"><Button disabled={!ready||busy} onClick={()=>{setEdit(undefined);setOpen(true)}}><Plus/>Pridėti adresą</Button>{pilotSeedAllowed&&<Button type="button" variant="outline" disabled={busy} onClick={()=>void seedPilot()}>Parengti V. Krėvės pr. 65 TEST</Button>}</div>:undefined}/>
  <div className="mb-3 flex min-w-0 items-center gap-2">
   <div className="min-w-0 flex-1"><SmartSelect aria-label="Pasirinkti adresą" className={inputCls+" w-full min-w-0"} value={selectedAddressId} onChange={e=>{setTerm(e.target.value);setPage(1)}}><option value="">Visi adresai</option>{addressOptions.slice().sort((a,b)=>(a.street+", "+a.city).localeCompare(b.street+", "+b.city,"lt",{numeric:true})).map(a=><option key={a.id} value={a.id}>{a.street}, {a.city}</option>)}</SmartSelect></div>
   <Button type="button" size="icon" className="size-11 shrink-0" variant={panel==="sort"?"default":"outline"} title="Rikiuoti adresus" aria-label="Rikiuoti adresus" aria-expanded={panel==="sort"} aria-controls="sa-address-sort" onClick={()=>setPanel(p=>p==="sort"?null:"sort")}><ArrowDownUp className="size-5"/></Button>
   <Button type="button" size="icon" className="relative size-11 shrink-0" variant={panel==="filter"||filterCount?"default":"outline"} title="Filtruoti adresus" aria-label={"Filtruoti adresus"+(filterCount?", aktyvūs filtrai: "+filterCount:"")} aria-expanded={panel==="filter"} aria-controls="sa-address-filters" onClick={()=>setPanel(p=>p==="filter"?null:"filter")}><SlidersHorizontal className="size-5"/>{filterCount>0&&<span className="absolute -right-1 -top-1 grid size-5 place-items-center rounded-full bg-primary text-[10px] text-primary-foreground ring-1 ring-background">{filterCount}</span>}</Button>
  </div>
  {panel==="sort"&&<section id="sa-address-sort" className="card-surface mb-3 space-y-2 p-3" aria-label="Adresų rikiavimas"><p className="text-sm font-semibold">Rikiuoti pagal</p>
   <div className="grid gap-1">{Object.entries(ADDRESS_SORTS).map(([key,label])=><label key={key} className="flex min-h-10 cursor-pointer items-center gap-2 text-sm"><input type="radio" disabled={!ready&&key==="jobs"} name="sa-address-sort" className="size-4 accent-primary" checked={sort===key} onChange={()=>{setSort(key as SortKey);setPage(1);setPanel(null)}}/>{label}</label>)}</div>
  </section>}
  {panel==="filter"&&<section id="sa-address-filters" className="card-surface mb-3 space-y-3 p-3" aria-label="Adresų filtrai">
   <div className="grid min-w-0 gap-3 sm:grid-cols-2">
    <label className="space-y-1 text-sm"><span>Miestas</span><SmartSelect className={inputCls+" w-full"} value={filters.city} onChange={e=>updateFilter("city",e.target.value)}><option value="">Visi miestai</option>{cities.map(city=><option key={city} value={city}>{city}</option>)}</SmartSelect></label>
    <label className="space-y-1 text-sm"><span>Valymo tipas</span><SmartSelect className={inputCls+" w-full"} value={filters.type} onChange={e=>updateFilter("type",e.target.value)}><option value="">Visi tipai</option>{Object.entries(ADDRESS_TYPE_LABEL).map(([key,label])=><option key={key} value={key}>{label}</option>)}</SmartSelect></label>
    <label className="space-y-1 text-sm"><span>Darbuotojas</span><SmartSelect disabled={!ready} className={inputCls+" w-full"} value={filters.person} onChange={e=>updateFilter("person",e.target.value)}><option value="">Visi darbuotojai</option>{workers.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</SmartSelect></label>
    <label className="space-y-1 text-sm"><span>Laiptinių kodai</span><SmartSelect className={inputCls+" w-full"} value={filters.code} onChange={e=>updateFilter("code",e.target.value)}><option value="">Visi objektai</option><option value="yes">Yra bent vienas kodas</option><option value="no">Nėra nė vieno kodo</option></SmartSelect></label>
    <label className="space-y-1 text-sm"><span>Priskyrimai</span><SmartSelect disabled={!ready} className={inputCls+" w-full"} value={filters.assigned} onChange={e=>updateFilter("assigned",e.target.value)}><option value="">Visi objektai</option><option value="yes">Priskirti</option><option value="no">Nepriskirti</option></SmartSelect></label>
    <label className="space-y-1 text-sm"><span>Objekto būsena</span><SmartSelect className={inputCls+" w-full"} value={filters.status} onChange={e=>updateFilter("status",e.target.value)}><option value="">Visos būsenos</option>{Object.entries(OBJECT_STATUS_LABEL).map(([key,label])=><option key={key} value={key}>{label}</option>)}</SmartSelect></label>
   </div>
   <label className="flex min-h-10 w-fit cursor-pointer items-center gap-2 text-sm font-medium"><input type="checkbox" checked={priorityOnly} onChange={e=>{setPriorityOnly(e.target.checked);setPage(1)}} className="size-4 accent-primary"/>Tik prioritetiniai objektai</label>
   <div className="flex flex-wrap gap-2"><Button type="button" size="sm" variant="outline" onClick={()=>{setFilters({...DEFAULT_ADDRESS_FILTERS});setPriorityOnly(false);setPage(1)}}>Išvalyti filtrus</Button><Button type="button" size="sm" onClick={()=>setPanel(null)}>Taikyti ({ready?filtered.length:"—"})</Button></div>
  </section>}
  <CoreShellStatus required={listReady?["addresses"]:undefined}/>
  {listReady&&<><div className="mb-3 flex flex-wrap items-center gap-2">
   <Button type="button" size="sm" variant={selectMode?"default":"outline"} aria-pressed={selectMode} disabled={busy} onClick={()=>selectMode?clearSelection():setSelectMode(true)}>{selectMode?"Atšaukti pasirinkimą":"Pasirinkti"}</Button>
   {selectMode&&<Button type="button" size="sm" variant="outline" disabled={busy||!filtered.length} onClick={()=>setShareIds(shareIds.length===filtered.length?[]:filtered.map(a=>a.id))}>{shareIds.length===filtered.length?"Atžymėti visus":"Pasirinkti visus"}</Button>}
   {selectMode&&<span className="text-sm text-muted-foreground">Pažymėkite korteles, kurias norite valdyti.</span>}
   <span className="ml-auto text-xs text-muted-foreground" role="status">{filterCount||term?filtered.length+" rasta · ":""}{ADDRESS_SORTS[sort]}</span>
  </div>
  {selectMode&&shareOpen&&<RecordShare records={filtered.filter(a=>shareIds.includes(a.id)).map(a=>({id:a.id,title:a.street+", "+a.city,fields:{"Tipas":a.type==="abu"?"Laiptinė ir teritorija":a.type==="laiptine"?"Laiptinė":"Teritorija","Laiptinių skaičius":String(a.entrances??0),"Aptarnavimo pradžia":a.serviceStartedAt||"Nežinoma"}}))} fields={["Tipas","Laiptinių skaičius","Aptarnavimo pradžia"]} defaults={["Tipas","Laiptinių skaičius"]} disabled={busy} onClear={clearSelection}/>}
  <div className="space-y-3">{visibleFiltered.length?visibleFiltered.slice(w.offset,w.to).map(a=><div key={a.id}>{recordPending("addresses",a.id)&&<p role="status" className="mb-1 text-xs text-muted-foreground">Vykdomas veiksmas…</p>}<CountedAddressCard fullReady={ready} address={a} selection={selectMode?{checked:shareIds.includes(a.id),disabled:busy,onChange:()=>setShareIds(v=>v.includes(a.id)?v.filter(x=>x!==a.id):[...v,a.id])}:undefined}
   jobCount={ready?(counts.get(a.id)||0):null} serviceContext={ready?cardContext.get(a.id):undefined} assignmentsReady={ready&&showPeople&&showJobs} assignmentsRestricted={!showPeople||!showJobs} onServiceAssign={ready&&canAssign&&!a.archivedAt&&!recordPending("addresses",a.id)&&!useCalendarFor(a)?service=>startAssignment(a,service):undefined} onServiceEdit={ready&&canAssign&&!a.archivedAt&&!recordPending("addresses",a.id)&&!useCalendarFor(a)?(service,rules)=>startAssignment(a,service,rules):undefined} onServiceTransfer={ready&&canAssign&&!a.archivedAt&&!recordPending("addresses",a.id)&&!useCalendarFor(a)?(service,rules)=>{if(!busy)setTransfer({address:a,rules,service});}:undefined} onServiceRemove={ready&&canAssign&&!a.archivedAt&&!recordPending("addresses",a.id)&&!useCalendarFor(a)?(service,rules)=>void removeAssignment(a,service,rules):undefined}
   onOpenCalendar={ready&&useCalendarFor(a)?()=>applicationJobAction(session,"create")?void navigate({to:"/kalendorius",search:{addressId:a.id,plan:"1"}}):void navigate({to:"/kalendorius",search:{addressId:a.id}}):undefined} onAssign={ready&&canAssign&&!recordPending("addresses",a.id)&&!useCalendarFor(a)?()=>startAssignment(a):undefined} onEdit={ready&&canEdit&&!recordPending("addresses",a.id)?()=>{if(!busy){setEdit(a);setOpen(true)}}:undefined} onRemove={ready&&!recordPending("addresses",a.id)&&(a.archivedAt?canPurge:canArchive)?()=>setRemove(a):undefined} onArchive={ready&&canArchive&&!recordPending("addresses",a.id)?()=>setArchiveConfirm(a):undefined}/></div>):
   <EmptyState icon={<Building2 className="size-8"/>} title={archived?"Archyvas tuščias":"Adresų nerasta"}
    text="Pabandykite pakeisti paiešką ar filtrus arba pridėti adresą."/>}</div>
  {selectMode&&<section className="my-3 flex flex-wrap items-center gap-2 rounded-xl border border-primary bg-card p-3" aria-label="Pasirinktų objektų veiksmai">
   <strong className="mr-auto text-sm" role="status">Pasirinkta: {filtered.filter(a=>shareIds.includes(a.id)).length}</strong>
   <Button type="button" size="sm" variant="outline" disabled={busy||!shareIds.length} onClick={()=>setShareOpen(v=>!v)}>{shareOpen?"Slėpti dalijimąsi":"Dalintis"}</Button>
   {(archived?canPurge:canArchive)&&<Button type="button" size="sm" variant="destructive" disabled={busy||batchBusy||!filtered.some(a=>shareIds.includes(a.id))} onClick={()=>{const selected=filtered.filter(a=>shareIds.includes(a.id));if(selected.length===1)setRemove(selected[0]);else setBatchRemove(selected)}}>Šalinti</Button>}
   <Button type="button" size="sm" variant="ghost" onClick={clearSelection}>Atšaukti</Button>

  </section>}
  <Pagination total={visibleFiltered.length} page={w.page} size={size} onPage={p=>{setPage(p);window.scrollTo(0,0)}}/>

  {ready&&canEdit&&<AddressFormDialog open={open} onOpenChange={setOpen} address={edit}/>}
  {ready&&canAssign&&transfer&&<AddressScheduleTransferDialog key={transfer.rules[0].id+":"+transfer.service} {...transfer} onClose={()=>setTransfer(null)}/>}
  {ready&&canAssign&&<WorkAssignmentDialog address={assignTo} open={Boolean(assignTo)} service={assignService} editRule={editRule} groupRules={groupRules} onOpenChange={v=>{if(!foregroundBusy&&!v){setAssignTo(null);setAssignService(undefined);setEditRule(null);setGroupRules(null);}}}/>}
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
   busy={busy} closeBusy={foregroundBusy} confirmLabel="Ištrinti" onConfirm={()=>void submitDelete()}/></>}
 </div>;
}
