import { useRef,useState,type TouchEvent } from "react";
import { Link } from "@tanstack/react-router";
import { Archive,ArchiveRestore,Building2,CalendarDays,Eye,Image,MoreHorizontal,Pencil,Plus,Star,Trash2,TreeDeciduous,UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Pill } from "./ui-bits";
import {AddressIdentity,AddressService} from "./SharedRecordPresentation";
import { MapsLink,MapPinLink } from "./MapsLink";
import { OBJECT_STATUS_LABEL,type Address } from "@/lib/types";
import {propertyAdministratorLabel} from "@/lib/address-extensions.mjs";
import {TerritoryPlanLink} from "./ObjectPlanGallery";
import {addressCardAccess} from "@/lib/address-card-access.mjs";

export function AddressCard({address:a,jobCount,photoCount,onAssign,onEdit,onRemove,onArchive,onPreview,selection,inlineAccess=false,showAccessCodes=false,assignedNames=[],nextVisit}:{
 address:Pick<Address,"id"|"street"|"city"|"type">&Partial<Address>;jobCount:number|null;photoCount:number|null;
 onAssign?:()=>void;onEdit?:()=>void;onRemove?:()=>void;onArchive?:()=>void;onPreview?:(trigger:HTMLButtonElement)=>void;
 selection?:{checked:boolean;disabled?:boolean;onChange:()=>void};
 inlineAccess?:boolean;showAccessCodes?:boolean;assignedNames?:string[];nextVisit?:{date:string;time:string};
}){
 const summary=addressCardAccess(a,false);
 const [shown,setShown]=useState(false);const actionCount=Number(!!onArchive)+Number(!!onEdit)+Number(!!onRemove),swipeWidth=actionCount*62;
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
 return <article className="relative min-w-0 overflow-hidden rounded-xl" onTouchStart={start} onTouchEnd={end}>
  {actionCount>0&&<div aria-hidden={!shown||Boolean(selection)} style={{width:swipeWidth}} className="absolute inset-y-0 right-0 flex items-stretch justify-end gap-px bg-muted/80 p-1">
   {onArchive&&<button type="button" tabIndex={shown&&!selection?0:-1} onClick={()=>{onArchive();setShown(false)}}
     className="flex w-[61px] flex-col items-center justify-center gap-1 rounded-lg bg-card px-1 text-[11px] font-semibold text-primary"
     aria-label={a.archivedAt?"Atkurti adresą":"Archyvuoti adresą"}>
     {a.archivedAt?<ArchiveRestore className="size-5"/>:<Archive className="size-5"/>}{a.archivedAt?"Atkurti":"Archyvas"}
   </button>}
   {onEdit&&<button type="button" tabIndex={shown&&!selection?0:-1} onClick={()=>{onEdit();setShown(false)}}
    className="flex w-[61px] flex-col items-center justify-center gap-1 rounded-lg bg-card px-1 text-[11px] font-semibold text-primary"
    aria-label={"Redaguoti "+a.street}><Pencil className="size-5"/>Redaguoti</button>}
   {onRemove&&<button type="button" tabIndex={shown&&!selection?0:-1} onClick={()=>{onRemove();setShown(false)}}
     className="flex w-[61px] flex-col items-center justify-center gap-1 rounded-lg bg-destructive/10 px-1 text-[11px] font-semibold text-destructive"
     aria-label={"Ištrinti "+a.street}><Trash2 className="size-5"/>Ištrinti</button>}
  </div>}
  <div className="relative min-w-0 bg-card transition-transform duration-200 ease-out"
   style={{transform:shown&&!selection&&actionCount?`translateX(-${swipeWidth}px)`:"translateX(0)"}}>
   <div className={"card-surface min-w-0 p-4 sm:p-5"+(selection?.checked?" border-primary bg-primary/5 ring-1 ring-primary":"")}>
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
       <div className="flex flex-wrap gap-x-3 gap-y-1">
       {a.type!=="teritorija"&&a.stairwellVisitsPerWeek!=null&&<span>Laiptinės: {a.stairwellVisitsPerWeek} k./sav.</span>}
       {a.type!=="laiptine"&&a.territoryVisitsPerWeek!=null&&<span>Teritorija: {a.territoryVisitsPerWeek} k./sav.</span>}
       </div>
      </div>
      {inlineAccess&&!selection&&!a.archivedAt&&(assignedNames.length>0||nextVisit)&&<div className={"grid min-w-0 gap-2 "+(assignedNames.length>0&&nextVisit?"grid-cols-2":"grid-cols-1")}>
       {assignedNames.length>0&&<div className="flex min-w-0 items-start gap-1.5 rounded-lg border px-2 py-2"><UserRound className="mt-1 size-4 shrink-0 text-muted-foreground" aria-hidden="true"/><div className="min-w-0"><p className="text-[10px] leading-tight text-muted-foreground">Priskirti darbuotojai</p><p className="break-words text-xs font-semibold">{assignedNames.join(", ")}</p></div></div>}
       {nextVisit&&<div className="flex min-w-0 items-start gap-1.5 rounded-lg border px-2 py-2"><CalendarDays className="mt-1 size-4 shrink-0 text-muted-foreground" aria-hidden="true"/><div className="min-w-0"><p className="text-[10px] leading-tight text-muted-foreground">Artimiausias darbas</p><strong className="break-words text-xs text-primary">{nextVisit.date}{nextVisit.time?" · "+nextVisit.time:""}</strong></div></div>}
      </div>}
      {inlineAccess&&!selection&&<AddressAccessSummary address={a} showAccessCodes={showAccessCodes}/>}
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
   {actionCount>0&&<button type="button" className="absolute right-2 top-2 grid size-10 place-items-center rounded-lg text-muted-foreground hover:bg-muted"
    aria-label={shown?"Uždaryti adreso veiksmus":"Rodyti adreso veiksmus"} aria-expanded={shown&&!selection}
    disabled={Boolean(selection)} onClick={()=>setShown(v=>!v)}><MoreHorizontal className="size-5"/></button>}
  </div>
 </article>;
}

 // Compact original-card extension; no request, extra dialog, export or mutation.
