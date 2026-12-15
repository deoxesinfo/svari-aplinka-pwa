import {useRef,useState} from "react";
import {Button} from "@/components/ui/button";
import {Dialog,DialogContent,DialogDescription,DialogFooter,DialogHeader,DialogTitle} from "@/components/ui/dialog";
import {Field,inputCls} from "./ui-bits";
import {useCoreData,type CoreAddress,type CoreSchedule} from "@/lib/core-data";
import {useRouteToast} from "@/lib/route-toast";
import {useWorkspace} from "@/lib/workspace";
import {applicationScheduleEdit} from "@/lib/application-access.mjs";
export function AddressScheduleTransferDialog({address,rule,service,onClose}:{address:CoreAddress;rule:CoreSchedule;service:"laiptine"|"teritorija";onClose:()=>void}){
 const {session}=useWorkspace(),{data:{people},busy,mutate}=useCoreData(),toast=useRouteToast();
 const [target,setTarget]=useState(""),[saving,setSaving]=useState(false),lock=useRef(false);
 const allowed=applicationScheduleEdit(session);
 const save=async()=>{if(!allowed||!target||busy||lock.current)return;lock.current=true;setSaving(true);try{
 await mutate("schedules",{action:"change",operation:"transfer",scope:"rule",id:rule.id,expectedUpdatedAt:rule.updated_at,confirmed:true,person_id:target,service});
 toast.success("Darbuotojas pakeistas. Būsimi darbai atnaujinti.");onClose();
 }catch(e){toast.error(e instanceof Error&&e.message==="SCHEDULE_HISTORY_PROTECTED"?"Būsimi darbai turi istoriją, nuotraukų arba pavadavimų. Nieko nepakeista.":e instanceof Error&&e.message==="SCHEDULE_OVERLAP"?"Yra persidengiantis grafikas. Nieko nepakeista.":"Pakeitimas nepatvirtintas. Patikrinkite grafiką prieš kartodami.");}finally{lock.current=false;setSaving(false);}};
 return <Dialog open={allowed} onOpenChange={v=>{if(!v&&!lock.current)onClose()}}><DialogContent className="max-w-md"><DialogHeader><DialogTitle>Pakeisti darbuotoją</DialogTitle><DialogDescription>{address.street} · {service==="laiptine"?"Laiptinių valymas":"Teritorijos valymas"}</DialogDescription></DialogHeader>
 <div className="space-y-3"><p className="text-sm">Dabar: <strong>{people.find(p=>p.id===rule.person_id)?.name??"Nežinomas darbuotojas"}</strong></p><Field label="Naujas darbuotojas"><select className={inputCls} value={target} disabled={saving} onChange={e=>setTarget(e.target.value)}><option value="">Pasirinkti darbuotoją</option>{people.filter(p=>p.id!==rule.person_id&&p.role==="darbuotojas"&&p.status==="aktyvus"&&!p.deletedAt).map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></Field><p className="text-xs text-muted-foreground">Nuo rytojaus. Esamos valymo dienos, periodiškumas ir kitas valymo tipas lieka nepakeisti. Atlikti darbai išsaugomi.</p></div>
 <DialogFooter><Button type="button" variant="outline" disabled={saving} onClick={onClose}>Atšaukti</Button><Button type="button" disabled={!target||busy||saving||!allowed} onClick={()=>void save()}>{saving?"Saugoma…":"Pakeisti darbuotoją"}</Button></DialogFooter></DialogContent></Dialog>;
}
