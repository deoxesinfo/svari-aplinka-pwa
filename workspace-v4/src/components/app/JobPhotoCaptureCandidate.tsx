import {useEffect,useRef,useState} from "react";
import {Button} from "@/components/ui/button";
import {Camera,RefreshCw} from "lucide-react";
import {GpsHelpDialog} from "./GpsHelpDialog";
import {currentLocation,type LocationFix} from "@/lib/location-permission";
import {locationForObject,gpsHelpCode} from "@/lib/object-gps-flow.mjs";
import {checkPosition} from "../../../server/photo-gps-contract.mjs";
import {processImage} from "@/lib/process-image";
import {photoPreparationMessage} from "@/lib/photo-browser-codec.mjs";
import type {CoreAddress,CoreJob} from "@/lib/core-data";
type CaptureAddress=Pick<CoreAddress,"id"|"updatedAt"|"gpsProtectionEnabled">&Partial<CoreAddress>;
type CaptureJob=Pick<CoreJob,"id"|"updatedAt"|"addressId"|"status">&Partial<CoreJob>;
export type UploadInput={image:Awaited<ReturnType<typeof processImage>>;position:LocationFix|null;requestId:string;tag:"pries"|"po"|"problema"};
type Pending=Omit<UploadInput,"position">;
// Keep exact bytes and request ID on a retry while mounted. No automatic replay.
export function JobPhotoCaptureCandidate({address,job,role,enabled,remaining,disabled=false,onUpload}:{address:CaptureAddress;job:CaptureJob;role:"admin"|"worker"|"manager";enabled:boolean;remaining:number;disabled?:boolean;onUpload:(data:UploadInput)=>Promise<void>}){
 const [ready,setReady]=useState(false),[busy,setBusy]=useState(false),[help,setHelp]=useState<string|null>(null),[message,setMessage]=useState(""),[tag,setTag]=useState<UploadInput["tag"]>("po"),[hasPending,setHasPending]=useState(false),[phase,setPhase]=useState("");
 const file=useRef<HTMLInputElement>(null),lock=useRef(false),epoch=useRef(0),preparedAt=useRef(0),pending=useRef<Pending|null>(null);
 useEffect(()=>{epoch.current++;preparedAt.current=0;setReady(false);setHelp(null);setBusy(false);lock.current=false;pending.current=null;setHasPending(false);setMessage("");setPhase("");return()=>{epoch.current++;pending.current=null}},[address.id,address.updatedAt,job.id,job.updatedAt,enabled]);
 useEffect(()=>{if(message!=="Nuotrauka išsaugota.")return;const timer=setTimeout(()=>setMessage(""),3000);return()=>clearTimeout(timer)},[message]);
 const locate=()=>locationForObject(address,currentLocation,p=>checkPosition(address,job,role,p,undefined,new Date().toISOString(),"verify"));
 async function prepare(){
  if(!enabled||disabled||lock.current||hasPending||remaining===0)return;const e=epoch.current;lock.current=true;setBusy(true);setHelp(null);setMessage("");setPhase("Tikrinama GPS vieta…");
  try{await locate();if(e===epoch.current){preparedAt.current=Date.now();setReady(true)}}
  catch(err){if(e===epoch.current){setReady(false);setHelp(gpsHelpCode(err))}}
  finally{if(e===epoch.current){lock.current=false;setBusy(false)}}
 }
 function camera(){
  if(!enabled||disabled||lock.current||pending.current||remaining===0)return;
  if(address.gpsProtectionEnabled===true&&(!ready||Date.now()-preparedAt.current>60000)){void prepare();return;}
  file.current?.click();
 }
 async function send(e:number){
  const p=pending.current;if(!p)return;
  setPhase(address.gpsProtectionEnabled===true?"Tikrinama GPS vieta…":"Ruošiama siųsti…");
  let position:LocationFix|null;try{position=await locate()}catch(err){if(e===epoch.current)setHelp(gpsHelpCode(err));return;}
  if(e!==epoch.current)return;
  setPhase("Siunčiama į saugyklą ir tikrinamas įrašas…");
  await onUpload({...p,position});
  if(e===epoch.current){pending.current=null;setHasPending(false);setMessage("Nuotrauka išsaugota.")}
 }
 function failed(e:number,err:unknown){
  if(e!==epoch.current)return;
  const code=err instanceof Error?err.message:"";
  if(code.startsWith("GPS_"))setHelp(gpsHelpCode(code));
  setMessage(pending.current?"Įkėlimas nepatvirtintas. Bandykite dar kartą su ta pačia nuotrauka; nauja kopija nekuriama.":photoPreparationMessage(code));
 }
 async function selected(f:File){
  if(!enabled||disabled||lock.current||pending.current||remaining===0)return;const e=epoch.current;lock.current=true;setBusy(true);setReady(false);setMessage("");
  try{
   setPhase("Nuotrauka optimizuojama į WebP…");
   const image=await processImage(f);if(e!==epoch.current)return;
   pending.current={image,requestId:crypto.randomUUID(),tag};setHasPending(true);
   await send(e);
  }catch(err){failed(e,err)}
  finally{if(e===epoch.current){lock.current=false;setBusy(false)}}
 }
 async function retry(){
  if(!enabled||disabled||lock.current||!pending.current)return;
  const e=epoch.current;lock.current=true;setBusy(true);setHelp(null);setMessage("");
  try{await send(e)}catch(err){failed(e,err)}finally{if(e===epoch.current){lock.current=false;setBusy(false)}}
 }
 if(!enabled)return null;
 return <div className="space-y-3"><label className="block text-sm">Nuotraukos tipas<select className="ml-2 rounded-md border bg-background p-2" value={tag} disabled={busy||disabled||hasPending} onChange={e=>setTag(e.target.value as UploadInput["tag"])}><option value="pries">Prieš</option><option value="po">Po</option><option value="problema">Problema</option></select></label>
 <input ref={file} type="file" accept="image/*" capture="environment" className="hidden" onChange={e=>{const f=e.target.files?.[0];e.target.value="";if(f)void selected(f)}}/>
 <div className="flex flex-wrap gap-2"><Button type="button" className="min-h-11" disabled={busy||disabled||hasPending||remaining===0} onClick={camera}><Camera className="size-4"/>{busy?"Apdorojama…":address.gpsProtectionEnabled===true&&!ready?"Patikrinti GPS":"Fotografuoti"}</Button>
 {hasPending&&<Button type="button" variant="outline" disabled={busy||disabled} onClick={()=>void retry()}><RefreshCw/> Kartoti tą patį įkėlimą</Button>}</div>
 <p className="text-xs text-muted-foreground">Liko vietų: {remaining} iš 15. Į limitą įskaičiuojamos rezervuotos ir šiukšliadėžėje esančios nuotraukos.</p>
 {ready&&address.gpsProtectionEnabled===true&&<p className="text-xs text-primary">GPS patikrintas. Paspauskite „Fotografuoti“.</p>}
 {hasPending&&<p className="text-xs text-muted-foreground">Kol įkėlimas nepatvirtintas, neuždarykite darbo lango. Uždarius nepatvirtintas įrašas gali likti rezervuotas.</p>}
 {busy&&phase&&<p role="status" aria-live="polite" className="text-sm text-primary">{phase}</p>}
 {!busy&&message&&<p role="status" className="text-sm">{message}</p>}
 <GpsHelpDialog code={help} busy={busy} onClose={()=>setHelp(null)} onRetry={()=>void(hasPending?retry():prepare())}/></div>;
}
