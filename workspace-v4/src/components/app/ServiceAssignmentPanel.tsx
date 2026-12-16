import {ArrowLeftRight,CalendarDays,Pencil,Plus,Trash2,UserRound} from "lucide-react";
import {Button} from "@/components/ui/button";
import type {CoreSchedule} from "@/lib/core-data";
import {serviceScheduleLabels,serviceScheduleDetails} from "@/lib/service-assignment.mjs";
export type Service="laiptine"|"teritorija";
export type ServiceInfo={rules:{rule:CoreSchedule;name:string}[];workers:{id:string;name:string}[];next:{date:string;time:string}|null};
export type ServiceActions={onServiceAssign?:(s:Service)=>void;onServiceEdit?:(s:Service,r:CoreSchedule[])=>void;onServiceTransfer?:(s:Service,r:CoreSchedule[])=>void;onServiceRemove?:(s:Service,r:CoreSchedule[])=>void};
export function ServiceAssignmentPanel({data,service,ready,restricted,editable,onServiceAssign,onServiceEdit,onServiceTransfer,onServiceRemove}:{data?:ServiceInfo;service:Service;ready:boolean;restricted:boolean;editable:boolean}&ServiceActions){
  const rules=data?.rules??[];
  const serviceLabel=service==="laiptine"?"laiptinių":"teritorijos";
  const grouped=new Map<string,{name:string;rules:CoreSchedule[]}>();
  for(const {rule,name} of rules){const g=grouped.get(rule.person_id)??{name,rules:[]};if(!g.rules.some(r=>r.id===rule.id))g.rules.push(rule);grouped.set(rule.person_id,g);}
  return <div className="space-y-2 border-y py-2"><p className="text-xs text-muted-foreground">Priskirti darbuotojai</p>
   {!ready?<p className="text-xs text-muted-foreground">{restricted?"Priskyrimų peržiūra neprieinama":"Tikrinami priskyrimai…"}</p>:<>
   {[...grouped].map(([personId,g])=><div key={personId} className="min-w-0 space-y-2" data-testid="service-assignment">
    <div className="flex items-start gap-1.5"><UserRound className="size-4 shrink-0 text-primary"/><div className="min-w-0 flex-1"><p className="break-words font-semibold">{g.name}</p>{serviceScheduleLabels(g.rules,service).map(label=><p key={label} className="break-words text-[11px] text-muted-foreground">{label}</p>)}</div></div>
    <ScheduleDetails rules={g.rules} service={service}/>
    {editable&&onServiceEdit&&onServiceTransfer&&onServiceRemove&&<div className="flex justify-end gap-1.5" data-testid="service-assignment-actions">
     <Button type="button" size="icon" variant="outline" className="size-10 shrink-0 text-primary" title="Pakeisti darbuotoją" aria-label={"Pakeisti "+serviceLabel+" darbuotoją "+g.name} onClick={()=>onServiceTransfer(service,g.rules)}><ArrowLeftRight className="size-4"/></Button>
     <Button type="button" size="icon" variant="outline" className="size-10 shrink-0 text-primary" title="Redaguoti grafiką" aria-label={"Redaguoti "+serviceLabel+" grafiką "+g.name} onClick={()=>onServiceEdit(service,g.rules)}><Pencil className="size-4"/></Button>
     <Button type="button" size="icon" variant="outline" className="size-10 shrink-0 text-destructive" title="Pašalinti priskyrimą" aria-label={"Pašalinti "+serviceLabel+" darbuotojo "+g.name+" priskyrimą"} onClick={()=>onServiceRemove(service,g.rules)}><Trash2 className="size-4"/></Button>
    </div>}
   </div>)}
   {!grouped.size&&<div className="flex items-center gap-2"><UserRound className="size-4 shrink-0 text-amber-700"/><span className="flex-1 font-medium text-amber-700 dark:text-amber-300">{data?.workers?.length?"Grafikas nepriskirtas":"Nepriskirta"}</span>{editable&&onServiceAssign&&<Button type="button" size="icon" className="size-10 shrink-0" aria-label={"Priskirti "+serviceLabel+" darbuotoją"} title="Priskirti darbuotoją" onClick={()=>onServiceAssign(service)}><Plus className="size-4"/></Button>}</div>}
   {data?.workers?.filter(p=>!grouped.has(p.id)).length?<p className="text-[11px] text-muted-foreground">Pavieniai arba išsaugoti darbai: {data.workers.filter(p=>!grouped.has(p.id)).map(p=>p.name).join(", ")}</p>:null}
   </>}
   {ready&&<div className="flex flex-wrap items-center gap-1.5 text-muted-foreground"><CalendarDays className="size-3.5 shrink-0"/><span>Artimiausias darbas:</span><strong className="text-primary">{data?.next?data.next.date+(data.next.time?" · "+data.next.time:""):"—"}</strong></div>}
  </div>;
}

function ScheduleDetails({rules,service}:{rules:CoreSchedule[];service:Service}){
 const details=serviceScheduleDetails(rules,service);
 return details.length>0?<div className="min-w-0 space-y-1.5" data-testid="schedule-details">{details.map(d=><div key={JSON.stringify(d)} className="min-w-0 space-y-1 rounded-md bg-muted/35 px-2 py-1.5 text-xs">
  {details.length>1&&<p className="font-medium text-muted-foreground break-words">{d.label}</p>}
  {d.notes&&<p className="whitespace-pre-wrap [overflow-wrap:anywhere]"><span className="text-muted-foreground">Papildoma informacija: </span><span className="font-medium text-foreground">{d.notes}</span></p>}
  {(d.startDate||d.travel)&&<p className="flex flex-wrap gap-x-2 gap-y-0.5 text-[11px] text-muted-foreground">{d.startDate&&<span>Grafiko pradžia: {d.startDate}</span>}{d.travel&&<span>Transportas: {d.travel}</span>}</p>}
  {d.companyPass&&<p className="text-[11px] text-muted-foreground">Įmonės bilietas{d.passUntil?" · iki "+d.passUntil:""}</p>}
 </div>)}</div>:null;
}
