import {useMemo} from "react";
import {CoreDataGate,CoreReadGate,useCoreData,useOptionalCoreData,type CoreJob,type CoreAddress} from "@/lib/core-data";
import {useWorkspace} from "@/lib/workspace";
import {applicationEdit,applicationView} from "@/lib/application-access.mjs";
import {PageHeader} from "@/components/app/ui-bits";
import {PhotoStorageSummary} from "@/components/app/JobPhotoGallery";
import {PagedPhotoGallery} from "@/components/app/PagedPhotoGallery";
import {PhotoJobSelection} from "@/components/app/PhotoJobSelection";
import {ObjectPlanTrash} from "@/components/app/ObjectPlanGallery";
import {InventoryMediaTrash} from "@/components/app/InventoryGallery";
import {RecordTrash,LegacyArchivedRecords} from "@/components/app/RecordTrash";
export function TrashCandidate(){return <CoreDataGate><div className="space-y-4"><PageHeader title="Šiukšliadėžė"/><section className="card-surface space-y-3 p-4"><h2 className="text-lg font-semibold">Darbo nuotraukos</h2><PagedPhotoGallery trash/></section><ObjectPlanTrash/><InventoryMediaTrash/><RecordTrash/><LegacyArchivedRecords kind="addresses"/><LegacyArchivedRecords kind="people"/></div></CoreDataGate>}
export function PhotosCandidate(){return <PhotoPage storage={false}/>;}
export function StorageCandidate(){return <PhotoPage storage/>;}
function PhotoPage({storage}:{storage:boolean}){
 const {session}=useWorkspace(),core=useOptionalCoreData();
 const mutable=session.role==="admin"||applicationEdit(session,"photos")&&applicationEdit(session,"jobs");
 if(!storage){const source=core?.data??core?.readParts;const ready=Array.isArray(source?.jobs)&&Array.isArray(source?.addresses);return <div className="space-y-4"><PageHeader title="Nuotraukos"/>{core?.error&&<p role="alert" className="text-sm">{core.error}</p>}<PhotoJobs storage={false} jobs={ready?source!.jobs!:[]} addresses={ready?source!.addresses!:[]} loading={!ready} captureReady={!!core?.data}/></div>;}
 return <div className="space-y-4"><PageHeader title="Saugykla"/><PhotoStorageSummary/>{session.role==="admin"&&(mutable?<CoreDataGate embedded><FullPhotoJobs storage={storage}/></CoreDataGate>:<CoreReadGate embedded required={["jobs","addresses"]}>{data=><PhotoJobs storage={storage} {...data}/>}</CoreReadGate>)}</div>;
}
function FullPhotoJobs({storage}:{storage:boolean}){const {data:{jobs,addresses}}=useCoreData();return <PhotoJobs storage={storage} jobs={jobs} addresses={addresses}/>;}
function PhotoJobs({storage,jobs,addresses,loading=false,captureReady=true}:{storage:boolean;jobs:CoreJob[];addresses:CoreAddress[];loading?:boolean;captureReady?:boolean}){
 const {session}=useWorkspace();
 const available=useMemo(()=>{const byId=new Map(addresses.map(a=>[a.id,a]));return jobs.filter(j=>{const a=byId.get(j.addressId);return !j.deletedAt&&!j.archivedAt&&(j.availableAddress===true||!!a&&!a.deletedAt&&!a.archivedAt&&!["sustabdytas","nebeaptarnaujamas"].includes(a.status??""));}).map(j=>({id:j.id,addressId:j.addressId,date:j.date,type:j.type,street:byId.get(j.addressId)?.street??j.street}));},[jobs,addresses]);
 return <PhotoJobSelection jobs={available} storage={storage} loading={loading} allowCapture={captureReady&&applicationEdit(session,"photos")&&applicationEdit(session,"jobs")}/>;
}
