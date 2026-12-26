import {useRef,useState} from "react";
import {AlertCircle,LoaderCircle,MessageSquare,Save} from "lucide-react";
import {Button} from "@/components/ui/button";
import {textareaCls} from "./ui-bits";
import {useCoreData,type CoreJob} from "@/lib/core-data";
import {useWorkspace} from "@/lib/workspace";
import {applicationJobAction} from "@/lib/application-access.mjs";
import {useRouteToast} from "@/lib/route-toast";
import {fmtDateTime} from "@/lib/dates";
import {holdUpdate} from "@/lib/pwa-update-contract.mjs";
export const jobNoteCount=(job:CoreJob)=>job.comments.length+(job.notes?.trim()?1:0);
export function useJobNotes(job:CoreJob|undefined,busy:boolean){
 const {session}=useWorkspace(),{mutate}=useCoreData(),toast=useRouteToast();
 const canComment=applicationJobAction(session,"comment");
 const [draft,setDraft]=useState(""),[noteState,setNoteState]=useState<"saved"|"dirty"|"saving"|"error">("saved"),noteLock=useRef(false);
 const save=async()=>{
  if(!job||!canComment||busy||noteLock.current||!draft.trim())return;
  noteLock.current=true;setNoteState("saving");const release=holdUpdate();
  try{await mutate("jobs",{action:"comment",id:job.id,expectedUpdatedAt:job.updatedAt,text:draft.trim()});setDraft("");setNoteState("saved");toast.success("Pastaba išsaugota");}
  catch{setNoteState("error");toast.error("Pastabos išsaugojimas nepatvirtintas. Prieš kartodami patikrinkite istoriją.");}
  finally{release();noteLock.current=false;}
 };
 return {canComment,draft,noteState,save,changeDraft:(text:string)=>{setDraft(text);setNoteState("dirty");}};
}
export function JobNotesPanel({job,busy,notes,showTitle=true}:{job:CoreJob;busy:boolean;notes:ReturnType<typeof useJobNotes>;showTitle?:boolean}){
 const {canComment,draft,noteState,save,changeDraft}=notes;
 return <div className="space-y-3">
  {showTitle&&<h3 className="flex items-center gap-2 text-base font-bold"><MessageSquare className="size-5 text-primary"/> Pastabos apie darbą</h3>}
  {job.notes?.trim()&&<div className="rounded-lg bg-muted p-3 text-sm"><p className="font-semibold">Planavimo pastaba</p><p className="text-xs text-muted-foreground">Autorius ir laikas nenurodyti</p><p className="mt-1 whitespace-pre-wrap break-words">{job.notes}</p></div>}
  {job.comments.length===0&&!job.notes?.trim()&&<p className="text-sm text-muted-foreground">Pastabų nėra.</p>}
  <div className="space-y-2">{[...job.comments].reverse().map(c=><div className="rounded-lg bg-muted p-3 text-sm" key={c.id}>
   <div className="mb-2 flex flex-wrap items-baseline justify-between gap-1"><div><p className="font-semibold">{c.authorName||"Autorius nenurodytas"}</p>{c.authorRole&&<p className="text-xs text-muted-foreground">{{admin:"Administratorius",manager:"Vadybininkas",worker:"Darbuotojas"}[c.authorRole]}</p>}</div><p className="text-xs text-muted-foreground">{fmtDateTime(c.at)}</p></div>
   <p className="whitespace-pre-wrap break-words">{c.text}</p>
  </div>)}</div>
  {canComment&&<><label className="text-sm font-medium" htmlFor={"note-"+job.id}>Nauja pastaba</label><textarea id={"note-"+job.id} className={textareaCls} rows={3} value={draft} disabled={noteState==="saving"} onChange={e=>changeDraft(e.target.value)} placeholder="Įrašykite pastabą…"/><Button className="min-h-11 w-full" disabled={busy||!draft.trim()||noteState==="saving"} onClick={save}>{noteState==="saving"?<><LoaderCircle className="animate-spin"/> Išsaugoma…</>:noteState==="error"?<><AlertCircle/> Nepatvirtinta</>:<><Save/> Išsaugoti pastabą</>}</Button></>}
 </div>;
}
