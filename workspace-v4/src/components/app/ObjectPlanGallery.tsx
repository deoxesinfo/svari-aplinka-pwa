import {useEffect,useRef,useState} from "react";
import {Layers,Images,UploadCloud,Trash2,Eye} from "lucide-react";
import {Button} from "@/components/ui/button";
import {useWorkspace} from "@/lib/workspace";
import {useAppConfirm} from "@/components/app/AppConfirmProvider";
import {PhotoViewer,type ViewerPhoto} from "./PhotoViewer";
import {processImage} from "@/lib/process-image";
import {holdPhoto,holdUpdate} from "@/lib/pwa-update-contract.mjs";
const endpoint="/api/workspace/object-plans";
type PlanPhoto={id:string;state:"active"|"pending"|"purge_pending";createdAt:string;width:number;height:number;byteSize:number;thumbByteSize:number};
const url=(addressId:string,id?:string,kind?:"full"|"thumb")=>endpoint+"?"+new URLSearchParams({addressId,...(id&&kind?{id,kind}:{})});
const viewer=(addressId:string,p:PlanPhoto):ViewerPhoto=>({id:p.id,jobId:"",addressId,tag:"po",displayLabel:"Objekto planas",createdAt:p.createdAt,trashedAt:null,width:p.width,height:p.height,byteSize:p.byteSize,thumbByteSize:p.thumbByteSize,mimeType:"image/webp",thumbMimeType:"image/webp"});
async function request(org:string,path:string,body?:FormData|Record<string,unknown>,signal?:AbortSignal){
 const r=await fetch(path,{method:body?"POST":"GET",...(body?{body:body instanceof FormData?body:JSON.stringify(body),...(body instanceof FormData?{}:{headers:{"content-type":"application/json"}})}:{}),credentials:"same-origin",cache:"no-store",redirect:"error",referrerPolicy:body?"strict-origin":"no-referrer",signal:signal??AbortSignal.timeout(90000)});
 const v=await r.json();if(!r.ok||v?.ok!==true||v.organizationId!==org)throw Error("Plano veiksmas nepatvirtintas ("+r.status+").");return v;
}
function usePlanPicture(addressId:string,photo:PlanPhoto|undefined,revision:number){
 const [state,setState]=useState<{url?:string;failed:boolean}>({failed:false});
 useEffect(()=>{setState({failed:false});if(!photo)return;
  const c=new AbortController();let object:string|undefined;const timer=setTimeout(()=>{if(!c.signal.aborted)setState({failed:true});c.abort();},25000);
  void(async()=>{try{const r=await fetch(url(addressId,photo.id,"full"),{credentials:"same-origin",cache:"no-store",redirect:"error",referrerPolicy:"no-referrer",signal:c.signal});if(!r.ok)throw Error("PLAN_READ_FAILED");const blob=await r.blob();if(blob.type!=="image/webp"||blob.size!==photo.byteSize)throw Error("PLAN_READ_INVALID");if(c.signal.aborted)return;object=URL.createObjectURL(blob);setState({url:object,failed:false});}catch{if(!c.signal.aborted)setState({failed:true});}finally{clearTimeout(timer)}})();
  return()=>{c.abort();clearTimeout(timer);if(object)URL.revokeObjectURL(object)};
 },[addressId,photo?.id,revision]);
 return state;
}
export function ObjectPlanGallery({addressId,archived=false}:{addressId:string;archived?:boolean}){
 const {session}=useWorkspace();
 if(session.role!=="admin")return null;
 return <PlanGallery key={session.organization.id+":"+session.user.id+":"+addressId} org={session.organization.id} addressId={addressId} archived={archived}/>;
}
function PlanGallery({org,addressId,archived}:{org:string;addressId:string;archived:boolean}){
 const ask=useAppConfirm(),[rows,setRows]=useState<PlanPhoto[]>([]),[rev,setRev]=useState(0),[pictureRev,setPictureRev]=useState(0),[selected,setSelected]=useState<string>(),[error,setError]=useState(""),[busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[progress,setProgress]=useState("");
 const lock=useRef(false),alive=useRef(true);
 useEffect(()=>{alive.current=true;const changed=()=>setRev(n=>n+1);window.addEventListener("sa-photos-changed",changed);return()=>{alive.current=false;window.removeEventListener("sa-photos-changed",changed)}},[]);
 useEffect(()=>{const c=new AbortController(),timer=setTimeout(()=>{if(!c.signal.aborted){setError("Plano sąrašas nepatvirtintas.");setLoading(false);}c.abort();},20000);setLoading(true);
  void request(org,url(addressId),undefined,c.signal).then(v=>{if(!Array.isArray(v.items))throw Error("Nepatvirtintas sąrašas");if(!c.signal.aborted){setRows(v.items);setLoading(false);}}).catch(e=>{if(!c.signal.aborted){setError(e.message);setLoading(false)}}).finally(()=>clearTimeout(timer));return()=>{c.abort();clearTimeout(timer)};
 },[org,addressId,rev]);
 const active=rows.filter(p=>p.state==="active"),photo=active.find(p=>p.id===selected),picture=usePlanPicture(addressId,photo,pictureRev);
 async function upload(files:FileList|null){
  if(!files?.length||lock.current||archived)return;const inputs=Array.from(files);lock.current=true;setBusy(true);setError("");const release=holdPhoto();let n=0;
  try{for(const file of inputs){if(!alive.current)break;setProgress("Įkeliama "+(n+1)+" iš "+inputs.length+"…");const p=await processImage(file),id=crypto.randomUUID(),form=new FormData();form.append("full",p.full,"full.webp");form.append("thumb",p.thumb,"thumb.webp");form.append("meta",JSON.stringify({id,addressId,width:p.width,height:p.height}));const v=await request(org,endpoint,form);if(v.id!==id)throw Error("Plano nuotrauka nepatvirtinta");n++;}}
  catch(e){if(alive.current)setError("Įkelta "+n+" iš "+inputs.length+". "+(e instanceof Error?e.message:"Veiksmas nepatvirtintas."))}
  finally{release();lock.current=false;if(alive.current){setBusy(false);setProgress("");setRev(v=>v+1)}}
 }
 async function remove(id:string){
  if(lock.current||archived||!await ask({title:"Perkelti plano nuotrauką į šiukšliadėžę?",text:"Nuotrauką galėsite atkurti į šio objekto planą.",confirmLabel:"Perkelti"}))return;
  if(lock.current||!alive.current)return;lock.current=true;setBusy(true);setError("");const release=holdUpdate();
  try{const v=await request(org,endpoint,{action:"trash",addressId,id,confirmed:true});if(v.id!==id)throw Error("Pašalinimas nepatvirtintas");setSelected(undefined);window.dispatchEvent(new Event("sa-photos-changed"));}
  catch(e){if(alive.current)setError(e instanceof Error?e.message:"Pašalinimas nepatvirtintas.")}
  finally{release();lock.current=false;if(alive.current){setBusy(false);setRev(v=>v+1)}}
 }
 if(archived&&!active.length&&!loading&&!error)return null;
 return <section className="card-surface min-w-0 space-y-3 p-4 sm:p-5" aria-label="Objekto planas">
  <div className="flex items-center justify-between gap-2"><h2 className="flex items-center gap-2 text-lg font-semibold"><Layers className="size-5"/> Objekto planas</h2>{active.length>0&&<span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-1 text-xs text-primary"><Images className="size-4"/>{active.length} nuotr.</span>}</div>
  {!archived&&<label className="flex min-h-24 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-primary/60 bg-primary/5 p-3 text-center text-sm font-medium text-primary"><UploadCloud className="size-6"/>{busy?progress||"Vykdoma…":"Įkelti plano nuotraukas"}<input type="file" accept="image/*" multiple disabled={busy} className="sr-only" onChange={e=>{void upload(e.target.files);e.target.value="";}}/><span className="text-xs font-normal text-muted-foreground">Pastato, aukšto ar teritorijos planas</span></label>}
  {loading&&<p className="text-xs text-muted-foreground" role="status">Įkeliami planai…</p>}{error&&<p className="text-xs text-destructive" role="alert">{error} <button type="button" className="underline" disabled={busy} onClick={()=>{setError("");setRev(n=>n+1)}}>Bandyti dar kartą</button></p>}
  {active.length>0&&<><div className="grid grid-cols-3 gap-2 sm:grid-cols-4">{active.map(p=><div key={p.id} className="relative min-w-0 overflow-hidden rounded-lg border bg-muted/40"><button type="button" className="block aspect-square w-full" aria-label="Peržiūrėti objekto planą" onClick={()=>setSelected(p.id)}><img className="h-full w-full object-contain" src={url(addressId,p.id,"thumb")} loading="lazy" decoding="async" referrerPolicy="no-referrer" alt="Objekto planas"/></button>{!archived&&<button type="button" disabled={busy} className="absolute right-1 top-1 rounded-md bg-card/90 p-1.5 text-muted-foreground shadow-sm" aria-label="Perkelti plano nuotrauką į šiukšliadėžę" onClick={()=>void remove(p.id)}><Trash2 className="size-4"/></button>}</div>)}</div><Button type="button" variant="outline" className="w-full text-primary" onClick={()=>setSelected(active[0].id)}><Eye className="size-4"/> Peržiūrėti</Button></>}
  {!archived&&rows.filter(p=>p.state!=="active").map(p=><div key={p.id} className="flex items-center justify-between gap-2 text-xs text-muted-foreground"><span>Nebaigta plano operacija</span><Button variant="outline" size="sm" disabled={busy} onClick={()=>void remove(p.id)}>Pašalinti</Button></div>)}
  {photo&&<PhotoViewer photos={active.map(p=>viewer(addressId,p))} selected={viewer(addressId,photo)} onSelect={p=>setSelected(p.id)} onClose={()=>setSelected(undefined)} fullUrl={picture.url} failed={picture.failed} onRetry={()=>setPictureRev(n=>n+1)}/>}
 </section>;
}
