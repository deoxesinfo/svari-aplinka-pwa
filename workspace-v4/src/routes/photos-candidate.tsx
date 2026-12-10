import {CoreDataGate,useCoreData} from "@/lib/core-data";
import {useWorkspace} from "@/lib/workspace";
import {applicationEdit,applicationView} from "@/lib/application-access.mjs";
import {PageHeader} from "@/components/app/ui-bits";
import {PhotoStorageSummary} from "@/components/app/JobPhotoGallery";
import {PagedPhotoGallery} from "@/components/app/PagedPhotoGallery";
import {PhotoJobSelection} from "@/components/app/PhotoJobSelection";
import {ObjectPlanTrash} from "@/components/app/ObjectPlanGallery";
import {InventoryMediaTrash} from "@/components/app/InventoryGallery";
import {RecordTrash} from "@/components/app/RecordTrash";
export function TrashCandidate(){return <CoreDataGate><div className="space-y-4"><PageHeader title="Šiukšliadėžė"/><section className="card-surface space-y-3 p-4"><h2 className="text-lg font-semibold">Darbo nuotraukos</h2><PagedPhotoGallery trash/></section><ObjectPlanTrash/><InventoryMediaTrash/><RecordTrash/></div></CoreDataGate>}
export function PhotosCandidate(){return <CoreDataGate><PhotoJobs storage={false}/></CoreDataGate>}
export function StorageCandidate(){const {session}=useWorkspace();return session.role==="admin"?<CoreDataGate><PhotoJobs storage/></CoreDataGate>:["view","edit"].includes(session.permissions.storage??"none")?<div className="space-y-4"><PageHeader title="Saugykla"/><PhotoStorageSummary/></div>:<p role="alert">Prieiga nesuteikta.</p>}
function PhotoJobs({storage}:{storage:boolean}){
 const {data:{jobs,addresses}}=useCoreData(),{session}=useWorkspace();
 const available=jobs.filter(j=>!j.deletedAt&&!j.archivedAt&&(j.availableAddress===true||addresses.some(a=>a.id===j.addressId&&!a.deletedAt&&!a.archivedAt&&!["sustabdytas","nebeaptarnaujamas"].includes(a.status??"")))).map(j=>({id:j.id,addressId:j.addressId,date:j.date,type:j.type,street:addresses.find(a=>a.id===j.addressId)?.street??j.street}));
 return <div className="space-y-4"><PageHeader title={storage?"Saugykla":"Nuotraukos"}/>{storage&&<PhotoStorageSummary/>}<PhotoJobSelection jobs={available} storage={storage} allowCapture={applicationEdit(session,"photos")&&applicationEdit(session,"jobs")}/></div>;
}
