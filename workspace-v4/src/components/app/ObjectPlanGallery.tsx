import {NativeShare,loadShareSources} from "./NativeShare";
import {useEffect,useRef,useState} from "react";
import {Layers,Images,UploadCloud,Trash2,Eye,RotateCcw} from "lucide-react";
import {Button} from "@/components/ui/button";
import {useWorkspace} from "@/lib/workspace";
import {useCoreData} from "@/lib/core-data";
import {applicationView,applicationAddressAction} from "@/lib/application-access.mjs";
import {Dialog,DialogContent,DialogTitle,DialogDescription} from "@/components/ui/dialog";
import {LoadingIndicator} from "./LoadingIndicator";
import {isPilotAddress,pilotPatch,pilotManifest,PILOT_PHOTO_ID,PILOT_IMAGE_SHA,PILOT_ADDRESS} from "@/lib/territory-pilot.mjs";
import {fmtDateTime} from "@/lib/dates";
import {useAppConfirm} from "@/components/app/AppConfirmProvider";
import {PhotoViewer,type ViewerPhoto} from "./PhotoViewer";
import {processImage} from "@/lib/process-image";
import {holdPhoto,holdUpdate} from "@/lib/pwa-update-contract.mjs";
const endpoint="/api/workspace/object-plans";
type PlanPhoto={id:string;state:"active"|"pending"|"purge_pending";createdAt:string;width:number;height:number;byteSize:number;thumbByteSize:number};
const url=(addressId:string,id?:string,kind?:"full"|"thumb",trash=false)=>endpoint+"?"+new URLSearchParams({addressId,...(id&&kind?{id,kind}:{}) ,...(trash?{trash:"1"}:{})});
const viewer=(addressId:string,p:PlanPhoto):ViewerPhoto=>({id:p.id,jobId:"",addressId,tag:"po",displayLabel:"Objekto planas",createdAt:p.createdAt,trashedAt:null,width:p.width,height:p.height,byteSize:p.byteSize,thumbByteSize:p.thumbByteSize,mimeType:"image/webp",thumbMimeType:"image/webp"});
async function request(org:string,path:string,body?:FormData|Record<string,unknown>,signal?:AbortSignal){
 const r=await fetch(path,{method:body?"POST":"GET",...(body?{body:body instanceof FormData?body:JSON.stringify(body),...(body instanceof FormData?{}:{headers:{"content-type":"application/json"}})}:{}),credentials:"same-origin",cache:"no-store",redirect:"error",referrerPolicy:body?"strict-origin":"no-referrer",signal:signal??AbortSignal.timeout(90000)});
 const v=await r.json();if(!r.ok||v?.ok!==true||v.organizationId!==org)throw Error(v?.code==="MEDIA_DISABLED"?"Šioje aplinkoje plano nuotraukų paslauga neįjungta.":"Plano veiksmas nepatvirtintas ("+r.status+").");return v;
}

// Shared upload: only an already confirmed address ID, original bytes never sent.
export async function uploadObjectPlanFile(org:string,addressId:string,file:File,stillCurrent:()=>boolean=()=>true){
 if(!stillCurrent())throw Error("Plano įkėlimas nutrauktas.");
 const p=await processImage(file);if(p.full.type!=="image/webp"||p.thumb.type!=="image/webp")throw Error("Nuotrauka nekonvertuota į WebP.");
 if(!stillCurrent())throw Error("Plano įkėlimas nutrauktas.");
 const id=crypto.randomUUID(),form=new FormData();form.append("full",p.full,"full.webp");form.append("thumb",p.thumb,"thumb.webp");form.append("meta",JSON.stringify({id,addressId,width:p.width,height:p.height}));const v=await request(org,endpoint,form);if(v.id!==id)throw Error("Plano nuotrauka nepatvirtinta");return id;
}
export function PendingObjectPlanPicker({files,onChange,disabled=false,progress=""}:{files:File[];onChange:(files:File[])=>void;disabled?:boolean;progress?:string}){
 return <section className="min-w-0 space-y-3 rounded-lg border p-3" aria-label="Teritorijos planas" data-testid="new-address-plan-picker">
 <h2 className="flex items-center gap-2 text-base font-semibold"><Layers className="size-5"/> Teritorijos planas</h2>
 <label className="flex min-h-24 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-primary/60 bg-primary/5 p-3 text-center text-sm font-medium text-primary"><UploadCloud className="size-6"/>{progress||"Įkelti plano nuotraukas"}<input type="file" accept="image/*" multiple disabled={disabled} className="sr-only" onChange={e=>{onChange([...files,...Array.from(e.target.files??[])]);e.target.value="";}}/><span className="text-xs font-normal text-muted-foreground">Viena arba kelios nuotraukos · automatiškai WebP</span></label>
 {files.map((file,i)=><div key={i} className="flex min-w-0 items-center gap-2 rounded-md border p-2 text-sm"><Images className="size-4 shrink-0"/><span className="min-w-0 flex-1 truncate">{file.name}</span><Button type="button" size="icon" variant="ghost" disabled={disabled} aria-label={"Pašalinti "+file.name} onClick={()=>onChange(files.filter((_,j)=>j!==i))}><Trash2/></Button></div>)}
 <p className="text-xs text-muted-foreground">Pasirinktos nuotraukos bus įkeltos išsaugojus adresą. Atšaukus, jos nebus įkeltos.</p>{progress&&<p role="status" className="text-sm text-primary">{progress}</p>}
 </section>;
}

