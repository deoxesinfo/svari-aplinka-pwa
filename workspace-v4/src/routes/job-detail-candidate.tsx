import {useParams,useNavigate} from "@tanstack/react-router";
import {CoreDataGate} from "@/lib/core-data";
import {JobDetailDialog} from "@/components/app/JobDetailDialog";
export function JobDetailCandidate(){
 const {jobId}=useParams({strict:false}) as {jobId:string};
 const navigate=useNavigate();
 return <CoreDataGate><JobDetailDialog jobId={jobId} open onOpenChange={open=>{if(!open)void navigate({to:"/darbai"});}}/></CoreDataGate>;
}
