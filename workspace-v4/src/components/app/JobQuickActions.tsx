import {useState,type ReactNode} from "react";
import {Camera,MessageSquare} from "lucide-react";
import {Button} from "@/components/ui/button";
import {Dialog,DialogContent,DialogHeader,DialogTitle,DialogDescription} from "@/components/ui/dialog";
import {useCoreData,type CoreJob} from "@/lib/core-data";
import {useWorkspace} from "@/lib/workspace";
import {applicationView,applicationEdit} from "@/lib/application-access.mjs";
import {usePendingPhotos} from "@/lib/photo-pending";
import {pendingPhotos,updateHeld} from "@/lib/pwa-update-contract.mjs";
import {JobPhotoGallery} from "./JobPhotoGallery";
import {jobNoteCount,useJobNotes,JobNotesPanel} from "./JobNotes";
import {useAppConfirm} from "./AppConfirmProvider";
export function JobQuickActions({job,renderCompletion}:{job:CoreJob;renderCompletion?:(close:()=>void)=>ReactNode}){
 const {session}=useWorkspace(),[open,setOpen]=useState<"photos"|"notes"|null>(null);
 const allowCapture=applicationEdit(session,"photos")&&applicationEdit(session,"jobs")&&!job.archivedAt&&!job.deletedAt;
 const count=jobNoteCount(job);
 return <>
  {applicationView(session,"photos")&&allowCapture&&<Button type="button" className="sa-job-quick-camera min-h-10 shrink-0 gap-1.5 px-2.5 text-xs sm:text-sm" onClick={()=>setOpen("photos")}><Camera className="size-4 shrink-0"/> Fotografuoti</Button>}
  {applicationView(session,"jobs")&&<Button type="button" variant={count?"default":"outline"} className="min-h-10 min-w-10 shrink-0 gap-1 px-2.5" title={count?"Pastabos ("+count+")":"Pastabos"} aria-label={count?"Pastabos ("+count+")":"Pridėti pastabą"} onClick={()=>setOpen("notes")}><MessageSquare className="size-4 shrink-0"/>{count>0&&<span className="tabular-nums text-xs">{count}</span>}</Button>}
  {open==="photos"&&<QuickPhotoDialog job={job} close={()=>setOpen(null)} allowCapture={allowCapture} renderCompletion={renderCompletion}/>}
  {open==="notes"&&<QuickNotesDialog job={job} close={()=>setOpen(null)}/>}
 </>;
}
function QuickPhotoDialog({job,close,allowCapture,renderCompletion}:{job:CoreJob;close:()=>void;allowCapture:boolean;renderCompletion?:(close:()=>void)=>ReactNode}){
 const {data:{addresses}}=useCoreData(),address=addresses.find(a=>a.id===job.addressId),pending=usePendingPhotos();
 const requestClose=()=>{if(!pendingPhotos()&&!updateHeld())close();};
 return <Dialog open onOpenChange={v=>{if(!v)requestClose();}}><DialogContent className="max-w-lg overflow-x-hidden" onTouchStart={e=>e.stopPropagation()} onTouchEnd={e=>e.stopPropagation()}>
  <DialogHeader><DialogTitle>Fotografuoti</DialogTitle><DialogDescription>{[address?.street??job.street??"Darbas",address?.city??job.city].filter(Boolean).join(", ")}</DialogDescription></DialogHeader>
  <JobPhotoGallery jobId={job.id} addressId={job.addressId} allowCapture={allowCapture} quickCapture/>
  {renderCompletion&&<fieldset className="min-w-0 border-t pt-3" disabled={pending>0}>{renderCompletion(close)}</fieldset>}
  <Button type="button" variant="outline" className="min-h-11 w-full" disabled={pending>0} onClick={requestClose}>Uždaryti</Button>
  {pending>0&&<p className="text-sm text-muted-foreground" role="status">Palaukite, kol nuotraukos bus išsaugotos.</p>}
 </DialogContent></Dialog>;
}
function QuickNotesDialog({job,close}:{job:CoreJob;close:()=>void}){
 const {data:{addresses},busy,jobPending}=useCoreData(),ask=useAppConfirm(),address=addresses.find(a=>a.id===job.addressId);
 const blocked=busy||jobPending(job.id),notes=useJobNotes(job,blocked);
 const requestClose=async()=>{if(notes.noteState==="saving")return;if(notes.draft.trim()&&!await ask({title:"Uždaryti neišsaugojus pastabos?",text:"Įrašyta, bet neišsaugota pastaba bus atmesta.",confirmLabel:"Uždaryti"}))return;close();};
 return <Dialog open onOpenChange={v=>{if(!v)void requestClose();}}><DialogContent className="max-w-lg overflow-x-hidden" onTouchStart={e=>e.stopPropagation()} onTouchEnd={e=>e.stopPropagation()}><DialogHeader><DialogTitle>Pastabos</DialogTitle><DialogDescription>{address?.street??job.street??"Darbas"}</DialogDescription></DialogHeader>
  <JobNotesPanel job={job} busy={blocked} notes={notes} showTitle={false}/>
  <Button type="button" variant="outline" className="min-h-11 w-full" disabled={notes.noteState==="saving"} onClick={()=>void requestClose()}>Uždaryti</Button>
 </DialogContent></Dialog>;
}
