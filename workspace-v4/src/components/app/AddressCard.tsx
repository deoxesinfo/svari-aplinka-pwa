import { useEffect,useRef,useState,type TouchEvent } from "react";
import { Link } from "@tanstack/react-router";
import { Archive,ArchiveRestore,ArrowLeftRight,Building2,CalendarDays,Eye,Image,MoreHorizontal,Pencil,Plus,Star,Trash2,TreeDeciduous,UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Pill } from "./ui-bits";
import {AddressIdentity,AddressService} from "./SharedRecordPresentation";
import { MapsLink,MapPinLink } from "./MapsLink";
import { OBJECT_STATUS_LABEL,type Address } from "@/lib/types";
import {propertyAdministratorLabel} from "@/lib/address-extensions.mjs";
import {TerritoryPlanLink} from "./ObjectPlanGallery";
import {addressCardAccess} from "@/lib/address-card-access.mjs";
import type {CoreSchedule} from "@/lib/core-data";
import {formatRecurrence} from "@/lib/assignment-labels";
import {weeklyDuplicateProposal,scheduleConversionToday} from "@/lib/schedule-conversion.mjs";
type Service="laiptine"|"teritorija";
type ServiceInfo={rules:{rule:CoreSchedule;name:string}[];workers:{id:string;name:string}[];next:{date:string;time:string}|null};
type ServiceContext=Record<Service,ServiceInfo>;
type ServiceActions={onServiceMerge?:(rule:CoreSchedule,draft:Omit<CoreSchedule,"id"|"active"|"created_at"|"updated_at">)=>void;onServiceAssign?:(s:Service)=>void;onServiceEdit?:(s:Service,r:CoreSchedule)=>void;onServiceTransfer?:(s:Service,r:CoreSchedule)=>void};