function usePlanPicture(addressId:string,photo:PlanPhoto|undefined,revision:number,trash=false){
 const [state,setState]=useState<{url?:string;failed:boolean}>({failed:false});
 useEffect(()=>{setState({failed:false});if(!photo)return;
  const c=new AbortController();let object:string|undefined;const timer=setTimeout(()=>{if(!c.signal.aborted)setState({failed:true});c.abort();},25000);
  void(async()=>{try{const r=await fetch(url(addressId,photo.id,"full",trash),{credentials:"same-origin",cache:"no-store",redirect:"error",referrerPolicy:"no-referrer",signal:c.signal});if(!r.ok)throw Error("PLAN_READ_FAILED");const blob=await r.blob();if(blob.type!=="image/webp"||blob.size!==photo.byteSize)throw Error("PLAN_READ_INVALID");if(c.signal.aborted)return;object=URL.createObjectURL(blob);setState({url:object,failed:false});}catch{if(!c.signal.aborted)setState({failed:true});}finally{clearTimeout(timer)}})();
  return()=>{c.abort();clearTimeout(timer);if(object)URL.revokeObjectURL(object)};
 },[addressId,photo?.id,revision,trash]);
 return state;
}
// Read active plan metadata only when the existing card approaches the viewport.
function useVisiblePlan(org:string,addressId:string){
 const anchor=useRef<HTMLDivElement>(null),[visible,setVisible]=useState(false),[revision,setRevision]=useState(0),[photo,setPhoto]=useState<PlanPhoto>(),[failed,setFailed]=useState(false);
 const retry=()=>setRevision(v=>v+1);
 useEffect(()=>{const node=anchor.current;if(!node)return;if(typeof IntersectionObserver==="undefined"){setVisible(true);return;}const observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){setVisible(true);observer.disconnect();}},{rootMargin:"150px"});observer.observe(node);return()=>observer.disconnect();},[]);
 useEffect(()=>{if(!visible)return;const changed=()=>setRevision(v=>v+1);window.addEventListener("sa-plans-changed",changed);return()=>window.removeEventListener("sa-plans-changed",changed);},[visible]);
 useEffect(()=>{if(!visible)return;const c=new AbortController();setFailed(false);const timer=setTimeout(()=>{if(!c.signal.aborted)setFailed(true);c.abort();},20000);void request(org,url(addressId),undefined,c.signal).then(v=>{if(!Array.isArray(v.items))throw Error("PLAN_LIST_UNCONFIRMED");if(!c.signal.aborted)setPhoto(v.items.find((p:PlanPhoto)=>p.state==="active"));}).catch(()=>{if(!c.signal.aborted)setFailed(true)}).finally(()=>clearTimeout(timer));return()=>{clearTimeout(timer);c.abort()};},[org,addressId,visible,revision]);
 return {anchor,photo,failed,retry};
}
function PlanReadRetry({retry}:{retry:()=>void}){return <button type="button" className="text-xs text-muted-foreground underline" onClick={retry}>Plano nepavyko patikrinti. Bandyti dar kartą</button>;}
export function TerritoryPlanLink({addressId,thumbnail=false}:{addressId:string;thumbnail?:boolean}){
 const {session}=useWorkspace();
 if(!applicationView(session,"addresses"))return null;
 return <VisibleTerritoryPlanLink key={session.organization.id+":"+session.user.id+":"+addressId} org={session.organization.id} addressId={addressId} thumbnail={thumbnail}/>;
}
function VisibleTerritoryPlanLink({org,addressId,thumbnail}:{org:string;addressId:string;thumbnail:boolean}){
 const [open,setOpen]=useState(false),trigger=useRef<HTMLButtonElement>(null),{anchor,photo,failed,retry}=useVisiblePlan(org,addressId);
 const close=()=>{setOpen(false);requestAnimationFrame(()=>trigger.current?.focus());};
 return <div ref={anchor} className={photo?"ml-1 min-w-0":"min-h-px min-w-0"}>{failed?<PlanReadRetry retry={retry}/>:photo&&<>{thumbnail&&<TerritoryPlanThumbnail key={photo.id} addressId={addressId} photo={photo} onOpen={()=>setOpen(true)}/>}<button type="button" className="inline-flex min-h-8 items-center gap-1.5 rounded text-xs font-medium text-primary hover:underline focus-visible:outline focus-visible:outline-2" ref={trigger} aria-haspopup="dialog" aria-expanded={open} onClick={()=>setOpen(true)}><Eye className="size-4"/>Peržiūrėti planą</button></>}{open&&<DirectTerritoryViewer org={org} addressId={addressId} onClose={close}/>}</div>;
}
function TerritoryPlanThumbnail({addressId,photo,onOpen}:{addressId:string;photo:PlanPhoto;onOpen:()=>void}){
 const [failed,setFailed]=useState(false);
 return failed?null:<button type="button" className="block h-20 w-32 max-w-full overflow-hidden rounded-md border bg-muted/40" aria-label="Peržiūrėti teritorijos plano nuotrauką" onClick={onOpen}><img src={url(addressId,photo.id,"thumb")} alt="Teritorijos planas" className="h-full w-full object-contain" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={()=>setFailed(true)}/></button>;
}
function DirectTerritoryViewer({org,addressId,onClose}:{org:string;addressId:string;onClose:()=>void}){
 const [rows,setRows]=useState<PlanPhoto[]>([]),[selected,setSelected]=useState<string>(),[loading,setLoading]=useState(true),[error,setError]=useState(""),[revision,setRevision]=useState(0),[pictureRev,setPictureRev]=useState(0);
 useEffect(()=>{const c=new AbortController(),timer=setTimeout(()=>{if(!c.signal.aborted){setError("Plano sąrašas nepatvirtintas.");setLoading(false);}c.abort();},20000);setLoading(true);setError("");void request(org,url(addressId),undefined,c.signal).then(v=>{if(!Array.isArray(v.items))throw Error("Plano sąrašas nepatvirtintas");if(c.signal.aborted)return;const active=v.items.filter((p:PlanPhoto)=>p.state==="active");setRows(active);setSelected(active[0]?.id);}).catch(e=>{if(!c.signal.aborted)setError(e.message)}).finally(()=>{clearTimeout(timer);if(!c.signal.aborted)setLoading(false)});return()=>{clearTimeout(timer);c.abort()}},[org,addressId,revision]);
 const photo=rows.find(p=>p.id===selected),picture=usePlanPicture(addressId,photo,pictureRev);
 if(loading||error||!photo)return <Dialog open onOpenChange={v=>{if(!v)onClose()}}><DialogContent className="max-w-sm"><DialogTitle>Teritorijos planas</DialogTitle><DialogDescription className="sr-only">Pasirinkto objekto plano peržiūra</DialogDescription>{loading?<LoadingIndicator compact/>:error?<p role="alert" className="text-sm text-destructive">{error} <button type="button" className="underline" onClick={()=>setRevision(n=>n+1)}>Bandyti dar kartą</button></p>:<p className="text-sm text-muted-foreground">Teritorijos planų nėra. Nuotraukas galima pridėti redaguojant adresą.</p>}<Button type="button" variant="outline" onClick={onClose}>Uždaryti</Button></DialogContent></Dialog>;
 return <PhotoViewer photos={rows.map(p=>viewer(addressId,p))} selected={viewer(addressId,photo)} onSelect={p=>setSelected(p.id)} onClose={onClose} fullUrl={picture.url} failed={picture.failed} onRetry={()=>setPictureRev(n=>n+1)}/>;
}
export function TerritoryPlanToggle({addressId,archived=false,readOnly=false}:{addressId:string;archived?:boolean;readOnly?:boolean}){
 const {session}=useWorkspace();
 if(!applicationView(session,"addresses"))return null;
 return <VisibleTerritoryPlanToggle key={session.organization.id+":"+session.user.id+":"+addressId} org={session.organization.id} addressId={addressId} archived={archived} readOnly={readOnly}/>;
}
function VisibleTerritoryPlanToggle({org,addressId,archived,readOnly}:{org:string;addressId:string;archived:boolean;readOnly:boolean}){
 const [open,setOpen]=useState(false),{anchor,photo,failed,retry}=useVisiblePlan(org,addressId);
 return <div ref={anchor} className={photo||open?"space-y-2":"min-h-px"}>{failed&&!open?<PlanReadRetry retry={retry}/>: (photo||open)&&<Button type="button" variant="outline" className="w-full text-primary" aria-expanded={open} onClick={()=>setOpen(v=>!v)}><Eye className="size-4"/>{open?"Uždaryti teritorijos planus":"Peržiūrėti plotą"}</Button>}{open&&<ObjectPlanGallery addressId={addressId} archived={archived} readOnly={readOnly} autoOpen/>}</div>;
}
export function ObjectPlanGallery({addressId,archived=false,readOnly=false,autoOpen=false,lazy=false,embedded=false,disabled=false,onBusyChange}:{addressId:string;archived?:boolean;readOnly?:boolean;autoOpen?:boolean;lazy?:boolean;embedded?:boolean;disabled?:boolean;onBusyChange?:(busy:boolean)=>void}){
 const {session}=useWorkspace();
 if(!applicationView(session,"addresses"))return null;
 if(lazy)return <TerritoryPlanToggle addressId={addressId} archived={archived} readOnly={readOnly}/>;
 return <PlanGallery key={session.organization.id+":"+session.user.id+":"+addressId} org={session.organization.id} addressId={addressId} archived={archived} canManage={applicationAddressAction(session,"update")&&!readOnly} autoOpen={autoOpen} embedded={embedded} disabled={disabled} onBusyChange={onBusyChange} allowPilot={session.role==="admin"&&!embedded}/>;
}
function PlanGallery({org,addressId,archived,canManage,autoOpen,embedded,disabled,onBusyChange,allowPilot}:{org:string;addressId:string;archived:boolean;canManage:boolean;autoOpen:boolean;embedded:boolean;disabled:boolean;onBusyChange?:(busy:boolean)=>void;allowPilot:boolean}){
 const {data:{addresses},mutate,busy:coreBusy}=useCoreData();
 const target=addresses.find(a=>a.id===addressId);
 const pilot=allowPilot&&canManage&&!archived&&isPilotAddress(target)&&addresses.filter(isPilotAddress).length===1&&(target?.id===PILOT_ADDRESS.id||location.hostname==="feat-sa-v4-photo-ui.svari-aplinka-pwa.pages.dev");

 const ask=useAppConfirm(),[rows,setRows]=useState<PlanPhoto[]>([]),[rev,setRev]=useState(0),[pictureRev,setPictureRev]=useState(0),[selected,setSelected]=useState<string>(),[error,setError]=useState(""),[busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[progress,setProgress]=useState(""),[shareIds,setShareIds]=useState<string[]>([]);
 const lock=useRef(false),alive=useRef(true),firstList=useRef(true);
 useEffect(()=>{alive.current=true;const changed=()=>setRev(n=>n+1);window.addEventListener("sa-photos-changed",changed);window.addEventListener("sa-plans-changed",changed);return()=>{alive.current=false;window.removeEventListener("sa-photos-changed",changed);window.removeEventListener("sa-plans-changed",changed)}},[]);
 useEffect(()=>{const c=new AbortController(),timer=setTimeout(()=>{if(!c.signal.aborted){setError("Plano sąrašas nepatvirtintas.");setLoading(false);}c.abort();},20000);setLoading(true);
  void request(org,url(addressId),undefined,c.signal).then(v=>{if(!Array.isArray(v.items))throw Error("Nepatvirtintas sąrašas");if(!c.signal.aborted){setRows(v.items);setLoading(false);if(firstList.current){firstList.current=false;if(autoOpen){const first=v.items.find((p:PlanPhoto)=>p.state==="active");if(first)setSelected(first.id);}}}}).catch(e=>{if(!c.signal.aborted){setError(e.message);setLoading(false)}}).finally(()=>clearTimeout(timer));return()=>{c.abort();clearTimeout(timer)};
 },[org,addressId,rev]);
 const active=rows.filter(p=>p.state==="active"),photo=active.find(p=>p.id===selected),picture=usePlanPicture(addressId,photo,pictureRev);
 async function upload(files:FileList|null){
  if(!files?.length||lock.current||archived||!canManage||disabled||coreBusy)return;const inputs=Array.from(files);if(inputs.some(f=>f.name.toLowerCase().endsWith(".json")||f.type==="application/json")){if(pilot&&inputs.length===1){await importPilot(inputs[0]);return;}setError("Pasirinkite vieną patvirtintą plano failą.");return;}
  lock.current=true;onBusyChange?.(true);setBusy(true);setError("");const release=holdPhoto();let n=0;
  try{for(const file of inputs){if(!alive.current)break;setProgress("Įkeliama "+(n+1)+" iš "+inputs.length+"…");await uploadObjectPlanFile(org,addressId,file,()=>alive.current);n++;}if(alive.current&&n===inputs.length)setProgress("Įkelta "+n+" iš "+inputs.length+" nuotraukų · WebP.");}
  catch(e){if(alive.current){setProgress("");setError("Įkelta "+n+" iš "+inputs.length+". "+(e instanceof Error?e.message:"Veiksmas nepatvirtintas."));}}
  finally{release();lock.current=false;onBusyChange?.(false);if(alive.current){setBusy(false);window.dispatchEvent(new Event("sa-plans-changed"));}}
 }
 async function importPilot(file:File|undefined){
  if(!pilot||!target||!file||lock.current||coreBusy||loading||error)return;
  if(file.size>1100000){setError("Importo paketas per didelis.");return;}
  lock.current=true;setBusy(true);setError("");const release=holdUpdate();let releasePhoto:undefined|(()=>void),saved=false;setProgress("");
  try{const patch=pilotPatch(target),bytes=Uint8Array.from(atob(pilotManifest(JSON.parse(await file.text())).imageBase64),c=>c.charCodeAt(0));const hash=async(b:Uint8Array)=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",b))).map(n=>n.toString(16).padStart(2,"0")).join("");if(await hash(bytes)!==PILOT_IMAGE_SHA)throw Error("Nuotraukos kontrolinė suma nesutampa.");
   if(!await ask({title:"Importuoti vieną teritorijos planą?",text:target.street+", "+target.city+" · 6 337 m² · Bustas · senas plotas. Kitų adresų nekeisime.",confirmLabel:"Importuoti"}))return;
   if(!alive.current)return;setProgress("Tikrinama nuotrauka…");const p=await processImage(new File([bytes],"V-Kreves-65.png",{type:"image/png"}));const list=await request(org,url(addressId));if(!Array.isArray(list.items))throw Error("Plano sąrašas nepatvirtintas");const existing=list.items.find((x:PlanPhoto)=>x.id===PILOT_PHOTO_ID);
   const verifyPair=async()=>{for(const kind of ["full","thumb"] as const){const r=await fetch(url(addressId,PILOT_PHOTO_ID,kind),{credentials:"same-origin",cache:"no-store",redirect:"error"});if(!r.ok||r.headers.get("content-type")?.split(";")[0]!=="image/webp")throw Error("Plano nuotrauka nepatvirtinta.");const actual=new Uint8Array(await r.arrayBuffer()),expected=new Uint8Array(await p[kind].arrayBuffer());if(actual.length!==expected.length||await hash(actual)!==await hash(expected))throw Error("Esamas planas nesutampa; neperrašyta.");}};
   if(existing){if(existing.state!=="active")throw Error("Ankstesnis importas nebaigtas; patikrinkite galeriją.");await verifyPair();}
   if(Object.keys(patch).length){setProgress("Saugoma teritorijos informacija…");const result=await mutate("addresses",{action:"update",id:target.id,expectedUpdatedAt:target.updatedAt,data:patch});if(result.item?.id!==target.id||Object.entries(patch).some(([k,v])=>result.item[k]!==v))throw Error("Adreso išsaugojimas nepatvirtintas.");}saved=true;
   if(!existing){releasePhoto=holdPhoto();setProgress("Įkeliama teritorijos nuotrauka…");const form=new FormData();form.append("full",p.full,"full.webp");form.append("thumb",p.thumb,"thumb.webp");form.append("meta",JSON.stringify({id:PILOT_PHOTO_ID,addressId,width:p.width,height:p.height}));const v=await request(org,endpoint,form);if(v.id!==PILOT_PHOTO_ID)throw Error("Plano nuotrauka nepatvirtinta.");}
   const check=await request(org,url(addressId));if(!check.items?.some((x:PlanPhoto)=>x.id===PILOT_PHOTO_ID&&x.state==="active"))throw Error("Nuotraukos patikra nepatvirtinta.");if(!existing)await verifyPair();setProgress("Importas patvirtintas.");setSelected(PILOT_PHOTO_ID);
  }catch(e){if(alive.current)setError((saved?"Adreso duomenys išsaugoti; nuotrauka nepatvirtinta. ":"")+(e instanceof Error?e.message:"Importas nepatvirtintas."));}finally{releasePhoto?.();release();lock.current=false;if(alive.current){setBusy(false);setRev(v=>v+1);window.dispatchEvent(new Event("sa-photos-changed"));}}
 }
 async function remove(selection:string|string[]){
  const ids=Array.isArray(selection)?selection:[selection];if(!ids.length||lock.current||archived||!canManage||disabled||coreBusy||!await ask({title:"Perkelti plano nuotraukas į šiukšliadėžę ("+ids.length+")?",text:"Nuotraukas galėsite atkurti į šio objekto planą.",confirmLabel:"Perkelti"}))return;
  if(lock.current||!alive.current||disabled||coreBusy)return;lock.current=true;onBusyChange?.(true);setBusy(true);setError("");const release=holdPhoto();
  try{for(const id of ids){const v=await request(org,endpoint,{action:"trash",addressId,id,confirmed:true});if(v.id!==id)throw Error("Pašalinimas nepatvirtintas");}setShareIds([]);setSelected(undefined);}
  catch(e){if(alive.current)setError(e instanceof Error?e.message:"Pašalinimas nepatvirtintas.")}
  finally{release();lock.current=false;onBusyChange?.(false);if(alive.current){setBusy(false);window.dispatchEvent(new Event("sa-plans-changed"));}}
 }
 if(archived&&!active.length&&!loading&&!error)return null;
 return <section className={embedded?"min-w-0 space-y-3 rounded-lg border p-3":"card-surface min-w-0 space-y-3 p-4 sm:p-5"} aria-label="Objekto planas">
  <div className="flex items-center justify-between gap-2"><h2 className="flex items-center gap-2 text-lg font-semibold"><Layers className="size-5"/> {embedded?"Teritorijos planas":"Objekto planas"}</h2>{active.length>0&&<span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-1 text-xs text-primary"><Images className="size-4"/>{active.length} nuotr.</span>}</div>
  {canManage&&!archived&&<label className="flex min-h-24 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-primary/60 bg-primary/5 p-3 text-center text-sm font-medium text-primary"><UploadCloud className="size-6"/>{busy?progress||"Vykdoma…":"Įkelti plano nuotraukas"}<input type="file" accept={pilot?"image/*,.json,application/json":"image/*"} multiple disabled={busy||loading||disabled||coreBusy} className="sr-only" onChange={e=>{void upload(e.target.files);e.target.value="";}}/><span className="text-xs font-normal text-muted-foreground">Viena arba kelios nuotraukos · automatiškai WebP</span></label>}
  {progress&&!busy&&<p role="status" className="text-sm text-primary">{progress}</p>}
  {loading&&!active.length&&<LoadingIndicator compact/>}{error&&<p className="text-xs text-destructive" role="alert">{error} <button type="button" className="underline" disabled={busy} onClick={()=>{setError("");setRev(n=>n+1)}}>Bandyti dar kartą</button></p>}
  {!loading&&!error&&!active.length&&!canManage&&<p className="text-sm text-muted-foreground">Teritorijos planų nėra.</p>}
  {active.length>0&&<>{canManage&&shareIds.length>0&&<div className="flex flex-wrap gap-2"><NativeShare count={shareIds.length} selectionKey={shareIds.join(",")+":"+rev} disabled={busy||loading||!!error} prepare={signal=>{const selected=active.filter(p=>shareIds.includes(p.id));if(selected.length!==shareIds.length)throw Error("SHARE_CHANGED");return loadShareSources(selected.map(p=>({url:url(addressId,p.id,"full"),name:"SA-planas-"+p.id,bytes:p.byteSize})),signal)}}/>{!archived&&<Button type="button" size="sm" variant="outline" className="text-destructive" disabled={busy||loading||disabled||coreBusy} onClick={()=>void remove(shareIds)}><Trash2/> Ištrinti ({shareIds.length})</Button>}<Button type="button" variant="ghost" size="sm" onClick={()=>setShareIds([])}>Atšaukti</Button></div>}<div className="grid grid-cols-3 gap-2 sm:grid-cols-4">{active.map(p=><div key={p.id} className="relative min-w-0 overflow-hidden rounded-lg border bg-muted/40">{canManage&&<label className="sa-gallery-photo-check"><input type="checkbox" aria-label="Pažymėti plano nuotrauką" checked={shareIds.includes(p.id)} disabled={busy||loading} onChange={()=>setShareIds(old=>old.includes(p.id)?old.filter(id=>id!==p.id):[...old,p.id])}/></label>}<button type="button" className="block aspect-square w-full" aria-label="Peržiūrėti objekto planą" onClick={()=>setSelected(p.id)}><img className="h-full w-full object-contain" src={url(addressId,p.id,"thumb")} loading="lazy" decoding="async" referrerPolicy="no-referrer" alt="Objekto planas"/></button>{canManage&&!archived&&<button type="button" disabled={busy||disabled||coreBusy} className="absolute right-1 top-1 rounded-md bg-card/90 p-1.5 text-muted-foreground shadow-sm" aria-label="Perkelti plano nuotrauką į šiukšliadėžę" onClick={()=>void remove(p.id)}><Trash2 className="size-4"/></button>}</div>)}</div><Button type="button" variant="outline" className="w-full text-primary" onClick={()=>setSelected(active[0].id)}><Eye className="size-4"/> Peržiūrėti</Button></>}
  {canManage&&!archived&&rows.filter(p=>p.state!=="active").map(p=><div key={p.id} className="flex items-center justify-between gap-2 text-xs text-muted-foreground"><span>Nebaigta plano operacija</span><Button type="button" variant="outline" size="sm" disabled={busy||disabled||coreBusy} onClick={()=>void remove(p.id)}>Pašalinti</Button></div>)}
  {photo&&<PhotoViewer photos={active.map(p=>viewer(addressId,p))} selected={viewer(addressId,photo)} onSelect={p=>setSelected(p.id)} onClose={()=>setSelected(undefined)} fullUrl={picture.url} failed={picture.failed} onRetry={()=>setPictureRev(n=>n+1)}/>}
 </section>;
}

type TrashPlan=Omit<PlanPhoto,"state">&{addressId:string;state:"trash"|"purge_pending";restorable?:boolean;viewable?:boolean;trashedAt?:string};
export function ObjectPlanTrash(){
 const {session}=useWorkspace();if(session.role!=="admin")return null;
 return <PlanTrash key={session.organization.id+":"+session.user.id} org={session.organization.id}/>;
}
function PlanTrash({org}:{org:string}){
 const {data:{addresses}}=useCoreData(),ask=useAppConfirm();
 const [rows,setRows]=useState<TrashPlan[]>([]),[chosen,setChosen]=useState<string[]>([]),[selected,setSelected]=useState<string>(),[rev,setRev]=useState(0),[pictureRev,setPictureRev]=useState(0),[busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[error,setError]=useState(""),[notice,setNotice]=useState("");
 const lock=useRef(false),alive=useRef(true);
 useEffect(()=>{alive.current=true;const changed=()=>{if(!lock.current){setChosen([]);setRev(n=>n+1)}};window.addEventListener("sa-photos-changed",changed);return()=>{alive.current=false;window.removeEventListener("sa-photos-changed",changed)}},[]);
 useEffect(()=>{const c=new AbortController(),timer=setTimeout(()=>{if(!c.signal.aborted){setError("Plano šiukšliadėžės užklausa užtruko.");setLoading(false);}c.abort();},30000);setLoading(true);setError("");setSelected(undefined);void request(org,endpoint+"?trash=1",undefined,c.signal).then(v=>{if(!Array.isArray(v.items))throw Error("Sąrašas nepatvirtintas");if(!c.signal.aborted){setRows(v.items);setLoading(false);}}).catch(e=>{if(!c.signal.aborted){setError(e.message);setLoading(false)}}).finally(()=>clearTimeout(timer));return()=>{c.abort();clearTimeout(timer)}},[org,rev]);
 const key=(p:TrashPlan)=>p.addressId+":"+p.id,canRestore=(p:TrashPlan)=>p.state==="trash"&&p.restorable===true,canView=(p:TrashPlan)=>p.state==="trash"&&(p.viewable===true||canRestore(p));
 const marked=rows.filter(p=>chosen.includes(key(p))),photo=rows.find(p=>key(p)===selected&&canRestore(p));
 const picture=usePlanPicture(photo?.addressId??"",photo?{...photo,state:"active"}:undefined,pictureRev,true);
 async function change(action:"restore"|"purge",items:TrashPlan[]){
  if(lock.current||busy||loading||error||!items.length||action==="restore"&&items.some(p=>!canRestore(p)))return;
  if(!await ask({title:action==="restore"?"Atkurti "+items.length+" plano nuotr.?":"Ištrinti visam laikui "+items.length+" plano nuotr.?",text:action==="restore"?"Nuotraukos grįš į originalių objektų planus.":"Originalai ir miniatiūros bus fiziškai pašalinti iš saugyklos.",confirmLabel:action==="restore"?"Atkurti":"Ištrinti visam laikui",confirmVariant:action==="purge"?"destructive":"default"}))return;
  if(lock.current||!alive.current)return;lock.current=true;setBusy(true);setError("");setNotice("");const release=holdUpdate();let n=0;
  try{for(const p of items){if(!alive.current)break;const v=await request(org,endpoint,{action,addressId:p.addressId,id:p.id,confirmed:true});if(v.id!==p.id)throw Error("Veiksmas nepatvirtintas");n++;}if(alive.current)setNotice((action==="restore"?"Atkurta: ":"Pašalinta: ")+n+" nuotr.");}
  catch(e){if(alive.current)setNotice("Patvirtinta "+n+" iš "+items.length+". "+(e instanceof Error?e.message:"Veiksmas nepatvirtintas."))}
  finally{release();lock.current=false;if(alive.current){setBusy(false);setSelected(undefined);setChosen([]);setRev(x=>x+1);window.dispatchEvent(new Event("sa-photos-changed"));}}
 }
 return <section className="card-surface min-w-0 space-y-3 p-4 sm:p-5" aria-label="Objektų planų šiukšliadėžė">
  <div className="flex items-center justify-between gap-2"><h2 className="flex items-center gap-2 text-lg font-semibold"><Layers className="size-5"/> Objektų planai</h2><span className="text-sm text-muted-foreground">{loading||error?"—":rows.length+" nuotr."}</span></div>
  {loading&&<p role="status" className="text-sm text-muted-foreground">Įkeliama…</p>}{error&&<p role="alert" className="text-sm text-destructive">{error} <button type="button" className="underline" onClick={()=>setRev(n=>n+1)}>Bandyti dar kartą</button></p>}{notice&&<p role="status" className="text-sm">{notice}</p>}
  {!loading&&!error&&!rows.length&&<p className="text-sm text-muted-foreground">Objektų planų šiukšliadėžė tuščia.</p>}
  {!loading&&!error&&rows.length>0&&<><div className="flex flex-wrap items-center gap-2"><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={chosen.length===rows.length} disabled={busy} onChange={e=>setChosen(e.target.checked?rows.map(key):[])}/>Visos</label>{chosen.length>0&&<Button variant="ghost" size="sm" onClick={()=>setChosen([])} disabled={busy}>Atšaukti</Button>}{marked.length>0&&<Button variant="outline" size="sm" disabled={busy||marked.some(p=>!canRestore(p))} onClick={()=>void change("restore",marked)}><RotateCcw className="size-4"/> Atkurti ({marked.length})</Button>}<Button variant="destructive" size="sm" disabled={busy} onClick={()=>void change("purge",marked.length?marked:rows)}><Trash2 className="size-4"/>{marked.length?"Ištrinti pažymėtas ("+marked.length+")":"Ištuštinti planų šiukšliadėžę"}</Button></div>
  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{rows.map(p=><article key={key(p)} className="sa-gallery-card relative min-w-0 overflow-hidden border bg-card"><label className="sa-gallery-photo-check" title="Pasirinkti nuotrauką"><input type="checkbox" aria-label="Pažymėti plano nuotrauką" checked={chosen.includes(key(p))} disabled={busy} onChange={()=>setChosen(old=>old.includes(key(p))?old.filter(id=>id!==key(p)):[...old,key(p)])}/></label><button type="button" className="sa-gallery-thumb" disabled={busy||!canView(p)} onClick={()=>setSelected(key(p))}>{canView(p)?<img src={url(p.addressId,p.id,"thumb",true)} alt="Objekto planas" loading="lazy" decoding="async" referrerPolicy="no-referrer"/>:<Trash2 className="mx-auto"/>}</button><div className="sa-gallery-meta space-y-1"><strong className="sa-gallery-title">Objekto planas</strong><p className="text-xs">{addresses.find(a=>a.id===p.addressId)?.street??"Išsaugotas objektas"}</p><p className="text-xs text-muted-foreground">{fmtDateTime(p.trashedAt??p.createdAt)}</p>{chosen.includes(key(p))&&canRestore(p)&&<Button className="w-full" variant="outline" size="sm" disabled={busy} onClick={()=>void change("restore",[p])}>Atkurti</Button>}</div></article>)}</div></>}
  {photo&&<PhotoViewer photos={rows.filter(canRestore).map(p=>viewer(p.addressId,{...p,state:"active"}))} selected={viewer(photo.addressId,{...photo,state:"active"})} onSelect={p=>setSelected(p.addressId+":"+p.id)} onClose={()=>setSelected(undefined)} fullUrl={picture.url} failed={picture.failed} onRetry={()=>setPictureRev(n=>n+1)}/>}
 </section>;
}
