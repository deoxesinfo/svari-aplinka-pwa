import { useRef,useState,type TouchEvent } from "react";
import { Link } from "@tanstack/react-router";
import { Archive,ArchiveRestore,Eye,MoreHorizontal,Pencil,Plus,Star,Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Pill } from "./ui-bits";
import {AddressIdentity,AddressService} from "./SharedRecordPresentation";
import { MapsLink,MapPinLink } from "./MapsLink";
import { OBJECT_STATUS_LABEL,type Address } from "@/lib/types";

export function AddressCard({address:a,jobCount,photoCount,onAssign,onEdit,onRemove,onArchive,onPreview,selection}:{
 address:Pick<Address,"id"|"street"|"city"|"type">&Partial<Address>;jobCount:number|null;photoCount:number|null;
 onAssign?:()=>void;onEdit?:()=>void;onRemove?:()=>void;onArchive?:()=>void;onPreview?:(trigger:HTMLButtonElement)=>void;
 selection?:{checked:boolean;disabled?:boolean;onChange:()=>void};
}){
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
    <div className="min-w-0 space-y-3">
      <div className="flex items-start gap-2 pr-9">
       {selection&&<label className="flex size-11 shrink-0 cursor-pointer items-center justify-center"><input type="checkbox" className="size-6 accent-primary" aria-label={"Pažymėti objektą "+a.street} checked={selection.checked} disabled={selection.disabled} onChange={selection.onChange}/></label>}
       <AddressIdentity street={a.street} city={a.city} title={<Link to="/adresai/$addressId" params={{addressId:a.id}} className="block break-words text-base font-semibold text-foreground hover:text-primary hover:underline">{a.street}</Link>}/>
      </div>
      <div className="flex flex-wrap items-center gap-1.5 text-xs">
       <AddressService type={a.type}/>
       {a.isPriority&&<Pill tone="warning"><Star className="size-3"/>Prioritetinis objektas</Pill>}
       {a.archivedAt?<Pill tone="warning">Archyvuotas</Pill>:<Pill tone={a.status==="nebeaptarnaujamas"?"danger":a.status==="naujas"?"success":"neutral"}>
        {OBJECT_STATUS_LABEL[a.status||"aktyvus"]}</Pill>}
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
       {a.type!=="teritorija"&&a.stairwellVisitsPerWeek!=null&&<span>Laiptinės: {a.stairwellVisitsPerWeek} k./sav.</span>}
       {a.type!=="laiptine"&&a.territoryVisitsPerWeek!=null&&<span>Teritorija: {a.territoryVisitsPerWeek} k./sav.</span>}
       <span>{jobCount===null?"Darbai –":jobCount+" darbai"}</span><span>{photoCount===null?"Nuotr. –":photoCount+" nuotr."}</span>
      </div>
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
