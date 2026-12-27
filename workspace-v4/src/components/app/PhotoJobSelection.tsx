import {SmartSelect} from "@/components/ui/smart-select";
import {useMemo,useState} from "react";
import {useSessionViewState} from "@/lib/session-navigation.tsx";
import {usePendingPhotos} from "@/lib/photo-pending";
import {EmptyState} from "./ui-bits";
import {JobPhotoGallery} from "./JobPhotoGallery";
import {PagedPhotoGallery} from "./PagedPhotoGallery";
import {JOB_TYPE_LABEL,type JobType} from "@/lib/types";
type PhotoJob={id:string;addressId:string;date:string;type:string;street?:string};
export function PhotoJobSelection({jobs,storage=false,allowCapture=true,loading=false}:{jobs:PhotoJob[];storage?:boolean;allowCapture?:boolean;loading?:boolean}){
 const [id,setId]=useSessionViewState("photos.selection",storage?"":"all"),pending=usePendingPhotos();
 const job=jobs.find(j=>j.id===id),ordered=useMemo(()=>[...jobs].sort((a,b)=>b.date.localeCompare(a.date)),[jobs]);
 return <section className={storage?"card-surface space-y-4 p-4":"space-y-4"}>
 <label className={storage?"block text-sm font-medium":"card-surface block min-w-0 p-3 text-sm font-medium"}>Pasirinkite darbą<SmartSelect aria-label="Pasirinkite darbą" className="mt-2 block w-full min-w-0 max-w-full rounded-md border bg-background p-2" value={id} disabled={pending>0||loading} onChange={e=>setId(e.target.value)}>
 {!storage&&<option value="all">Visos nuotraukos</option>}{storage&&<option value="">Pasirinkti…</option>}{id!=="all"&&id!==""&&!job&&<option value={id} disabled>Darbas nepasiekiamas</option>}
 {ordered.map(j=><option key={j.id} value={j.id}>{j.date} · {j.street||"Objektas"} · {JOB_TYPE_LABEL[j.type as JobType]||"Darbas"}</option>)}</SmartSelect></label>
 {!storage&&id==="all"?<PagedPhotoGallery/>:job?<JobPhotoGallery key={job.id} jobId={job.id} addressId={job.addressId} allowCapture={!storage&&allowCapture} initialTrash={storage}/>:<EmptyState title="Pasirinkite darbą" text={storage?"Nuotraukos ir jų šiukšliadėžė rodomos pagal pasirinktą darbą.":"Nuotraukos rodomos pagal pasirinktą darbą."}/>}
 </section>;
}
