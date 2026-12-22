import {JOB_PHOTO_WRITE_LIMIT} from "@/lib/photo-limits.mjs";
import {useEffect,useRef,useState} from "react";
import {Button} from "@/components/ui/button";
import {Camera} from "lucide-react";
import {holdUpdate,holdPhoto} from "@/lib/pwa-update-contract.mjs";
import {nextWaiting,photoSlots} from "@/lib/photo-queue-contract.mjs";
import {GpsHelpDialog} from "./GpsHelpDialog";
import {currentLocation,type LocationFix} from "@/lib/location-permission";
import {locationForObject,gpsHelpCode} from "@/lib/object-gps-flow.mjs";
import {checkPosition} from "../../../server/photo-gps-contract.mjs";
import {processImage} from "@/lib/process-image";
import {photoPreparationMessage} from "@/lib/photo-browser-codec.mjs";
import type {CoreAddress,CoreJob} from "@/lib/core-data";
type CaptureAddress=Pick<CoreAddress,"id"|"updatedAt"|"gpsProtectionEnabled">&Partial<CoreAddress>;
type CaptureJob=Pick<CoreJob,"id"|"updatedAt"|"addressId"|"status">&Partial<CoreJob>;
export type UploadInput={image:Awaited<ReturnType<typeof processImage>>;position:LocationFix|null;requestId:string;tag:"pries"|"po"|"problema";area?:"laiptine"|"teritorija"};
export type LocalPhotoDraft={id:string;url:string;tag:UploadInput["tag"];area?:UploadInput["area"];phase:"queued"|"processing"|"uploading"|"failed";error?:string;retry?:()=>void;dismiss?:()=>void};
type Pending={requestId:string;url:string;tag:UploadInput["tag"];area?:UploadInput["area"];file:File|null;image?:UploadInput["image"];release:()=>void;phase:LocalPhotoDraft["phase"];error?:string};
export function JobPhotoCaptureCandidate({address,job,role,enabled,remaining,maxPhotos=JOB_PHOTO_WRITE_LIMIT,disabled=false,onUpload,onDraft,onDrained}:{address:CaptureAddress;job:CaptureJob;role:"admin"|"worker"|"manager";enabled:boolean;remaining:number;maxPhotos?:number;disabled?:boolean;onUpload:(data:UploadInput)=>Promise<void>;onDraft?:(drafts:LocalPhotoDraft[])=>void;onDrained?:()=>void}){
 const [ready,setReady]=useState(false),[preparing,setPreparing]=useState(false),[help,setHelp]=useState<string|null>(null),[message,setMessage]=useState(""),[tag,setTag]=useState<UploadInput["tag"]>("po"),[draftCount,setDraftCount]=useState(0),[area,setArea]=useState<"laiptine"|"teritorija">("laiptine");
 const file=useRef<HTMLInputElement>(null),preparingRef=useRef(false),epoch=useRef(0),preparedAt=useRef(0),pending=useRef<Pending[]>([]),running=useRef(false),pickerHold=useRef<null|(()=>void)>(null);
 const uncertainSlots=useRef(0);
 const latest=useRef({onUpload,onDraft,onDrained,remaining,disabled});latest.current={onUpload,onDraft,onDrained,remaining,disabled};
 function releasePicker(){pickerHold.current?.();pickerHold.current=null;}
 function dispose(p:Pending){URL.revokeObjectURL(p.url);p.release();}
 function publish(){
  setDraftCount(pending.current.length);
  latest.current.onDraft?.([...pending.current].reverse().map(p=>({id:p.requestId,url:p.url,tag:p.tag,area:p.area,phase:p.phase,error:p.error,...(p.phase==="failed"?{retry:()=>retry(p),dismiss:()=>dismiss(p)}:{})})));
 }
 function dismiss(p:Pending){if(p.phase!=="failed")return;pending.current=pending.current.filter(x=>x!==p);if(p.image)uncertainSlots.current++;dispose(p);publish();if(!pending.current.length&&!running.current)latest.current.onDrained?.();}
 function retry(p:Pending){if(p.phase!=="failed"||!pending.current.includes(p))return;p.phase="queued";p.error=undefined;publish();void drain();}
 useEffect(()=>{epoch.current++;preparedAt.current=0;setReady(false);setHelp(null);setPreparing(false);preparingRef.current=false;setMessage("");pending.current.forEach(dispose);pending.current=[];uncertainSlots.current=0;running.current=false;publish();return()=>{epoch.current++;pending.current.forEach(dispose);pending.current=[];releasePicker();}},[address.id,address.updatedAt,job.id,job.updatedAt,enabled]);
 useEffect(()=>{const el=file.current;if(!el)return;let timer:ReturnType<typeof setTimeout>;const cancel=()=>releasePicker();const wake=()=>{if(document.visibilityState==="visible"&&pickerHold.current){clearTimeout(timer);timer=setTimeout(releasePicker,1500);}};el.addEventListener("cancel",cancel);window.addEventListener("focus",wake);document.addEventListener("visibilitychange",wake);return()=>{clearTimeout(timer);el.removeEventListener("cancel",cancel);window.removeEventListener("focus",wake);document.removeEventListener("visibilitychange",wake);};},[]);
 useEffect(()=>{if(!pending.current.length&&!latest.current.disabled){uncertainSlots.current=0;}},[remaining,disabled]);
 useEffect(()=>{if(message!=="Nuotrauka išsaugota.")return;const timer=setTimeout(()=>setMessage(""),3000);return()=>clearTimeout(timer)},[message]);
 const locate=()=>locationForObject(address,currentLocation,p=>checkPosition(address,job,role,p,undefined,new Date().toISOString(),"verify"));
 async function prepare(){
  if(!enabled||latest.current.disabled||preparingRef.current||photoSlots(latest.current.remaining-uncertainSlots.current,pending.current)===0)return;const e=epoch.current,release=holdUpdate();preparingRef.current=true;setPreparing(true);setHelp(null);setMessage("");
  try{await locate();if(e===epoch.current){preparedAt.current=Date.now();setReady(true)}}
  catch(err){if(e===epoch.current){setReady(false);setHelp(gpsHelpCode(err))}}
  finally{release();if(e===epoch.current){preparingRef.current=false;setPreparing(false)}}
 }
 function camera(){
  if(!enabled||latest.current.disabled||preparingRef.current||photoSlots(latest.current.remaining-uncertainSlots.current,pending.current)===0)return;
  if(address.gpsProtectionEnabled===true&&(!ready||Date.now()-preparedAt.current>60000)){void prepare();return;}
  if(file.current){releasePicker();pickerHold.current=holdUpdate();try{file.current.click();}catch{releasePicker();}}
 }
 async function drain(){
  if(running.current)return;const e=epoch.current;running.current=true;
  try{for(;;){
   if(e!==epoch.current)return;const p=nextWaiting(pending.current) as Pending|undefined;if(!p)break;
   try{
    if(!p.image){p.phase="processing";publish();await new Promise<void>(resolve=>{if(document.visibilityState==="visible")requestAnimationFrame(()=>setTimeout(resolve,0));else setTimeout(resolve,0)});if(e!==epoch.current)return;if(!p.file)throw Error("PHOTO_DECODE_FAILED");const image=await processImage(p.file);if(e!==epoch.current)return;p.image=image;p.file=null;const old=p.url;p.url=URL.createObjectURL(image.thumb);URL.revokeObjectURL(old);}
    p.phase="uploading";publish();const position=await locate();if(e!==epoch.current)return;
    await latest.current.onUpload({image:p.image,position,requestId:p.requestId,tag:p.tag,...(p.area?{area:p.area}:{})});
    if(e!==epoch.current)return;pending.current=pending.current.filter(x=>x!==p);dispose(p);publish();setMessage("Nuotrauka išsaugota.");
   }catch(err){if(e!==epoch.current)return;const code=err instanceof Error?err.message:"";p.phase="failed";p.error=p.image?"Įkėlimas nepatvirtintas.":photoPreparationMessage(code);publish();if(code.startsWith("GPS_"))setHelp(gpsHelpCode(err));}
  }}finally{if(e===epoch.current){running.current=false;if(!pending.current.length)latest.current.onDrained?.();}}
 }
 function selected(f:File){
  if(!enabled||latest.current.disabled||photoSlots(latest.current.remaining-uncertainSlots.current,pending.current)===0)return;
  try{const requestId=crypto.randomUUID(),url=URL.createObjectURL(f);pending.current.push({requestId,url,tag,...(job.type==="abu"?{area}:{}),file:f,release:holdPhoto(),phase:"queued"});publish();setMessage("");void drain();}
  catch{setMessage("Nuotraukos paruošti nepavyko.");}
 }
 if(!enabled)return null;
 const slots=photoSlots(remaining-uncertainSlots.current,pending.current);
 return <div className="space-y-2">{job.type==="abu"&&<label className="block text-xs font-medium">Fotografuojama zona<select className="mt-1 block min-h-11 w-full rounded-md border bg-background px-2 text-sm" value={area} disabled={disabled||preparing} onChange={e=>setArea(e.target.value as "laiptine"|"teritorija")}><option value="laiptine">Laiptinė</option><option value="teritorija">Teritorija</option></select></label>}<div className="grid grid-cols-2 items-end gap-2"><label className="min-w-0 text-xs font-medium">Nuotraukos tipas<select className="mt-1 block min-h-11 w-full rounded-md border bg-background px-2 text-sm" value={tag} disabled={disabled||preparing} onChange={e=>setTag(e.target.value as UploadInput["tag"])}><option value="pries">Prieš</option><option value="po">Po</option><option value="problema">Problema</option></select></label>
 <Button type="button" className="min-h-11 min-w-0 px-2 text-xs sm:text-sm" disabled={disabled||preparing||slots===0} onClick={camera}><Camera className="size-4 shrink-0"/>{preparing?"Tikrinama GPS…":address.gpsProtectionEnabled===true&&!ready?"Patikrinti GPS":"Fotografuoti"}</Button></div>
 <input ref={file} type="file" accept="image/*" capture="environment" className="hidden" onChange={e=>{const f=e.target.files?.[0];e.target.value="";if(f)selected(f);releasePicker();}}/>
 <p className="text-xs text-muted-foreground" title="Į limitą įskaičiuojamos rezervuotos ir šiukšliadėžėje esančios nuotraukos.">Liko vietų: {slots} iš {maxPhotos}</p>
 {ready&&address.gpsProtectionEnabled===true&&<p className="text-xs text-primary">GPS patikrintas. Fotografuokite.</p>}
 {draftCount>0&&<p className="text-xs text-muted-foreground">Neuždarykite darbo, kol eilė nebaigta.</p>}
 {draftCount===0&&message&&<p role="status" className="text-sm">{message}</p>}
 <GpsHelpDialog code={help} busy={preparing} onClose={()=>setHelp(null)} onRetry={()=>void prepare()}/></div>;
}
