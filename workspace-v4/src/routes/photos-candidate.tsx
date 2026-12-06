import {useState} from "react";
import {usePendingPhotos} from "@/lib/photo-pending";
import {CoreDataGate,useCoreData} from "@/lib/core-data";
import {PageHeader,EmptyState} from "@/components/app/ui-bits";
import {JobPhotoGallery,PhotoStorageSummary} from "@/components/app/JobPhotoGallery";
import {PagedPhotoGallery} from "@/components/app/PagedPhotoGallery";
import {ObjectPlanTrash} from "@/components/app/ObjectPlanGallery";
import {InventoryMediaTrash} from "@/components/app/InventoryGallery";
import {RecordTrash} from "@/components/app/RecordTrash";
export function TrashCandidate(){return <CoreDataGate><div className="space-y-4"><PageHeader title="Šiukšliadėžė"/><section className="card-surface space-y-3 p-4"><h2 className="text-lg font-semibold">Darbo nuotraukos</h2><PagedPhotoGallery trash/></section><ObjectPlanTrash/><InventoryMediaTrash/><RecordTrash/></div></CoreDataGate>}
export function PhotosCandidate(){return <CoreDataGate><PhotoJobs storage={false}/></CoreDataGate>}
export function StorageCandidate(){return <CoreDataGate><PhotoJobs storage/></CoreDataGate>}
function PhotoJobs({storage}:{storage:boolean}){
 const {data:{jobs,addresses}}=useCoreData(),[id,setId]=useState(storage?"":"all");
 const available=jobs.filter(j=>!j.deletedAt&&!j.archivedAt&&addresses.some(a=>a.id===j.addressId&&!a.deletedAt&&!a.archivedAt&&!["sustabdytas","nebeaptarnaujamas"].includes(a.status??"")));
 const job=available.find(j=>j.id===id);const pending=usePendingPhotos();
 return <div className="space-y-4"><PageHeader title={storage?"Saugykla":"Nuotraukos"}/>{storage&&<PhotoStorageSummary/>}
 <section className={storage?"card-surface space-y-4 p-4":"space-y-4"}><label className={storage?"block text-sm font-medium":"card-surface block p-3 text-sm font-medium"}>Pasirinkite darbą<select className="mt-2 block w-full rounded-md border bg-background p-2" value={id} disabled={pending>0} onChange={e=>setId(e.target.value)}>{!storage&&<option value="all">Visos nuotraukos</option>}{storage&&<option value="">Pasirinkti…</option>}{[...available].sort((a,b)=>b.date.localeCompare(a.date)).map(j=><option key={j.id} value={j.id}>{j.date} · {addresses.find(a=>a.id===j.addressId)?.street||"Objektas"} · {j.type==="laiptine"?"Laiptinė":j.type==="teritorija"?"Teritorija":"Patikrinimas"}</option>)}</select></label>
 {!storage&&id==="all"?<PagedPhotoGallery/>:job?<JobPhotoGallery key={job.id} jobId={job.id} addressId={job.addressId} allowCapture={!storage} initialTrash={storage}/>:<EmptyState title="Pasirinkite darbą" text="Nuotraukos ir jų šiukšliadėžė rodomos pagal pasirinktą darbą."/>}</section></div>;
}
