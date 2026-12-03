import {useEffect,useRef,useState} from "react";
import {Button} from "@/components/ui/button";
import {PhotoViewer,type ViewerPhoto} from "./PhotoViewer";
import {useGalleryFullPhotos} from "@/lib/gallery-full-photos";
import {useGalleryViewport} from "@/lib/gallery-viewport";
import {photoInfo} from "@/lib/photo-viewer-contract.mjs";
import {Confirm} from "@/components/app/ui-bits";
import {LoadingIndicator} from "@/components/app/LoadingIndicator";
import {RefreshCw,Trash2,RotateCcw,Camera} from "lucide-react";
import {useWorkspace} from "@/lib/workspace";
import {JobPhotoCaptureCandidate,type UploadInput,type LocalPhotoDraft} from "./JobPhotoCaptureCandidate";
import {holdUpdate,updateHeld} from "@/lib/pwa-update-contract.mjs";
import {parsePhotoList,photoListPath,photoReadPath,uploadForm,confirmUpload,confirmTrash,confirmPurge,parseStorageSummary} from "@/lib/media-client-contract.mjs";
import {PHOTO_TAG_LABEL} from "@/lib/types";
import {fmtDateTime} from "@/lib/dates";
import {newestPhotosFirst} from "@/lib/photo-sort";
type Photo=ViewerPhoto;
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
export function JobPhotoGallery({jobId,addressId,allowCapture=true,initialTrash=false,showTitle=false}:{jobId:string;addressId:string;allowCapture?:boolean;initialTrash?:boolean;showTitle?:boolean}){
 const {session}=useWorkspace();
 if(session.role!=="admin"&&(!["view","edit"].includes(session.permissions.jobs)||!["view","edit"].includes(session.permissions.photos)))return null;
 return <GalleryBody key={session.user.id+":"+session.organization.id+":"+jobId+":"+addressId} jobId={jobId} addressId={addressId} allowCapture={allowCapture} initialTrash={initialTrash} showTitle={showTitle}/>;
}
function GalleryBody({jobId,addressId,allowCapture,initialTrash,showTitle}:{jobId:string;addressId:string;allowCapture:boolean;initialTrash:boolean;showTitle:boolean}){
 const {session}=useWorkspace();
 const [data,setData]=useState<Gallery|null>(null),[error,setError]=useState(""),[notice,setNotice]=useState(""),[reload,setReload]=useState(0),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[trash,setTrash]=useState(initialTrash),[selected,setSelected]=useState<Photo|null>(null),[action,setAction]=useState<{photos:Photo[];kind:"trash"|"restore"|"purge"|"empty"}|null>(null);
 const lifecycle=useRef<AbortController|null>(null),lock=useRef(false),lastRefresh=useRef(0);
 const [drafts,setDrafts]=useState<LocalPhotoDraft[]>([]);const draft=drafts.length>0;
 const [selecting,setSelecting]=useState(false),[marked,setMarked]=useState<string[]>([]),[age,setAge]=useState(0);
 const clearSelection=()=>{setSelecting(false);setMarked([]);setAge(0)};
 const toggleMarked=(id:string)=>setMarked(old=>old.includes(id)?old.filter(x=>x!==id):[...old,id]);

 useEffect(()=>{const c=new AbortController();lifecycle.current=c;return()=>c.abort()},[]);
 useEffect(()=>{
  let alive=true;const c=new AbortController();lastRefresh.current=Date.now();setLoading(true);setError("");setSelected(null);
  void api(photoListPath(jobId,addressId),c.signal).then(v=>parsePhotoList(v,jobId,addressId,session.role)).then(v=>{if(alive&&!c.signal.aborted)setData(v)}).catch(e=>{if(alive&&!c.signal.aborted){setData(null);setError(e.message==="MEDIA_DISABLED"||e.message==="MEDIA_SCHEMA_NOT_READY"?"Nuotraukų saugykla dar neaktyvuota.":"Nuotraukų sąrašo patvirtinti nepavyko. Atnaujinkite.")}}).finally(()=>{if(alive&&!c.signal.aborted)setLoading(false)});
  return()=>{alive=false;c.abort()};
 },[jobId,addressId,session.role,reload]);
 useEffect(()=>{if(!["Nuotrauka perkelta į šiukšliadėžę.","Nuotrauka atkurta.","Nuotrauka ištrinta visam laikui.","Šiukšliadėžė ištuštinta."].includes(notice))return;const timer=setTimeout(()=>setNotice(""),3000);return()=>clearTimeout(timer)},[notice]);
 function refresh(){if(!lock.current)setReload(n=>n+1)}
 useEffect(()=>{const wake=()=>{if(document.visibilityState==="visible"&&!lock.current&&!updateHeld()&&!draft&&!loading&&!selected&&!action&&Date.now()-lastRefresh.current>=15000)refresh();};window.addEventListener("focus",wake);document.addEventListener("visibilitychange",wake);return()=>{window.removeEventListener("focus",wake);document.removeEventListener("visibilitychange",wake)}},[draft,loading,selected,action]);
 async function upload(input:UploadInput){
  const c=lifecycle.current;if(!c||c.signal.aborted||lock.current)throw Error("MEDIA_BUSY");
  lock.current=true;setBusy(true);setNotice("");
  try{
   const confirmed=confirmUpload(await api("/api/workspace/photos/upload",c.signal,uploadForm(input,jobId,addressId)),input,jobId,addressId);
   if(!c.signal.aborted){setData(old=>old?{...old,photos:[{...confirmed,trashedAt:null,purgePending:false},...old.photos.filter(p=>p.id!==confirmed.id)],capture:old.capture?{...old.capture,remaining:Math.max(0,old.capture.remaining-(old.photos.some(p=>p.id===confirmed.id)?0:1))}:null}:old);window.dispatchEvent(new Event("sa-photos-changed"));}
  }finally{lock.current=false;if(!c.signal.aborted)setBusy(false)}
 }
 async function change(){
  const c=lifecycle.current;if(!action||!data?.canManage||!c||c.signal.aborted||lock.current||draft)return;
  const release=holdUpdate();lock.current=true;setBusy(true);setNotice("");
  try{
   if(action.kind==="purge"||action.kind==="empty"){
    for(const p of action.photos){if(c.signal.aborted)throw Error("MEDIA_ABORTED");confirmPurge(await api("/api/workspace/photos/storage",c.signal,{id:p.id,action:"purge",confirmed:true}),p.id);}
    if(!c.signal.aborted)setNotice(action.kind==="empty"?"Šiukšliadėžė ištuštinta.":"Nuotrauka ištrinta visam laikui.");
   }else{
    const p=action.photos[0];confirmTrash(await api("/api/workspace/photos/storage",c.signal,{id:p.id,action:action.kind,confirmed:true}),p.id,action.kind);
    if(!c.signal.aborted)setNotice(action.kind==="trash"?"Nuotrauka perkelta į šiukšliadėžę.":"Nuotrauka atkurta.");
   }
  }catch{if(!c.signal.aborted)setNotice("Pakeitimo rezultatas nepatvirtintas. Tikrinamas sąrašas; nekartokite veiksmo iki patikros.")}
  finally{release();lock.current=false;if(!c.signal.aborted){setBusy(false);setAction(null);setSelected(null);setMarked([]);refresh();window.dispatchEvent(new Event("sa-photos-changed"));}}
 }
 const photos:Photo[]=data?.photos??[],visible=newestPhotosFirst(photos.filter(p=>trash?Boolean(p.trashedAt)&&(!age||Date.parse(p.trashedAt!)<=Date.now()-age*86400000):!p.trashedAt));
 const allTrash=photos.filter(p=>p.trashedAt),selectedTrash=visible.filter(p=>marked.includes(p.id));
 const viewport=useGalleryViewport(visible.map(p=>p.id));
 const full=useGalleryFullPhotos(loading||busy||draft?[]:visible,selected,viewport.visibleIds);
 return <div className="space-y-3">
 <div className="flex flex-wrap items-center justify-between gap-2">{showTitle&&<h3 className="flex items-center gap-2 text-base font-bold"><Camera className="size-5 text-primary"/> Nuotraukos</h3>}<span className="text-xs text-muted-foreground">{data?photos.filter(p=>!p.trashedAt).length+" išsaugota":""}{draft?" · "+drafts.length+" nepatvirtinta":""}</span></div>
 {loading&&!data&&<LoadingIndicator compact/>}
 {error&&<div role="alert" className="space-y-2 text-sm text-muted-foreground">{error}<Button variant="outline" size="sm" onClick={refresh}>Bandyti dar kartą</Button></div>}
 {notice&&<p role="status" className="text-sm">{notice}</p>}
 {data&&<>{allowCapture&&data.capture&&<div hidden={trash}><JobPhotoCaptureCandidate address={data.capture.address} job={data.capture.job} role={session.role} enabled remaining={data.capture.remaining} disabled={loading||trash||!!action} onUpload={upload} onDraft={setDrafts} onDrained={refresh}/></div>}
 {data.canManage&&<div className="flex flex-wrap gap-2 border-t pt-3"><Button size="sm" variant={!trash?"default":"outline"} disabled={busy||loading||!!draft} onClick={()=>{setSelected(null);clearSelection();setTrash(false);}}>Nuotraukos</Button><Button size="sm" variant={trash?"default":"outline"} disabled={busy||loading||!!draft} onClick={()=>{setSelected(null);clearSelection();setTrash(true);}}><Trash2/> Šiukšliadėžė ({photos.filter(p=>p.trashedAt).length})</Button></div>}
 {trash&&data.canManage&&<div className="space-y-2"><div className="flex flex-wrap gap-2"><Button variant="outline" size="sm" disabled={busy||loading||!data.canPurge} onClick={()=>{setSelecting(x=>!x);setMarked([])}}>{selecting?"Atšaukti":"✓ Žymėti"}</Button><select aria-label="Pašalinimo amžius" className="rounded border bg-background p-2 text-sm" disabled={busy} value={age} onChange={e=>{setAge(Number(e.target.value));setMarked([])}}>{[0,7,30,60,90].map(n=><option key={n} value={n}>{n?"Senesnės nei "+n+" d.":"Visos"}</option>)}</select></div>{data.canPurge&&<div className="flex flex-wrap gap-2">{selecting?<><Button variant="outline" size="sm" disabled={busy||!visible.length} onClick={()=>setMarked(old=>visible.every(p=>old.includes(p.id))?[]:visible.map(p=>p.id))}>Žymėti visas pagal filtrą</Button><Button size="sm" variant="destructive" disabled={busy||loading||!selectedTrash.length} onClick={()=>setAction({photos:selectedTrash,kind:"purge"})}><Trash2/> Ištrinti pažymėtas ({selectedTrash.length})</Button></>:<Button size="sm" variant="destructive" disabled={busy||loading||!!draft||!allTrash.length} onClick={()=>setAction({photos:allTrash,kind:"empty"})}><Trash2/> Ištuštinti šiukšliadėžę</Button>}</div>}</div>}
 {trash&&data.canManage&&!data.canPurge&&visible.length>0&&<p className="text-sm text-muted-foreground">Galutinis ištrynimas dar neaktyvuotas.</p>}
 {!loading&&visible.length===0&&!draft&&<p className="text-sm text-muted-foreground">{trash?"Šiukšliadėžė tuščia.":"Nuotraukų dar nėra."}</p>}
 {<div ref={viewport.grid} className="grid grid-cols-2 gap-2 sm:grid-cols-3">{!trash&&drafts.map(draft=><article key={draft.id} className="min-w-0 overflow-hidden rounded-lg border bg-card"><div className="relative aspect-square bg-muted"><img className="h-full w-full object-contain" src={draft.url} alt="Vietinė nuotraukos peržiūra" referrerPolicy="no-referrer"/><span className="absolute inset-x-0 bottom-0 bg-black/70 p-1.5 text-center text-xs text-white" role="status">{draft.phase==="queued"?"Eilėje…":draft.phase==="processing"?"Apdorojama…":draft.phase==="uploading"?"Įkeliama…":"Neišsaugota"}</span></div><div className="space-y-1 p-2"><p className="text-sm font-semibold">{PHOTO_TAG_LABEL[draft.tag]}</p>{draft.phase==="failed"?<><p className="text-xs text-destructive">{draft.error}</p><Button size="sm" variant="outline" className="h-auto w-full whitespace-normal py-2" onClick={draft.retry}>Bandyti dar kartą</Button><Button size="sm" variant="ghost" className="w-full" onClick={()=>{if(window.confirm("Įkėlimas nepatvirtintas. Pašalinti šią laikiną peržiūrą?"))draft.dismiss?.();}}>Atmesti peržiūrą</Button></>:<p className="text-xs text-muted-foreground">Laukiama patvirtinimo</p>}</div></article>)}{visible.map(p=><article key={p.id} data-photo-id={p.id} className="relative min-w-0 overflow-hidden rounded-lg border bg-card">{trash&&selecting&&<input type="checkbox" className="absolute left-2 top-2 z-10 size-5 accent-primary" aria-label="Pažymėti nuotrauką" checked={marked.includes(p.id)} disabled={busy} onChange={()=>toggleMarked(p.id)}/>}
 {p.purgePending?<div className="grid aspect-square place-items-center bg-muted text-muted-foreground"><Trash2 className="size-8"/></div>:<button type="button" className="block aspect-square w-full bg-muted" aria-label="Peržiūrėti nuotrauką" disabled={!!draft} onClick={()=>trash&&selecting?toggleMarked(p.id):setSelected(p)}><img className="h-full w-full object-contain" src={photoReadPath(jobId,addressId,p.id,"thumb",Boolean(p.trashedAt))} loading="lazy" decoding="async" referrerPolicy="no-referrer" alt={PHOTO_TAG_LABEL[p.tag]} /></button>}
 <div className="space-y-1 p-2"><p className="text-sm font-semibold">{PHOTO_TAG_LABEL[p.tag]}</p><p className="text-xs text-muted-foreground">{fmtDateTime(p.createdAt)}</p><p className="text-xs text-muted-foreground">{photoInfo(p)}</p>{!p.trashedAt&&<p className="text-xs text-primary">Išsaugota</p>}
 {p.purgePending&&<p className="text-xs text-muted-foreground">Trynimas nebaigtas. Pakartokite galutinį ištrynimą.</p>}
 {data.canManage&&<>{!p.purgePending&&(!trash||!selecting)&&<Button className="w-full" size="sm" variant="outline" disabled={busy||loading||!!draft} onClick={()=>setAction({photos:[p],kind:p.trashedAt?"restore":"trash"})}>{p.trashedAt?<RotateCcw/>:<Trash2/>}{p.trashedAt?"Atkurti":"Pašalinti"}</Button>}</>}</div></article>)}</div>}
 </>}
 {selected&&!selected.purgePending&&!loading&&<PhotoViewer photos={visible.filter(p=>!p.purgePending)} selected={selected} onSelect={setSelected} onClose={()=>setSelected(null)} fullUrl={full.fullUrl} failed={full.failed} onRetry={full.retry}/>}
 <Confirm open={Boolean(action)} onOpenChange={v=>{if(!v)setAction(null)}} title={action?.kind==="restore"?"Atkurti nuotrauką?":action?.kind==="empty"?"Ištuštinti šiukšliadėžę?":action?.kind==="purge"?"Ištrinti nuotrauką visam laikui?":"Perkelti nuotrauką į šiukšliadėžę?"} text={action?.kind==="purge"||action?.kind==="empty"?"Pasirinktos nuotraukos ("+action.photos.length+") bus ištrintos visam laikui. Šio veiksmo atšaukti negalėsite.":action?.kind==="restore"?"Nuotrauka vėl bus rodoma galerijoje.":"Nuotrauką galėsite atkurti iš šiukšliadėžės."} confirmLabel={action?.kind==="restore"?"Atkurti":action?.kind==="purge"||action?.kind==="empty"?"Ištrinti visam laikui":"Pašalinti"} busy={busy} onConfirm={change}/>
 </div>;
}
const storageSize=(n:number|null|undefined)=>n==null?"Nepasiekiama":n>=1e9?(n/1e9).toFixed(2)+" GB":n>=1e6?(n/1e6).toFixed(2)+" MB":(n/1000).toFixed(1)+" KB";
export function PhotoStorageSummary(){
 const [summary,setSummary]=useState<ReturnType<typeof parseStorageSummary>|null>(null),[error,setError]=useState(""),[reload,setReload]=useState(0);
 useEffect(()=>{let alive=true;const c=new AbortController();setSummary(null);setError("");void api("/api/workspace/photos/storage",c.signal).then(parseStorageSummary).then(v=>{if(alive)setSummary(v)}).catch(()=>{if(alive)setError("Saugyklos statistikos patvirtinti nepavyko.")});return()=>{alive=false;c.abort()}},[reload]);
 return <section className="card-surface space-y-3 p-4"><div className="flex items-center justify-between"><h2 className="font-semibold">Nuotraukų saugykla</h2><Button size="sm" variant="outline" onClick={()=>setReload(n=>n+1)}><RefreshCw/> Atnaujinti</Button></div>{summary?<div className="grid grid-cols-2 gap-3"><div>Aktyvios: <strong>{summary.active}</strong></div><div>Šiukšliadėžėje: <strong>{summary.trashed}</strong></div><div>Įrašyta: <strong>{((summary.recordedFullBytes+summary.recordedThumbBytes)/1048576).toFixed(2)} MiB</strong></div><div>Fizinis trynimas: <strong>{summary.physicalDeletionEnabled?"Įjungtas":"Išjungtas"}</strong></div></div>:error?<p role="alert" className="text-sm">{error}</p>:<LoadingIndicator compact/>}{summary&&<div className="space-y-3 border-t pt-3"><div className="rounded-lg border p-3 space-y-1"><div className="flex flex-wrap justify-between gap-1"><strong>R2 · ŠA įmonės failai</strong><strong>{storageSize(summary.usage?.r2OrganizationBytes)}</strong></div><p className="text-xs text-muted-foreground">Faktinis šios įmonės objektų dydis, kai nuskaitymas pilnas. Visos paskyros naudojimas ir likusi mėnesio kvota nepasiekiami. R2 Standard: 10 GB-mėnesių nemokamai visai paskyrai.</p></div><div className="rounded-lg border p-3 space-y-2"><div className="flex flex-wrap justify-between gap-1"><strong>D1 · Duomenų bazė</strong><strong>{storageSize(summary.usage?.d1Bytes)} / 500 MB</strong></div>{summary.usage?.d1Bytes!=null&&<><progress className="w-full accent-primary" value={Math.min(summary.usage.d1Bytes,500000000)} max={500000000} aria-label="D1 nemokamo plano vienos duomenų bazės užimtumas"/><p className="text-xs text-muted-foreground">Liko pagal Free DB limitą: {storageSize(Math.max(0,500000000-summary.usage.d1Bytes))}</p>{summary.usage.d1Bytes>=350000000&&<p role="status" className="text-sm font-medium">{summary.usage.d1Bytes>=475000000?"Pasiekta 95 %":summary.usage.d1Bytes>=425000000?"Pasiekta 85 %":"Pasiekta 70 %"} Free DB limito.</p>}</>}</div><div className="grid grid-cols-2 gap-3 text-sm"><div>Šiukšliadėžės registruoti baitai: <strong>{storageSize(summary.trashedBytes)}</strong></div><div>Patvirtintai pašalinta nuo V4.4: <strong>{summary.usage?.purgeStats?summary.usage.purgeStats.records+" nuotr. · "+storageSize(summary.usage.purgeStats.recordedBytes):"Nepasiekiama"}</strong><p className="text-xs text-muted-foreground">Registruoti baitai; ankstesni trynimai nefiksuoti.</p></div></div>{summary.usage&&<p className="text-xs text-muted-foreground">Atnaujinta: {fmtDateTime(summary.usage.measuredAt)}</p>}</div>}<p className="text-xs text-muted-foreground">Įrašyta vieta – nuotraukų ir miniatiūrų registruoti baitai. Fizinis R2 nuskaitymas nėra mėnesio sąskaitos matas.</p></section>;
}
