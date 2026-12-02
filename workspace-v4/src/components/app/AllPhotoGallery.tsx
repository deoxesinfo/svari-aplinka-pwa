import {useEffect,useRef,useState} from "react";
import {Button} from "@/components/ui/button";
import {LoadingIndicator} from "./LoadingIndicator";
import {PhotoViewer,type ViewerPhoto} from "./PhotoViewer";
import {useGalleryFullPhotos} from "@/lib/gallery-full-photos";
import {allPhotoPath,parseAllPhotoPage,photoReadPath} from "@/lib/media-client-contract.mjs";
import {photoInfo} from "@/lib/photo-viewer-contract.mjs";
import {PHOTO_TAG_LABEL} from "@/lib/types";
import {fmtDateTime} from "@/lib/dates";
import {useWorkspace} from "@/lib/workspace";
import {useCoreData} from "@/lib/core-data";
type Cursor={id:string;createdAt:string};
export function AllPhotoGallery(){
 const {session}=useWorkspace();return session.role==="admin"?<AllBody key={session.organization.id+":"+session.user.id}/>:null;
}
function AllBody(){
 const {data:{jobs,addresses}}=useCoreData();
 const [photos,setPhotos]=useState<ViewerPhoto[]>([]),[next,setNext]=useState<Cursor|null>(null),[selected,setSelected]=useState<ViewerPhoto|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(""),[initial,setInitial]=useState(true);
 const current=useRef<AbortController|null>(null),last=useRef(0),thumbs=useRef(new Map<string,HTMLImageElement>());
 async function load(cursor:Cursor|null){
  if(current.current)return;const c=new AbortController();current.current=c;setBusy(true);setError("");last.current=Date.now();
  const timer=setTimeout(()=>c.abort(),20000);
  try{
   const r=await fetch(allPhotoPath(cursor),{signal:c.signal,credentials:"same-origin",cache:"no-store",redirect:"error",referrerPolicy:"no-referrer"});
   if(r.status===401){location.replace("/");return;}
   if(!r.ok)throw Error("MEDIA_REQUEST_FAILED");
   const p=parseAllPhotoPage(await r.json());if(c.signal.aborted)return;
   setPhotos(old=>cursor?[...old,...p.photos.filter(x=>!old.some(y=>y.id===x.id))]:p.photos);setNext(p.next);
  }catch{if(current.current===c){setPhotos([]);setNext(null);setSelected(null);setError("Nuotraukų sąrašo patvirtinti nepavyko.");}}
  finally{clearTimeout(timer);if(current.current===c){current.current=null;setBusy(false);setInitial(false);}}
 }
 useEffect(()=>{void load(null);return()=>{current.current?.abort();current.current=null;}},[]);
 useEffect(()=>{const wake=()=>{if(document.visibilityState==="visible"&&!selected&&!current.current&&Date.now()-last.current>=15000)void load(null);};window.addEventListener("focus",wake);document.addEventListener("visibilitychange",wake);return()=>{window.removeEventListener("focus",wake);document.removeEventListener("visibilitychange",wake)}},[selected]);
 const full=useGalleryFullPhotos(selected?photos:[],selected);
 function thumbnail(id:string){const img=thumbs.current.get(id);if(!img?.complete||!img.naturalWidth)return undefined;try{const c=document.createElement("canvas");c.width=img.naturalWidth;c.height=img.naturalHeight;c.getContext("2d")?.drawImage(img,0,0);const url=c.toDataURL("image/jpeg",.9);c.width=0;c.height=0;return url;}catch{return undefined;}}
 return <div className="space-y-3"><div className="flex items-center justify-between"><strong>Visos nuotraukos</strong><span className="text-sm text-muted-foreground">{photos.length} rodoma{next?"+":""}</span></div>
 <p className="text-xs text-muted-foreground">Naujausios pirmiausia. Fotografavimui ir šiukšliadėžei pasirinkite konkretų darbą.</p>
 {initial&&<LoadingIndicator compact/>}
 {error&&<div role="alert" className="space-y-2 text-sm">{error}<Button variant="outline" onClick={()=>void load(null)}>Bandyti dar kartą</Button></div>}
 {!initial&&!error&&!photos.length&&<p className="text-sm text-muted-foreground">Nuotraukų dar nėra.</p>}
 <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{photos.map(p=>{const job=jobs.find(j=>j.id===p.jobId),address=addresses.find(a=>a.id===p.addressId);return <article key={p.id} className="min-w-0 overflow-hidden rounded-lg border bg-card"><button type="button" className="block aspect-square w-full bg-muted" onClick={()=>setSelected(p)} aria-label="Peržiūrėti nuotrauką"><img ref={el=>{if(el)thumbs.current.set(p.id,el);else thumbs.current.delete(p.id);}} src={photoReadPath(p.jobId,p.addressId,p.id,"thumb")} className="h-full w-full object-contain" loading="lazy" decoding="async" referrerPolicy="no-referrer" alt={PHOTO_TAG_LABEL[p.tag]}/></button><div className="space-y-1 p-2"><p className="text-sm font-semibold">{PHOTO_TAG_LABEL[p.tag]}</p><p className="break-words text-xs font-medium">{address?.street??"Išsaugotas objektas"}</p><p className="text-xs text-muted-foreground">{job?job.date+" · "+(job.type==="laiptine"?"Laiptinė":job.type==="teritorija"?"Teritorija":"Patikrinimas"):"Išsaugotas darbas"}</p><p className="text-xs text-muted-foreground">{fmtDateTime(p.createdAt)}</p><p className="text-xs text-muted-foreground">{photoInfo(p)}</p></div></article>})}</div>
 {next&&<Button variant="outline" className="w-full" disabled={busy} onClick={()=>void load(next)}>{busy?"Kraunama…":"Rodyti daugiau"}</Button>}
 {selected&&<PhotoViewer photos={photos} selected={selected} onSelect={setSelected} onClose={()=>setSelected(null)} thumbnail={thumbnail} fullUrl={full.fullUrl} failed={full.failed}/>}
 </div>;
}