export function AddressCard({address:a,jobCount,photoCount,onAssign,onEdit,onRemove,onArchive,onPreview,selection,inlineAccess=false,showAccessCodes=false,serviceContext,assignmentsReady=false,assignmentsRestricted=false,onServiceAssign,onServiceEdit,onServiceTransfer,onServiceMerge}:{
 address:Pick<Address,"id"|"street"|"city"|"type">&Partial<Address>;jobCount:number|null;photoCount:number|null;
 onAssign?:()=>void;onEdit?:()=>void;onRemove?:()=>void;onArchive?:()=>void;onPreview?:(trigger:HTMLButtonElement)=>void;
 selection?:{checked:boolean;disabled?:boolean;onChange:()=>void};
 inlineAccess?:boolean;showAccessCodes?:boolean;serviceContext?:ServiceContext;assignmentsReady?:boolean;assignmentsRestricted?:boolean;
}&ServiceActions){
 const summary=addressCardAccess(a,false);
 const [shown,setShown]=useState(false);const actionCount=Number(!!onArchive)+Number(!!onEdit)+Number(!!onRemove);
 const menu=useRef<HTMLDivElement>(null),trigger=useRef<HTMLButtonElement>(null);
 useEffect(()=>{if(!shown)return;const close=(e:PointerEvent)=>{if(!menu.current?.contains(e.target as Node))setShown(false);};const key=(e:KeyboardEvent)=>{if(e.key==="Escape"){setShown(false);trigger.current?.focus();}};document.addEventListener("pointerdown",close);document.addEventListener("keydown",key);return()=>{document.removeEventListener("pointerdown",close);document.removeEventListener("keydown",key);};},[shown]);
 useEffect(()=>{if(selection||!actionCount)setShown(false);},[!!selection,actionCount]);
 const touch=useRef<{x:number;y:number}|null>(null);
 const justSwiped=useRef(false);
 const start=(e:TouchEvent<HTMLElement>)=>{if(selection||!actionCount)return;const p=e.changedTouches[0];if(p)touch.current={x:p.clientX,y:p.clientY}};
 const end=(e:TouchEvent<HTMLElement>)=>{
  const p=e.changedTouches[0],from=touch.current;touch.current=null;
  if(!p||!from)return;
  const dx=p.clientX-from.x,dy=p.clientY-from.y;
  if(Math.abs(dx)>55&&Math.abs(dx)>Math.abs(dy)*1.35){
   justSwiped.current=true;setShown(dx<0);
   window.setTimeout(()=>{justSwiped.current=false},250);
  }
 };
 return <article className={"relative min-w-0 rounded-xl"+(shown?" z-20":"")} onTouchStart={start} onTouchEnd={end}>
  <div className="relative min-w-0 bg-card">
   <div className={"card-surface min-w-0 p-3 sm:p-4"+(selection?.checked?" border-primary bg-primary/5 ring-1 ring-primary":"")}>
    <div className="min-w-0 space-y-2.5">
      <div className="flex items-start gap-2 pr-9">
       {selection&&<label className="flex size-11 shrink-0 cursor-pointer items-center justify-center"><input type="checkbox" className="size-6 accent-primary" aria-label={"Pažymėti objektą "+a.street} checked={selection.checked} disabled={selection.disabled} onChange={selection.onChange}/></label>}
       <AddressIdentity street={a.street} city={a.city} title={<Link to="/adresai/$addressId" params={{addressId:a.id}} className="block break-words text-base font-semibold text-foreground hover:text-primary hover:underline">{a.street}</Link>}/>
      </div>
      {propertyAdministratorLabel(a)&&<p className="text-xs text-muted-foreground">Administratorius: {propertyAdministratorLabel(a)}</p>}
      {a.territoryAreaM2!=null&&(!inlineAccess||a.type==="laiptine")&&<p className="text-xs font-medium">Teritorijos plotas: {a.territoryAreaM2.toLocaleString("lt-LT")} m²</p>}{a.territoryAreaOutdated&&(!inlineAccess||a.type==="laiptine")&&<Pill tone="warning">Senas plotas – reikia atnaujinti</Pill>}
      <div className="flex flex-wrap items-center gap-1.5 text-xs">
       <AddressService type={a.type}/>
       {a.isPriority&&<Pill tone="warning"><Star className="size-3"/>Prioritetinis objektas</Pill>}
       {a.archivedAt?<Pill tone="warning">Archyvuotas</Pill>:<Pill tone={a.status==="nebeaptarnaujamas"?"danger":a.status==="naujas"?"success":"neutral"}>
        {OBJECT_STATUS_LABEL[a.status||"aktyvus"]}</Pill>}
      </div>
      <div className="min-w-0 space-y-1 rounded-lg bg-muted/35 px-3 py-2 text-xs text-muted-foreground">
       <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1"><Building2 className="size-4 shrink-0" aria-hidden="true"/>{summary.buildingFloors!==null&&<strong className="text-foreground">Namas: {summary.buildingFloors} aukšt.</strong>}{a.type!=="teritorija"&&<span>{a.entranceDetails?.length??a.entrances??0} laipt.</span>}<span>{jobCount===null?"Darbai –":jobCount+" darbai"}</span><span className="ml-auto flex items-center gap-1"><Image className="size-3.5" aria-hidden="true"/>{photoCount===null?"Nuotr. –":photoCount+" nuotr."}</span></div>
      </div>
      {inlineAccess&&!selection&&<AddressAccessSummary address={a} showAccessCodes={showAccessCodes} context={serviceContext} ready={assignmentsReady} restricted={assignmentsRestricted} onServiceAssign={onServiceAssign} onServiceEdit={onServiceEdit} onServiceTransfer={onServiceTransfer} onServiceMerge={onServiceMerge}/>}
    </div>
    <div className="mt-4 flex min-w-0 flex-nowrap items-center gap-1 border-t pt-3 sm:gap-2">
     {!a.archivedAt&&onAssign&&<Button type="button" size="sm" className="min-h-10 min-w-0 shrink gap-1 rounded-lg px-1.5 text-[11px] sm:gap-2 sm:px-3 sm:text-xs" onClick={onAssign} aria-label="Sukurti darbą"><Plus className="size-4"/><span className="truncate">Sukurti darbą</span></Button>}
     {onPreview&&<Button type="button" size="icon" variant="outline" className="size-10 shrink-0 rounded-lg text-primary" title="Peržiūrėti adresą" aria-label={"Peržiūrėti "+a.street} aria-haspopup="dialog" onClick={e=>onPreview(e.currentTarget)}><Eye className="size-4"/></Button>}
     <div className="ml-auto"/>
     <MapPinLink street={a.street} city={a.city} latitude={a.latitude} longitude={a.longitude} confirmed={Boolean(a.gpsLocationConfirmed)}/>
     <MapsLink street={a.street} city={a.city} latitude={a.latitude} longitude={a.longitude} confirmed={Boolean(a.gpsLocationConfirmed)} iconOnly/>
     {onEdit&&<Button size="icon" variant="outline" className="size-10 shrink-0 rounded-lg" title="Redaguoti" aria-label={"Redaguoti "+a.street} onClick={onEdit}><Pencil className="size-4"/></Button>}
    </div>
   </div>
   {actionCount>0&&<div ref={menu} className="absolute right-2 top-2 z-20">
    <button ref={trigger} type="button" className="ml-auto grid size-10 place-items-center rounded-lg text-muted-foreground hover:bg-muted" aria-label={shown?"Uždaryti adreso veiksmus":"Rodyti adreso veiksmus"} aria-expanded={shown&&!selection} disabled={Boolean(selection)} onClick={()=>setShown(v=>!v)}><MoreHorizontal className="size-5"/></button>
    {shown&&!selection&&<div className="absolute right-0 top-full mt-1 w-44 max-w-[calc(100vw-2rem)] space-y-0.5 rounded-lg border bg-card p-1 shadow-lg" aria-label="Adreso veiksmai">
      {onEdit&&<button type="button" className="flex min-h-11 w-full items-center gap-2 rounded-md px-2 text-left text-sm hover:bg-muted" onClick={()=>{setShown(false);onEdit()}}><Pencil className="size-4 shrink-0 text-primary"/>Redaguoti</button>}
      {onArchive&&<button type="button" className="flex min-h-11 w-full items-center gap-2 rounded-md px-2 text-left text-sm hover:bg-muted" onClick={()=>{setShown(false);onArchive()}}>{a.archivedAt?<ArchiveRestore className="size-4 shrink-0"/>:<Archive className="size-4 shrink-0"/>}{a.archivedAt?"Atkurti":"Archyvuoti"}</button>}
      {onRemove&&<button type="button" className="flex min-h-11 w-full items-center gap-2 rounded-md px-2 text-left text-sm text-destructive hover:bg-destructive/10" onClick={()=>{setShown(false);onRemove()}}><Trash2 className="size-4 shrink-0"/>Ištrinti</button>}
    </div>}
   </div>}
  </div>
 </article>;
}

