import {useEffect,useRef,useState} from "react";
import {Button} from "@/components/ui/button";
import {Camera} from "lucide-react";
import {GpsHelpDialog} from "./GpsHelpDialog";
import {currentLocation,type LocationFix} from "@/lib/location-permission";
import {locationForObject,gpsHelpCode} from "@/lib/object-gps-flow.mjs";
import {checkPosition} from "../../../server/photo-gps-contract.mjs";
import {processImage} from "@/lib/process-image";
import type {CoreAddress,CoreJob} from "@/lib/core-data";
type UploadInput={image:Awaited<ReturnType<typeof processImage>>;position:LocationFix|null;requestId:string;tag:"pries"|"po"|"problema"};
// Candidate only; mount once the media status API confirms schema, R2 binding and role.
export function JobPhotoCaptureCandidate({address,job,role,enabled,onUpload}:{address:CoreAddress;job:CoreJob;role:"admin"|"worker"|"manager";enabled:boolean;onUpload:(data:UploadInput)=>Promise<void>}){
 const [ready,setReady]=useState(false),[busy,setBusy]=useState(false),[help,setHelp]=useState<string|null>(null),[message,setMessage]=useState(""),[tag,setTag]=useState<UploadInput["tag"]>("po");
 const file=useRef<HTMLInputElement>(null),lock=useRef(false),epoch=useRef(0),preparedAt=useRef(0);
 useEffect(()=>{epoch.current++;preparedAt.current=0;setReady(false);setHelp(null);setBusy(false);lock.current=false;return()=>{epoch.current++}},[address.id,address.updatedAt,job.id,job.updatedAt,enabled]);
 const locate=()=>locationForObject(address,currentLocation,p=>checkPosition(address,job,role,p,undefined,new Date().toISOString(),"verify"));
 async function prepare(){
  if(!enabled||lock.current)return;const e=epoch.current;lock.current=true;setBusy(true);setHelp(null);setMessage("");
  try{await locate();if(e===epoch.current){preparedAt.current=Date.now();setReady(true)}}
  catch(err){if(e===epoch.current){setReady(false);setHelp(gpsHelpCode(err))}}
  finally{if(e===epoch.current){lock.current=false;setBusy(false)}}
 }
 function camera(){
  if(!enabled||lock.current)return;
  if(address.gpsProtectionEnabled===true&&(!ready||Date.now()-preparedAt.current>60000)){void prepare();return;}
  file.current?.click();
 }
 async function selected(f:File){
  if(!enabled||lock.current)return;const e=epoch.current;lock.current=true;setBusy(true);setReady(false);setMessage("");
  try{
   const image=await processImage(f);if(e!==epoch.current)return;
   let position:LocationFix|null;try{position=await locate()}catch(err){if(e===epoch.current)setHelp(gpsHelpCode(err));return;}
   if(e!==epoch.current)return;
   await onUpload({image,position,requestId:crypto.randomUUID(),tag});if(e===epoch.current)setMessage("Nuotrauka išsaugota.");
  }catch(err){if(e===epoch.current){const c=err instanceof Error?err.message:"";if(c.startsWith("GPS_"))setHelp(gpsHelpCode(c));else setMessage("Įkėlimas nepatvirtintas. Patikrinkite nuotraukų sąrašą prieš kartodami.")}}
  finally{if(e===epoch.current){lock.current=false;setBusy(false)}}
 }
 if(!enabled)return <p className="text-xs text-muted-foreground">Nuotraukų saugykla dar neaktyvuota.</p>;
 return <div className="space-y-3"><label className="block text-sm">Nuotraukos tipas<select className="ml-2 rounded-md border bg-background p-2" value={tag} disabled={busy} onChange={e=>setTag(e.target.value as UploadInput["tag"])}><option value="pries">Prieš</option><option value="po">Po</option><option value="problema">Problema</option></select></label>
 <input ref={file} type="file" accept="image/*" capture="environment" className="hidden" onChange={e=>{const f=e.target.files?.[0];e.target.value="";if(f)void selected(f)}}/>
 <Button type="button" disabled={busy} onClick={camera}><Camera className="size-4"/>{busy?"Tikrinama…":address.gpsProtectionEnabled===true&&!ready?"Patikrinti GPS":"Fotografuoti"}</Button>
 {ready&&address.gpsProtectionEnabled===true&&<p className="text-xs text-primary">GPS patikrintas. Paspauskite „Fotografuoti“.</p>}
 {message&&<p role="status" className="text-sm">{message}</p>}
 <GpsHelpDialog code={help} busy={busy} onClose={()=>setHelp(null)} onRetry={()=>void prepare()}/></div>;
}
