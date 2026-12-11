import {useStaffSharing,verifyStaffShare} from "./StaffSharePermission";
import {NativeShare,loadShareSources} from "./NativeShare";
import {useAppConfirm} from "@/components/app/AppConfirmProvider";
import {useEffect,useRef,useState} from "react";
import {Button} from "@/components/ui/button";
import {PhotoViewer,type ViewerPhoto} from "./PhotoViewer";
import {useGalleryFullPhotos} from "@/lib/gallery-full-photos";
import {useGalleryViewport} from "@/lib/gallery-viewport";
import {photoInfo} from "@/lib/photo-viewer-contract.mjs";
import {Confirm} from "@/components/app/ui-bits";
import {LoadingIndicator} from "@/components/app/LoadingIndicator";
import {Trash2,RotateCcw,Camera} from "lucide-react";
import {useWorkspace} from "@/lib/workspace";
import {loginRedirectForNotification} from "@/lib/notification-navigation.mjs";
import {JobPhotoCaptureCandidate,type UploadInput,type LocalPhotoDraft} from "./JobPhotoCaptureCandidate";
import {holdUpdate,updateHeld} from "@/lib/pwa-update-contract.mjs";
import {parsePhotoList,photoListPath,photoReadPath,uploadForm,confirmUpload,confirmTrash,confirmPurge,parseStorageSummary} from "@/lib/media-client-contract.mjs";
import {PHOTO_TAG_LABEL} from "@/lib/types";
import {fmtDateTime} from "@/lib/dates";
import {RESOURCE_REFERENCES,resourceStorageStatus,referenceUsage,mayReadDbFallback,parseDbMeasurement} from "@/lib/resource-monitor.mjs";
import {newestPhotosFirst} from "@/lib/photo-sort";
type Photo=ViewerPhoto;
type Gallery=ReturnType<typeof parsePhotoList>;
async function api(path:string,signal:AbortSignal,body?:FormData|Record<string,unknown>){
 const c=new AbortController(),abort=()=>c.abort();if(signal.aborted)c.abort();else signal.addEventListener("abort",abort,{once:true});
 const timer=setTimeout(abort,body?90000:20000);
 try{
  const r=await fetch(path,{method:body?"POST":"GET",...(body instanceof FormData?{body}:body?{headers:{"content-type":"application/json"},body:JSON.stringify(body)}:{}),signal:c.signal,credentials:"same-origin",cache:"no-store",redirect:"error",referrerPolicy:"no-referrer"});
  if(r.status===401){location.replace(loginRedirectForNotification(location.hash));throw Error("LOGIN_REQUIRED");}
  const v=await r.json();if(!r.ok||v?.ok!==true)throw Error(typeof v?.code==="string"?v.code:"MEDIA_REQUEST_FAILED");return v;
 }finally{clearTimeout(timer);signal.removeEventListener("abort",abort);}
}
export function JobPhotoGallery({jobId,addressId,allowCapture=true,initialTrash=false,showTitle=false}:{jobId:string;addressId:string;allowCapture?:boolean;initialTrash?:boolean;showTitle?:boolean}){
 const {session}=useWorkspace();
 if(session.role!=="admin"&&!["view","edit"].includes(session.permissions.photos))return null;
 return <GalleryBody key={session.user.id+":"+session.organization.id+":"+jobId+":"+addressId} jobId={jobId} addressId={addressId} allowCapture={allowCapture} initialTrash={initialTrash} showTitle={showTitle}/>;
}
function GalleryBody({jobId,addressId,allowCapture,initialTrash,showTitle}:{jobId:string;addressId:string;allowCapture:boolean;initialTrash:boolean;showTitle:boolean}){
 const {session}=useWorkspace();
 const ask=useAppConfirm();
 const shareAllowed=useStaffSharing(session.role==="admin");
 const [data,setData]=useState<Gallery|null>(null),[error,setError]=useState(""),[notice,setNotice]=useState(""),[reload,setReload]=useState(0),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[trash,setTrash]=useState(initialTrash),[areaFilter,setAreaFilter]=useState<""|"laiptine"|"teritorija">(""),[selected,setSelected]=useState<Photo|null>(null),[action,setAction]=useState<{photos:Photo[];kind:"trash"|"restore"|"purge"|"empty"}|null>(null);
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
    for(const p of action.photos){if(c.signal.aborted)throw Error("MEDIA_ABORTED");confirmTrash(await api("/api/workspace/photos/storage",c.signal,{id:p.id,action:action.kind,confirmed:true}),p.id,action.kind);}
    if(!c.signal.aborted)setNotice(action.kind==="trash"?"Nuotrauka perkelta į šiukšliadėžę.":"Nuotrauka atkurta.");
   }
  }catch{if(!c.signal.aborted)setNotice("Pakeitimo rezultatas nepatvirtintas. Tikrinamas sąrašas; nekartokite veiksmo iki patikros.")}
  finally{release();lock.current=false;if(!c.signal.aborted){setBusy(false);setAction(null);setSelected(null);setMarked([]);refresh();window.dispatchEvent(new Event("sa-photos-changed"));}}
 }
 const photos:Photo[]=data?.photos??[],visible=newestPhotosFirst(photos.filter(p=>(!areaFilter||p.area===areaFilter)&&(trash?Boolean(p.trashedAt)&&(!age||Date.parse(p.trashedAt!)<=Date.now()-age*86400000):!p.trashedAt)));
 const allTrash=photos.filter(p=>p.trashedAt),selectedTrash=visible.filter(p=>marked.includes(p.id)),shareable=visible.filter(p=>marked.includes(p.id)&&!p.trashedAt&&!p.purgePending);
 const viewport=useGalleryViewport(visible.map(p=>p.id));
 const full=useGalleryFullPhotos(loading||busy||draft?[]:visible,selected,viewport.visibleIds);
 return <div className="space-y-3">
 <div className="flex flex-wrap items-center justify-between gap-2">{showTitle&&<h3 className="flex items-center gap-2 text-base font-bold"><Camera className="size-5 text-primary"/> Nuotraukos</h3>}<span className="text-xs text-muted-foreground">{data?photos.filter(p=>!p.trashedAt).length+" išsaugota":""}{draft?" · "+drafts.length+" nepatvirtinta":""}</span></div>
 {loading&&!data&&<LoadingIndicator compact/>}
 {error&&<div role="alert" className="space-y-2 text-sm text-muted-foreground">{error}<Button variant="outline" size="sm" onClick={refresh}>Bandyti dar kartą</Button></div>}
 {notice&&<p role="status" className="text-sm">{notice}</p>}
 {data&&<>{allowCapture&&data.capture&&<div hidden={trash}><JobPhotoCaptureCandidate address={data.capture.address} job={data.capture.job} role={session.role} enabled remaining={data.capture.remaining} disabled={loading||trash||!!action} onUpload={upload} onDraft={setDrafts} onDrained={refresh}/></div>}
 {(data.capture?.job.type==="abu"||photos.some(p=>p.area))&&<div className="flex flex-wrap gap-2">{([["","Visos zonos"],["laiptine","Laiptinė"],["teritorija","Teritorija"]] as const).map(([v,label])=><Button key={v} size="sm" variant={areaFilter===v?"default":"outline"} onClick={()=>{setAreaFilter(v);clearSelection();setSelected(null);}}>{label}</Button>)}</div>}{data.canManage&&<div className="flex flex-wrap gap-2 border-t pt-3"><Button size="sm" variant={!trash?"default":"outline"} disabled={busy||loading||!!draft} onClick={()=>{setSelected(null);clearSelection();setTrash(false);}}>Nuotraukos</Button><Button size="sm" variant={trash?"default":"outline"} disabled={busy||loading||!!draft} onClick={()=>{setSelected(null);clearSelection();setTrash(true);}}><Trash2/> Šiukšliadėžė ({photos.filter(p=>p.trashedAt).length})</Button></div>}
 {trash&&data.canManage&&<div className="space-y-2"><div className="flex flex-wrap gap-2"><Button variant="outline" size="sm" disabled={busy||loading||!visible.length} onClick={()=>{setSelecting(x=>!x);setMarked([])}}>{selecting?"Atšaukti":"✓ Žymėti"}</Button><select aria-label="Pašalinimo amžius" className="rounded border bg-background p-2 text-sm" disabled={busy} value={age} onChange={e=>{setAge(Number(e.target.value));setMarked([])}}>{[0,7,30,60,90].map(n=><option key={n} value={n}>{n?"Senesnės nei "+n+" d.":"Visos"}</option>)}</select></div>{data.canPurge&&<div className="flex flex-wrap gap-2">{selecting?<><Button variant="outline" size="sm" disabled={busy||!visible.length} onClick={()=>setMarked(old=>visible.every(p=>old.includes(p.id))?[]:visible.map(p=>p.id))}>Žymėti visas pagal filtrą</Button><Button size="sm" variant="destructive" disabled={busy||loading||!selectedTrash.length} onClick={()=>setAction({photos:selectedTrash,kind:"purge"})}><Trash2/> Ištrinti pažymėtas ({selectedTrash.length})</Button></>:<Button size="sm" variant="destructive" disabled={busy||loading||!!draft||!allTrash.length} onClick={()=>setAction({photos:allTrash,kind:"empty"})}><Trash2/> Ištuštinti šiukšliadėžę</Button>}</div>}</div>}
 {trash&&data.canManage&&!data.canPurge&&visible.length>0&&<p className="text-sm text-muted-foreground">Galutinis ištrynimas dar neaktyvuotas.</p>}
 {!trash&&shareAllowed&&shareable.length>0&&<div className="flex flex-wrap items-center gap-2"><NativeShare count={shareable.length} selectionKey={shareable.map(p=>p.id).join(",")+":"+reload} disabled={busy||loading||draft} prepare={async signal=>{if(session.role!=="admin")await verifyStaffShare(signal);return loadShareSources(shareable.map(p=>({url:photoReadPath(jobId,addressId,p.id,"full",false),name:"SA-"+p.id,bytes:p.byteSize})),signal)}}/>{session.role==="admin"&&data?.canManage&&<Button size="sm" variant="outline" className="text-destructive" disabled={busy||loading||draft} onClick={()=>setAction({photos:shareable,kind:"trash"})}><Trash2/> Ištrinti ({shareable.length})</Button>}<Button size="sm" variant="ghost" onClick={()=>setMarked([])}>Atšaukti</Button></div>}
 {!loading&&visible.length===0&&!draft&&<p className="text-sm text-muted-foreground">{trash?"Šiukšliadėžė tuščia.":"Nuotraukų dar nėra."}</p>}
 {<div ref={viewport.grid} className="grid grid-cols-2 gap-2 sm:grid-cols-3">{!trash&&drafts.map(draft=><article key={draft.id} className="min-w-0 overflow-hidden rounded-lg border bg-card"><div className="relative aspect-square bg-muted"><img className="h-full w-full object-contain" src={draft.url} alt="Vietinė nuotraukos peržiūra" referrerPolicy="no-referrer"/><span className="absolute inset-x-0 bottom-0 bg-black/70 p-1.5 text-center text-xs text-white" role="status">{draft.phase==="queued"?"Eilėje…":draft.phase==="processing"?"Apdorojama…":draft.phase==="uploading"?"Įkeliama…":"Neišsaugota"}</span></div><div className="space-y-1 p-2"><p className="text-sm font-semibold">{draft.area==="laiptine"?"Laiptinė · ":draft.area==="teritorija"?"Teritorija · ":""}{PHOTO_TAG_LABEL[draft.tag]}</p>{draft.phase==="failed"?<><p className="text-xs text-destructive">{draft.error}</p><Button size="sm" variant="outline" className="h-auto w-full whitespace-normal py-2" onClick={draft.retry}>Bandyti dar kartą</Button><Button size="sm" variant="ghost" className="w-full" onClick={async()=>{if(await ask({title:"Pašalinti laikiną peržiūrą?",text:"Įkėlimas nepatvirtintas.",confirmLabel:"Atmesti peržiūrą",confirmVariant:"destructive"}))draft.dismiss?.();}}>Atmesti peržiūrą</Button></>:<p className="text-xs text-muted-foreground">Laukiama patvirtinimo</p>}</div></article>)}{visible.map(p=><article key={p.id} data-photo-id={p.id} className="sa-gallery-card relative min-w-0 overflow-hidden border bg-card">{(trash&&data.canManage||!trash&&shareAllowed)&&<label className="sa-gallery-photo-check" title="Pasirinkti nuotrauką"><input type="checkbox" aria-label="Pažymėti nuotrauką" checked={marked.includes(p.id)} disabled={busy||loading} onChange={()=>{setSelecting(true);toggleMarked(p.id)}}/></label>}
 {p.purgePending?<div className="sa-gallery-thumb grid place-items-center bg-muted text-muted-foreground"><Trash2 className="size-8"/></div>:<button type="button" className="sa-gallery-thumb" aria-label="Peržiūrėti nuotrauką" disabled={!!draft} onClick={()=>trash&&selecting?toggleMarked(p.id):setSelected(p)}><img className="h-full w-full object-cover" src={photoReadPath(jobId,addressId,p.id,"thumb",Boolean(p.trashedAt))} loading="lazy" decoding="async" referrerPolicy="no-referrer" alt={PHOTO_TAG_LABEL[p.tag]} /></button>}
 <div className="sa-gallery-meta space-y-1"><p className="sa-gallery-title">{p.area==="laiptine"?"Laiptinė · ":p.area==="teritorija"?"Teritorija · ":""}{PHOTO_TAG_LABEL[p.tag]}</p><p className="text-xs text-muted-foreground">{fmtDateTime(p.createdAt)}</p><p className="sa-gallery-spec text-muted-foreground">{photoInfo(p)}</p>{!p.trashedAt&&<p className="text-xs text-primary">Išsaugota</p>}
 {p.purgePending&&<p className="text-xs text-muted-foreground">Trynimas nebaigtas. Pakartokite galutinį ištrynimą.</p>}
 {data.canManage&&<>{!p.purgePending&&(!trash||!selecting||marked.includes(p.id))&&<Button className="w-full" size="sm" variant="outline" disabled={busy||loading||!!draft} onClick={()=>setAction({photos:[p],kind:p.trashedAt?"restore":"trash"})}>{p.trashedAt?<RotateCcw/>:<Trash2/>}{p.trashedAt?"Atkurti":"Pašalinti"}</Button>}</>}</div></article>)}</div>}
 </>}
 {selected&&!selected.purgePending&&!loading&&<PhotoViewer photos={visible.filter(p=>!p.purgePending)} selected={selected} onSelect={setSelected} onClose={()=>setSelected(null)} fullUrl={full.fullUrl} failed={full.failed} onRetry={full.retry}/>}
 <Confirm open={Boolean(action)} onOpenChange={v=>{if(!v)setAction(null)}} title={action?.kind==="restore"?"Atkurti nuotrauką?":action?.kind==="empty"?"Ištuštinti šiukšliadėžę?":action?.kind==="purge"?"Ištrinti nuotrauką visam laikui?":"Perkelti nuotrauką į šiukšliadėžę?"} text={action?.kind==="purge"||action?.kind==="empty"?"Pasirinktos nuotraukos ("+action.photos.length+") bus ištrintos visam laikui. Šio veiksmo atšaukti negalėsite.":action?.kind==="restore"?"Nuotrauka vėl bus rodoma galerijoje.":"Nuotrauką galėsite atkurti iš šiukšliadėžės."} confirmLabel={action?.kind==="restore"?"Atkurti":action?.kind==="purge"||action?.kind==="empty"?"Ištrinti visam laikui":"Pašalinti"} busy={busy} onConfirm={change}/>
 </div>;
}
const storageSize=(n:number|null|undefined)=>n==null?"Nepasiekiama":n>=1e9?(n/1e9).toFixed(2)+" GB":n>=1e6?(n/1e6).toFixed(2)+" MB":(n/1000).toFixed(1)+" KB";
function StorageMeter({title,bytes,limit,reference=false}:{title:string;bytes?:number|null;limit:number;reference?:boolean}){
 const measured=typeof bytes==="number"&&Number.isFinite(bytes)&&bytes>=0?bytes:null;
 const known=measured!==null;
 const ratio=known?Math.min(100,measured/limit*100):0;
 const color=ratio>=95?"bg-destructive":ratio>=85?"bg-warning":"bg-primary";
 return <div className="sa-storage-meter rounded-lg border p-3 space-y-2">
 <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1"><strong>{title}</strong><strong className="tabular-nums">{storageSize(bytes)}{known?" / "+(reference?"10 GB":"500 MB"):""}</strong></div>
 {known?<><div className="h-2.5 w-full overflow-hidden rounded-full bg-muted" role="progressbar" aria-label={title+" užimtumas"} aria-valuemin={0} aria-valuemax={100} aria-valuenow={ratio}><div className={"h-full rounded-full "+color} style={{width:ratio+"%",minWidth:ratio>0?2:0}}/></div>
 <p className="text-xs text-muted-foreground">{reference?"Naudojama "+(measured/limit*100).toFixed(2).replace(".",",")+" % nuo 10 GB orientyro":"Laisva vieta: "+storageSize(Math.max(0,limit-measured))}</p>
 {!reference&&ratio>=70&&<p role="status" className="text-sm font-medium">{ratio>=95?"Pasiekta 95 %":ratio>=85?"Pasiekta 85 %":"Pasiekta 70 %"} duomenų bazės talpos.</p>}</>:<p className="text-xs text-muted-foreground">Užimtumo patvirtinti nepavyko.</p>}
 </div>;
}
export function PhotoStorageSummary({resourceMonitor=false}:{resourceMonitor?:boolean}={}){
 const {session}=useWorkspace();const monitor=resourceMonitor&&session.role==="admin";
 return <PhotoStorageSummaryBody key={session.user.id+":"+session.organization.id+":"+monitor} monitor={monitor}/>;
}
function PhotoStorageSummaryBody({monitor}:{monitor:boolean}){
 const [summary,setSummary]=useState<ReturnType<typeof parseStorageSummary>|null>(null),[error,setError]=useState(""),[reload,setReload]=useState(0),[pending,setPending]=useState(true),[dbOnly,setDbOnly]=useState<ReturnType<typeof parseDbMeasurement>|null>(null),[dbError,setDbError]=useState(false);
 const reading=useRef(false),last=useRef(0);
 useEffect(()=>{let alive=true;const c=new AbortController();reading.current=true;setPending(true);last.current=Date.now();setError("");setDbOnly(null);setDbError(false);void api("/api/workspace/photos/storage",c.signal).then(parseStorageSummary).then(v=>{if(alive)setSummary(v)}).catch(async e=>{if(alive&&!c.signal.aborted){setSummary(null);setError(monitor?resourceStorageStatus(e?.message):"Saugyklos statistikos patvirtinti nepavyko.");if(monitor&&mayReadDbFallback(e?.message)){try{const v=parseDbMeasurement(await api("/api/workspace/resource-monitor-d1",c.signal));if(alive&&!c.signal.aborted)setDbOnly(v);}catch{if(alive&&!c.signal.aborted)setDbError(true);}}}}).finally(()=>{if(alive){reading.current=false;setPending(false);}});return()=>{alive=false;c.abort();reading.current=false;}},[reload,monitor]);
 useEffect(()=>{if(monitor)return;const wake=()=>{if(document.visibilityState!=="visible"||reading.current||updateHeld()||Date.now()-last.current<15000)return;last.current=Date.now();setReload(n=>n+1);};window.addEventListener("focus",wake);document.addEventListener("visibilitychange",wake);window.addEventListener("online",wake);const changed=()=>setReload(n=>n+1);window.addEventListener("sa-photos-changed",changed);const timer=window.setInterval(wake,60000);return()=>{clearInterval(timer);window.removeEventListener("focus",wake);document.removeEventListener("visibilitychange",wake);window.removeEventListener("online",wake);window.removeEventListener("sa-photos-changed",changed);};},[monitor]);
 return <section className="card-surface min-w-0 space-y-3 p-4"><div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-semibold">{monitor?"Cloudflare resursai":"Nuotraukų saugykla"}</h2>{monitor&&<Button type="button" size="sm" variant="outline" disabled={pending} onClick={()=>{if(!reading.current)setReload(n=>n+1);}}>{pending?"Atnaujinama...":"Atnaujinti"}</Button>}</div>
 {summary?<div className="grid min-w-0 grid-cols-2 gap-3"><div>Aktyvios: <strong>{summary.active}</strong></div><div>Šiukšliadėžėje: <strong>{summary.trashed}</strong></div></div>:error?<p role="alert" className="text-sm">{error}</p>:<LoadingIndicator compact/>}
 {monitor&&dbOnly&&<div className="space-y-2 border-t pt-3"><h3 className="text-sm font-semibold">Patvirtinti šios aplinkos rodikliai</h3><div className="rounded-lg border p-3 space-y-2"><div className="flex flex-wrap items-baseline justify-between gap-2"><strong>D1 · šios DB dydis</strong><strong className="tabular-nums">{storageSize(dbOnly.d1Bytes)}</strong></div>{(()=>{const q=referenceUsage(dbOnly.d1Bytes,500000000);return q?<><div className="h-2 w-full overflow-hidden rounded-full bg-muted" role="progressbar" aria-label="D1 talpa pagal Free vienos DB orientyrą" aria-valuemin={0} aria-valuemax={100} aria-valuenow={q.bar}><div className={"h-full rounded-full "+(q.percentage>=90?"bg-destructive":q.percentage>=70?"bg-warning":"bg-primary")} style={{width:q.bar+"%"}}/></div><p className="text-xs text-muted-foreground">{q.percentage.toFixed(2).replace(".",",")}% · Liko {storageSize(q.remaining)} pagal 500 MB Free vienos DB orientyrą.</p></>:<p className="text-xs text-muted-foreground">D1 talpa nepatvirtinta.</p>})()}<p className="text-xs text-muted-foreground">{dbOnly.environment==="preview"?"TEST · atskira aplinka":"LIVE · ši aplinka"} · Matuota: {fmtDateTime(dbOnly.measuredAt)}</p></div><p className="text-xs text-muted-foreground">R2 failų matavimas nepasiekiamas, kai nuotraukų saugykla išjungta arba schema neparengta.</p></div>}
 {monitor&&dbError&&<p role="status" className="text-xs text-muted-foreground">Atskiras D1 dydžio matavimas nepatvirtintas.</p>}
 {summary&&<div className="space-y-3 border-t pt-3">
 {monitor?<><h3 className="text-sm font-semibold">Patvirtinti šios aplinkos rodikliai</h3><div className="rounded-lg border p-3 space-y-2"><div className="flex flex-wrap items-baseline justify-between gap-2"><strong>D1 · šios DB dydis</strong><strong className="tabular-nums">{storageSize(summary.usage?.d1Bytes)}</strong></div>{(()=>{const q=referenceUsage(summary.usage?.d1Bytes,500000000);return q?<><div className="h-2 w-full overflow-hidden rounded-full bg-muted" role="progressbar" aria-label="D1 talpa pagal Free vienos DB orientyrą" aria-valuemin={0} aria-valuemax={100} aria-valuenow={q.bar}><div className={"h-full rounded-full "+(q.percentage>=90?"bg-destructive":q.percentage>=70?"bg-warning":"bg-primary")} style={{width:q.bar+"%"}}/></div><p className="text-xs text-muted-foreground">{q.percentage.toFixed(2).replace(".",",")}% · Liko {storageSize(q.remaining)} pagal 500 MB Free vienos DB orientyrą.</p></>:<p className="text-xs text-muted-foreground">Talpa nepatvirtinta.</p>})()}</div><div className="rounded-lg border p-3 space-y-1"><div className="flex flex-wrap items-baseline justify-between gap-2"><strong>R2 · organizacijos failai</strong><strong className="tabular-nums">{storageSize(summary.usage?.r2OrganizationBytes)}</strong></div><p className="text-xs text-muted-foreground">{summary.usage?.r2OrganizationObjects==null?"Objektų skaičius nepatvirtintas":summary.usage.r2OrganizationObjects+" objektai"} · Dabartinis failų dydis nėra mėnesio GB-month apskaita.</p></div><p className="text-xs text-muted-foreground">Rodomi tik šios DB ir organizacijos R2 duomenys, ne visos Cloudflare paskyros sąnaudos.</p></>:<><StorageMeter title="Failų saugykla" bytes={summary.usage?.r2OrganizationBytes} limit={10000000000} reference/><StorageMeter title="Duomenų bazė" bytes={summary.usage?.d1Bytes} limit={500000000}/></>}
 <div className="grid min-w-0 grid-cols-2 gap-3 text-sm"><div><p className="text-xs text-muted-foreground">Šiukšliadėžės dydis</p><strong>{storageSize(summary.trashedBytes)}</strong></div><div><p className="text-xs text-muted-foreground">Atlaisvinta vieta</p><strong>{summary.usage?.purgeStats?storageSize(summary.usage.purgeStats.recordedBytes):"Nepasiekiama"}</strong><p className="text-xs text-muted-foreground">{summary.usage?.purgeStats?summary.usage.purgeStats.records+" nuotr. · nuo apskaitos pradžios":""}</p></div></div>
 {summary.usage&&<p className="text-xs text-muted-foreground">Atnaujinta: {fmtDateTime(summary.usage.measuredAt)}</p>}</div>}
 {monitor&&<div className="space-y-2 border-t pt-3" aria-label="Cloudflare paskyros statistika">
 <h3 className="text-sm font-semibold">Cloudflare paskyros limitai</h3><div className="rounded-lg border bg-muted/30 p-3 text-xs"><strong>Nepasiekiama · faktinė paskyros statistika</strong><p className="mt-1 text-muted-foreground">Analytics prieiga dar nesukonfigūruota. Sunaudojimas, likutis, procentai, matavimo laikas ir dienų palyginimas nepatvirtinti.</p></div>
 {([["day","Dienos ribos · 00:00 UTC"],["month","Mėnesio ribos"],["storage","Bendra talpa"]] as const).map(([period,label])=><div key={period} className="rounded-lg border p-3 space-y-2"><h4 className="text-xs font-semibold text-muted-foreground">{label}</h4><dl className="space-y-2 text-sm">{RESOURCE_REFERENCES.filter(row=>row.period===period).map(row=><div key={row.label} className="flex flex-wrap items-baseline justify-between gap-1"><dt>{row.label}</dt><dd className="text-xs font-medium tabular-nums">{row.limit}</dd></div>)}</dl></div>)}
 <p className="text-xs text-muted-foreground">Free orientyras: viešos ribos, ne faktinis sunaudotas arba likęs kiekis. D1 ir Workers dienos ribos atsinaujina 00:00 UTC (Lietuvoje 02:00 žiemą, 03:00 vasarą). Mėnesio ribos priklauso nuo atsiskaitymo laikotarpio. R2 nemokamas kiekis taikomas Standard saugyklai.</p><a className="inline-flex min-h-10 items-center rounded-lg border px-3 text-sm font-medium text-primary" href="https://dash.cloudflare.com/" target="_blank" rel="noopener noreferrer">Atidaryti Cloudflare statistiką</a><p className="text-xs text-muted-foreground">Free orientyrai patikrinti 2026-12-11. <a className="underline" href="https://developers.cloudflare.com/d1/platform/pricing/" target="_blank" rel="noopener noreferrer">D1</a> · <a className="underline" href="https://developers.cloudflare.com/r2/pricing/" target="_blank" rel="noopener noreferrer">R2</a> · <a className="underline" href="https://developers.cloudflare.com/workers/platform/limits/" target="_blank" rel="noopener noreferrer">Workers</a> · <a className="underline" href="https://developers.cloudflare.com/pages/platform/limits/" target="_blank" rel="noopener noreferrer">Pages</a> · <a className="underline" href="https://developers.cloudflare.com/workers/ci-cd/builds/limits-and-pricing/" target="_blank" rel="noopener noreferrer">Workers Builds</a></p>
 </div>}</section>;
}