// Compact service groups use the same authorized data and original card actions.
function AddressAccessSummary({address,showAccessCodes,context,ready,restricted,onServiceAssign,onServiceEdit,onServiceTransfer,onServiceMerge}:{address:Partial<Address>;showAccessCodes:boolean;context?:ServiceContext;ready:boolean;restricted:boolean}&ServiceActions){
 const info=addressCardAccess(address,showAccessCodes);
 const code=(v:string)=><code className="min-w-0 break-all rounded bg-primary/10 px-2 py-0.5 font-mono text-xs font-semibold text-primary">{v}</code>;
 const field=(label:string,v:string)=>v?<p className="min-w-0 whitespace-pre-wrap break-words"><span className="text-muted-foreground">{label}: </span><span className="font-medium">{v}</span></p>:null;
 const editable=ready&&!address.archivedAt&&!address.deletedAt&&!(["sustabdytas","nebeaptarnaujamas"] as string[]).includes(address.status??"");
 const rows=info.stairs.length?info.stairs:Array.from({length:Math.min(100,Math.max(0,address.entrances??0))},(_,i)=>({number:i+1,code:"",water:"",tools:"",notes:"",instructions:"",floorCount:null}));
 const assignments=(service:Service)=>{
  const data=context?.[service],rules=data?.rules??[],workers=data?.workers??[],other=workers.filter(p=>!rules.some(r=>r.rule.person_id===p.id));
  const serviceLabel=service==="laiptine"?"laiptinių":"teritorijos";
  const grouped=new Map<string,{name:string;rules:CoreSchedule[]}>();for(const {rule,name} of rules){const g=grouped.get(rule.person_id)??{name,rules:[]};if(!g.rules.some(r=>r.id===rule.id))g.rules.push(rule);grouped.set(rule.person_id,g);}
  const allRules=[...new Map([...(context?.laiptine.rules??[]),...(context?.teritorija.rules??[])].map(({rule})=>[rule.id,rule])).values()];
  return <div className="space-y-1.5 border-y py-2"><p className="text-xs text-muted-foreground">Priskirti darbuotojai</p>
   {!ready?<p className="text-xs text-muted-foreground">{restricted?"Priskyrimų peržiūra neprieinama":"Tikrinami priskyrimai…"}</p>:<>
   {[...grouped].map(([personId,g])=>{
     const title=(rule:CoreSchedule)=>formatRecurrence({...rule,service_types:[service]})+(service==="laiptine"&&rule.stair_entrance_numbers?.length?" · Laiptinės: "+rule.stair_entrance_numbers.join(", "):"");
     const proposal=g.rules.length>1?weeklyDuplicateProposal(allRules,g.rules[0].id,scheduleConversionToday()):null;
     const weekly=g.rules.filter(r=>r.recurrence==="weekly"),labels=[...new Set([...g.rules.filter(r=>r.recurrence!=="weekly").map(title),...(weekly.length?[title({...weekly[0],stair_days:[...new Set(weekly.flatMap(r=>r.stair_days))].sort((a,b)=>a-b),yard_days:[...new Set(weekly.flatMap(r=>r.yard_days))].sort((a,b)=>a-b)})]:[])])];
     const actions=(rule:CoreSchedule)=><><Button type="button" size="icon" variant="outline" className="size-9 shrink-0 text-primary" title="Pakeisti darbuotoją" aria-label={"Pakeisti "+serviceLabel+" darbuotoją "+g.name} disabled={!editable||!onServiceTransfer} onClick={()=>onServiceTransfer?.(service,rule)}><ArrowLeftRight className="size-4"/></Button><Button type="button" size="icon" variant="outline" className="size-9 shrink-0 text-primary" title="Redaguoti grafiką" aria-label={"Redaguoti "+serviceLabel+" grafiką "+g.name} disabled={!editable||!onServiceEdit} onClick={()=>onServiceEdit?.(service,rule)}><Pencil className="size-4"/></Button></>;
     return <div key={personId} className="min-w-0 space-y-1">
       <div className="flex min-w-0 items-center gap-1.5"><UserRound className="size-4 shrink-0 text-primary"/><div className="min-w-0 flex-1"><p className="break-words font-semibold">{g.name}</p>{labels.map(label=><p key={label} className="break-words text-[11px] text-muted-foreground">{label}</p>)}</div>{g.rules.length===1&&editable&&(onServiceTransfer||onServiceEdit)&&actions(g.rules[0])}</div>
       {g.rules.length>1&&editable&&(onServiceEdit||onServiceTransfer)&&<details className="ml-5 rounded-md bg-muted/35 px-2 py-1"><summary className="cursor-pointer font-medium">{g.rules.length} grafikai · Tvarkyti</summary>{proposal&&onServiceMerge&&<Button type="button" size="sm" variant="outline" className="my-1 w-full" onClick={()=>onServiceMerge(proposal.rule,proposal.draft)}>Sujungti suderinamus grafikus</Button>}{g.rules.map(rule=><div key={rule.id} className="flex min-w-0 items-center gap-1 border-t py-1"><span className="min-w-0 flex-1 break-words text-[11px]">{title(rule)}</span>{actions(rule)}</div>)}</details>}
     </div>;
   })}
   {other.map(p=><div key={p.id} className="flex items-start gap-1.5"><UserRound className="size-4 shrink-0 text-primary"/><div><p className="font-semibold">{p.name}</p><p className="text-[11px] text-muted-foreground">Priskirtas laukiantis darbas</p></div></div>)}
   {!rules.length&&!workers.length&&<div className="flex items-center gap-2"><UserRound className="size-4 shrink-0 text-amber-700"/><span className="flex-1 font-medium text-amber-700 dark:text-amber-300">Nepriskirta</span>{editable&&onServiceAssign&&<Button type="button" size="icon" className="size-9 shrink-0" aria-label={"Priskirti "+serviceLabel+" darbuotoją"} title="Priskirti darbuotoją" onClick={()=>onServiceAssign(service)}><Plus className="size-4"/></Button>}</div>}
   </>}
   {ready&&<div className="flex flex-wrap items-center gap-1.5 text-muted-foreground"><CalendarDays className="size-3.5 shrink-0"/><span>Artimiausias darbas:</span><strong className="text-primary">{data?.next?data.next.date+(data.next.time?" · "+data.next.time:""):"—"}</strong></div>}
  </div>;
 };
 return <section className="min-w-0 space-y-2 border-t pt-2 text-xs" aria-label="Objekto prieiga ir darbo informacija">
 <div className={"grid min-w-0 items-start gap-2 "+(address.type==="abu"?"md:grid-cols-2":"grid-cols-1")} data-testid="compact-address-services">
 {address.type!=="teritorija"&&<section className="min-w-0 space-y-2 rounded-lg border p-2.5" aria-label="Laiptinės">
  <div className="flex flex-wrap items-center gap-1.5"><Building2 className="size-4 shrink-0 text-primary"/><strong className="text-sm">Laiptinės</strong>{address.stairwellVisitsPerWeek!=null&&<span className="ml-auto text-muted-foreground">{address.stairwellVisitsPerWeek} k./sav.</span>}</div>
  {assignments("laiptine")}
  {rows.map(r=><div key={r.number} className="min-w-0 space-y-1 rounded-md bg-muted/35 px-2 py-1.5"><div className="flex min-w-0 flex-wrap items-center gap-1.5"><strong className="flex-1">{r.number} laiptinė</strong>{r.code&&code(r.code)}</div>{field("Vanduo",r.water)}{field("Įrankiai",r.tools)}{field("Instrukcijos",r.instructions??"")}{field("Pastabos",r.notes)}</div>)}
  {info.legacyCode&&<div className="flex flex-wrap items-center justify-between gap-2"><span className="text-muted-foreground">Bendras durų kodas</span>{code(info.legacyCode)}</div>}
 </section>}
 {info.territory&&<section className="min-w-0 space-y-2 rounded-lg border p-2.5" aria-label="Teritorija">
  <div className="flex flex-wrap items-center gap-1.5"><TreeDeciduous className="size-4 shrink-0 text-primary"/><strong className="text-sm">Teritorija{info.territory.area!==null?" · "+info.territory.area.toLocaleString("lt-LT")+" m²":""}</strong>{address.territoryVisitsPerWeek!=null&&<span className="ml-auto text-muted-foreground">{address.territoryVisitsPerWeek} k./sav.</span>}</div>
  {assignments("teritorija")}
  {address.territoryAreaOutdated&&<span className="text-amber-700 dark:text-amber-300">Senas plotas – reikia atnaujinti</span>}
  <div className="flex min-w-0 flex-wrap items-center justify-between gap-1">{info.territory.entranceNumber!==null&&field("Prieiga",info.territory.entranceNumber+" laiptinė")}{info.territory.code&&code(info.territory.code)}</div>
  {field("Įrankiai",info.territory.tools)}{field("Instrukcijos",address.territoryInstructions??"")}{field("Pastebėjimai",address.territoryObservations??"")}{address.id&&<TerritoryPlanLink addressId={address.id} thumbnail/>}
 </section>}
 </div>
 {!info.territory&&address.id&&(address.territoryAreaM2!=null||address.territoryObservations||address.planPhotoIds?.length)?<div className="space-y-1">{field("Pastebėjimai",address.territoryObservations??"")}<TerritoryPlanLink addressId={address.id} thumbnail/></div>:null}
 {(info.water||info.tools||info.notes||address.instructions||address.serviceStartedAt||address.serviceEndedAt)&&<div className="space-y-1 rounded-md bg-muted/35 px-2 py-2"><strong>Bendra informacija</strong>{field("Bendra vandens vieta",info.water)}{field("Bendra įrankių vieta",info.tools)}{field("Bendros valymo instrukcijos",address.instructions??"")}{field("Objekto pastabos",info.notes)}{field("Aptarnavimo pradžia",address.serviceStartedAt??"")}{field("Aptarnavimo pabaiga",address.serviceEndedAt??"")}</div>}
 </section>;
}