function AddressAccessSummary({address,showAccessCodes}:{address:Partial<Address>;showAccessCodes:boolean}){
 const info=addressCardAccess(address,showAccessCodes);
 const code=(v:string)=><code className="min-w-0 break-all rounded bg-primary/10 px-2 py-0.5 font-mono text-sm font-semibold text-primary">{v}</code>;
 const field=(label:string,v:string)=>v?<p className="min-w-0 break-words"><span className="text-muted-foreground">{label}: </span><span className="font-medium">{v}</span></p>:null;
 const rows=info.stairs;
 if(!rows.length&&!info.legacyCode&&!info.water&&!info.tools&&!info.notes&&!info.territory&&address.territoryAreaM2==null&&!address.id)return null;
 return <section className="min-w-0 space-y-2 border-t pt-3 text-xs" aria-label="Objekto prieiga ir darbo informacija">
 {rows.map(r=><details key={r.number} className="group min-w-0 rounded-lg border bg-card px-3 py-2">
 <summary className="flex min-h-8 cursor-pointer list-none flex-wrap items-center gap-2"><strong className="flex-1">{r.number} laiptinė</strong>{r.code&&code(r.code)}<span aria-hidden="true" className="text-muted-foreground transition-transform group-open:rotate-180">⌄</span></summary>
 <div className="mt-2 grid min-w-0 gap-1 border-t pt-2 sm:grid-cols-2">{r.floorCount!==null&&r.floorCount!==info.buildingFloors&&<p><span className="text-muted-foreground">Aukštų skaičius: </span><strong>{r.floorCount}</strong></p>}{field("Vanduo",r.water)}{field("Įrankiai",r.tools)}{field("Instrukcijos",r.instructions??"")}{field("Pastabos",r.notes)}</div>
 </details>)}
 {info.legacyCode&&<div className="flex flex-wrap items-center justify-between gap-2"><span className="text-muted-foreground">Bendras durų kodas</span>{code(info.legacyCode)}</div>}
 {info.territory&&<div className="flex min-w-0 items-start gap-2 rounded-lg border px-3 py-2"><TreeDeciduous className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true"/><div className="min-w-0 flex-1 space-y-1"><strong>Teritorija{info.territory.area!==null?" · "+info.territory.area.toLocaleString("lt-LT")+" m²":""}</strong>{address.territoryAreaOutdated&&<span className="ml-1.5 text-[11px] text-amber-700 dark:text-amber-300">· Senas plotas – reikia atnaujinti</span>}{field("Pastebėjimai",address.territoryObservations??"")}{field("Įrankiai",info.territory.tools)}<div className="flex min-w-0 flex-wrap items-center justify-between gap-1">{info.territory.entranceNumber!==null&&field("Laiptinė",info.territory.entranceNumber+" laiptinė")}{info.territory.code&&code(info.territory.code)}</div>{address.id&&<TerritoryPlanLink addressId={address.id}/>}</div></div>}{!info.territory&&address.id&&<div className="space-y-1">{field("Pastebėjimai",address.territoryObservations??"")}<TerritoryPlanLink addressId={address.id}/></div>}
 {field("Bendra vandens vieta",info.water)}{field("Bendra įrankių vieta",info.tools)}{field("Objekto pastabos",info.notes)}
 </section>;
}
