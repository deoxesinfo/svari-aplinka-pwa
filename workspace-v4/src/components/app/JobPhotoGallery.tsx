import {useEffect,useRef,useState} from "react";
import {Button} from "@/components/ui/button";
import {Dialog,DialogContent,DialogTitle,DialogDescription} from "@/components/ui/dialog";
import {Confirm} from "@/components/app/ui-bits";
import {LoadingIndicator} from "@/components/app/LoadingIndicator";
import {RefreshCw,Trash2,RotateCcw} from "lucide-react";
import {useWorkspace} from "@/lib/workspace";
import {JobPhotoCaptureCandidate,type UploadInput} from "./JobPhotoCaptureCandidate";
import {parsePhotoList,photoListPath,photoReadPath,uploadForm,confirmUpload,confirmTrash,parseStorageSummary} from "@/lib/media-client-contract.mjs";
import {PHOTO_TAG_LABEL} from "@/lib/types";
import {fmtDateTime} from "@/lib/dates";
import {newestPhotosFirst} from "@/lib/photo-sort";
type Photo={id:string;jobId:string;addressId:string;tag:keyof typeof PHOTO_TAG_LABEL;createdAt:string;trashedAt:string|null;byteSize:number;thumbByteSize:number;width:number;height:number;mimeType:string;thumbMimeType:string};
type Gallery=ReturnType<typeof parsePhotoList>;
async function api(path:string,signal:AbortSignal,body?:FormData|Record<string,unknown>){
 const c=new AbortController(),abort=()=>c.abort();if(signal.aborted)c.abort();else signal.addEventListener("abort",abort,{once:true});
 const timer=setTimeout(abort,body?90000:20000);
 try{
  const r=await fetch(path,{method:body?"POST":"GET",...(body instanceof FormData?{body}:body?{headers:{"content-type":"application/json"},body:JSON.stringify(body)}:{}),signal:c.signal,credentials:"same-origin",cache:"no-store",redirect:"error",referrerPolicy:"no-referrer"});
  if(r.status===401){location.replace("/");throw Error("LOGIN_REQUIRED");}
  const v=await r.json();if(!r.ok||v?.ok!==true)throw Error(typeof v?.code==="string"?v.code:"MEDIA_REQUEST_FAILED");return v;
 }finally{clearTimeout(timer);signal.removeEventListener("abort",abort);}
}
export function JobPhotoGallery({jobId,addressId,allowCapture=true,initialTrash=false}:{jobId:string;addressId:string;allowCapture?:boolean;initialTrash?:boolean}){
 const {session}=useWorkspace();
 if(session.role!=="admin"&&(!["view","edit"].includes(session.permissions.jobs)||!["view","edit"].includes(session.permissions.photos)))return null;
 return <GalleryBody key={session.user.id+":"+session.organization.id+":"+jobId+":"+addressId} jobId={jobId} addressId={addressId} allowCapture={allowCapture} initialTrash={initialTrash}/>;
}
function GalleryBody({jobId,addressId,allowCapture,initialTrash}:{jobId:string;addressId:string;allowCapture:boolean;initialTrash:boolean}){
 const {session}=useWorkspace();
 const [data,setData]=useState<Gallery|null>(null),[error,setError]=useState(""),[notice,setNotice]=useState(""),[reload,setReload]=useState(0),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[trash,setTrash]=useState(initialTrash),[selected,setSelected]=useState<Photo|null>(null),[action,setAction]=useState<{photo:Photo;kind:"trash"|"restore"}|null>(null);
 const lifecycle=useRef<AbortController|null>(null),lock=useRef(false);
 useEffect(()=>{const c=new AbortController();lifecycle.current=c;return()=>c.abort()},[]);
 useEffect(()=>{
  let alive=true;const c=new AbortController();setLoading(true);setError("");setSelected(null);
  void api(photoListPath(jobId,addressId),c.signal).then(v=>parsePhotoList(v,jobId,addressId,session.role)).then(v=>{if(alive&&!c.signal.aborted)setData(v)}).catch(e=>{if(alive&&!c.signal.aborted){setData(null);setError(e.message==="MEDIA_DISABLED"||e.message==="MEDIA_SCHEMA_NOT_READY"?"Nuotraukų saugykla dar neaktyvuota.":"Nuotraukų sąrašo patvirtinti nepavyko. Atnaujinkite.")}}).finally(()=>{if(alive&&!c.signal.aborted)setLoading(false)});
  return()=>{alive=false;c.abort()};
 },[jobId,addressId,session.role,reload]);
 useEffect(()=>{if(!["Nuotrauka perkelta į šiukšliadėžę.","Nuotrauka atkurta."].includes(notice))return;const timer=setTimeout(()=>setNotice(""),3000);return()=>clearTimeout(timer)},[notice]);
 function refresh(){setReload(n=>n+1)}
 async function upload(input:UploadInput){
  const c=lifecycle.current;if(!c||c.signal.aborted||lock.current)throw Error("MEDIA_BUSY");
  lock.current=true;setBusy(true);setNotice("");
  try{
   confirmUpload(await api("/api/workspace/photos/upload",c.signal,uploadForm(input,jobId,addressId)),input,jobId,addressId);
   if(!c.signal.aborted)refresh();
  }finally{lock.current=false;if(!c.signal.aborted)setBusy(false)}
 }
 async function change(){
  const c=lifecycle.current;if(!action||!data?.canManage||!c||c.signal.aborted||lock.current)return;
  lock.current=true;setBusy(true);setNotice("");
  try{
   confirmTrash(await api("/api/workspace/photos/storage",c.signal,{id:action.photo.id,action:action.kind,confirmed:true}),action.photo.id,action.kind);
   if(!c.signal.aborted)setNotice(action.kind==="trash"?"Nuotrauka perkelta į šiukšliadėžę.":"Nuotrauka atkurta.");
  }catch{if(!c.signal.aborted)setNotice("Pakeitimo rezultatas nepatvirtintas. Tikrinamas sąrašas; nekartokite veiksmo iki patikros.")}
  finally{lock.current=false;if(!c.signal.aborted){setBusy(false);setAction(null);setSelected(null);refresh();}}
 }
 const photos:Photo[]=data?.photos??[],visible=newestPhotosFirst(photos.filter(p=>trash?Boolean(p.trashedAt):!p.trashedAt));
 return <div className="space-y-3">
 <div className="flex flex-wrap items-center justify-between gap-2"><span className="text-sm text-muted-foreground">{data?photos.filter(p=>!p.trashedAt).length+" nuotraukų":""}</span><Button variant="outline" size="sm" disabled={busy||loading} onClick={refresh}><RefreshCw/> Atnaujinti</Button></div>
 {loading&&<LoadingIndicator compact/>}
 {error&&<p role="alert" className="text-sm text-muted-foreground">{error}</p>}
 {notice&&<p role="status" className="text-sm">{notice}</p>}
 {data&&<>{allowCapture&&data.capture&&<div hidden={trash}><JobPhotoCaptureCandidate address={data.capture.address} job={data.capture.job} role={session.role} enabled remaining={data.capture.remaining} disabled={busy||loading||trash} onUpload={upload}/></div>}
 {data.canManage&&<div className="flex flex-wrap gap-2 border-t pt-3"><Button size="sm" variant={!trash?"default":"outline"} disabled={busy||loading} onClick={()=>setTrash(false)}>Nuotraukos</Button><Button size="sm" variant={trash?"default":"outline"} disabled={busy||loading} onClick={()=>setTrash(true)}><Trash2/> Šiukšliadėžė ({photos.filter(p=>p.trashedAt).length})</Button></div>}
 {!loading&&visible.length===0&&<p className="text-sm text-muted-foreground">{trash?"Šiukšliadėžė tuščia.":"Nuotraukų dar nėra."}</p>}
 {!loading&&<div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{visible.map(p=><article key={p.id} className="min-w-0 overflow-hidden rounded-lg border bg-card">
 {p.trashedAt?<div className="grid aspect-square place-items-center bg-muted text-muted-foreground"><Trash2 className="size-8"/></div>:<button type="button" className="block aspect-square w-full bg-muted" aria-label="Peržiūrėti nuotrauką" onClick={()=>setSelected(p)}><img className="h-full w-full object-contain" src={photoReadPath(jobId,addressId,p.id,"thumb")} loading="lazy" decoding="async" referrerPolicy="no-referrer" alt={PHOTO_TAG_LABEL[p.tag]} /></button>}
 <div className="space-y-1 p-2"><p className="text-sm font-semibold">{PHOTO_TAG_LABEL[p.tag]}</p><p className="text-xs text-muted-foreground">{fmtDateTime(p.createdAt)}</p>
 {data.canManage&&<Button className="w-full" size="sm" variant="outline" disabled={busy||loading} onClick={()=>setAction({photo:p,kind:p.trashedAt?"restore":"trash"})}>{p.trashedAt?<RotateCcw/>:<Trash2/>}{p.trashedAt?"Atkurti":"Pašalinti"}</Button>}</div></article>)}</div>}
 </>}
 <Dialog open={Boolean(selected)} onOpenChange={v=>{if(!v)setSelected(null)}}><DialogContent className="max-h-[95dvh] w-[96vw] max-w-4xl overflow-auto rounded-lg p-4"><DialogTitle className="pr-10">Nuotrauka{selected?" · "+PHOTO_TAG_LABEL[selected.tag]:""}</DialogTitle><DialogDescription>{selected?fmtDateTime(selected.createdAt):""}</DialogDescription>{selected&&<img className="max-h-[75dvh] w-full object-contain" src={photoReadPath(jobId,addressId,selected.id,"full")} referrerPolicy="no-referrer" alt={PHOTO_TAG_LABEL[selected.tag]} />}</DialogContent></Dialog>
 <Confirm open={Boolean(action)} onOpenChange={v=>{if(!v)setAction(null)}} title={action?.kind==="restore"?"Atkurti nuotrauką?":"Perkelti nuotrauką į šiukšliadėžę?"} text="R2 failas fiziškai nebus ištrintas. Pakeičiama tik D1 nuotraukos būsena." confirmLabel={action?.kind==="restore"?"Atkurti":"Pašalinti"} busy={busy} onConfirm={change}/>
 </div>;
}
export function PhotoStorageSummary(){
 const [summary,setSummary]=useState<ReturnType<typeof parseStorageSummary>|null>(null),[error,setError]=useState(""),[reload,setReload]=useState(0);
 useEffect(()=>{let alive=true;const c=new AbortController();setSummary(null);setError("");void api("/api/workspace/photos/storage",c.signal).then(parseStorageSummary).then(v=>{if(alive)setSummary(v)}).catch(()=>{if(alive)setError("Saugyklos statistikos patvirtinti nepavyko.")});return()=>{alive=false;c.abort()}},[reload]);
 return <section className="card-surface space-y-3 p-4"><div className="flex items-center justify-between"><h2 className="font-semibold">Nuotraukų saugykla</h2><Button size="sm" variant="outline" onClick={()=>setReload(n=>n+1)}><RefreshCw/> Atnaujinti</Button></div>{summary?<div className="grid grid-cols-2 gap-3"><div>Aktyvios: <strong>{summary.active}</strong></div><div>Šiukšliadėžėje: <strong>{summary.trashed}</strong></div><div>Įrašyta: <strong>{((summary.recordedFullBytes+summary.recordedThumbBytes)/1048576).toFixed(2)} MiB</strong></div><div>Fizinis trynimas: <strong>Išjungtas</strong></div></div>:error?<p role="alert" className="text-sm">{error}</p>:<LoadingIndicator compact/>}<p className="text-xs text-muted-foreground">Rodomi D1 užregistruotų nuotraukų dydžiai, ne visos Cloudflare paskyros naudojimas.</p></section>;
}
