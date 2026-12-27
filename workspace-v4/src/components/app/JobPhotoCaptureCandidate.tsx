import {SmartSelect} from "@/components/ui/smart-select";
import {JOB_PHOTO_WRITE_LIMIT,JOB_PHOTO_SESSION_LIMIT} from "@/lib/photo-limits.mjs";
import {photoSelection} from "@/lib/photo-location-tags.mjs";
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
type CaptureJob=Pick<CoreJob,"id"|"updatedAt"|"addressId"|"status">&Partial<CoreJob>&{zones?:{areas:("laiptine"|"teritorija")[];entrances:number[]}};
export type UploadInput={image:Awaited<ReturnType<typeof processImage>>;position:LocationFix|null;requestId:string;tag:"pries"|"po"|"problema";area?:"laiptine"|"teritorija";entranceNumber?:number};
export type LocalPhotoDraft={id:string;url:string;tag:UploadInput["tag"];area?:UploadInput["area"];entranceNumber?:number;phase:"queued"|"processing"|"uploading"|"failed";error?:string;retry?:()=>void;dismiss?:()=>void};
type Selection=Pick<UploadInput,"tag"|"area"|"entranceNumber">;
const captureSelections=new Map<string,Selection>();
type Pending={requestId:string;url:string;tag:UploadInput["tag"];area?:UploadInput["area"];entranceNumber?:number;file:File|null;image?:UploadInput["image"];release:()=>void;phase:LocalPhotoDraft["phase"];error?:string};
export function JobPhotoCaptureCandidate({address,job,role,enabled,remaining,maxPhotos=JOB_PHOTO_WRITE_LIMIT,disabled=false,onUpload,onDraft,onDrained,selectionKey,compactCamera:_compactCamera=false}:{address:CaptureAddress;job:CaptureJob;role:"admin"|"worker"|"manager";enabled:boolean;remaining:number;maxPhotos?:number;disabled?:boolean;onUpload:(data:UploadInput)=>Promise<void>;onDraft?:(drafts:LocalPhotoDraft[])=>void;onDrained?:()=>void;selectionKey?:string;compactCamera?:boolean}){
 const [ready,setReady]=useState(false),[preparing,setPreparing]=useState(false),[help,setHelp]=useState<string|null>(null),[message,setMessage]=useState(""),[draftCount,setDraftCount]=useState(0),[sessionCount,setSessionCount]=useState(0);
 const zones=job.zones??{areas:job.type==="abu"?["laiptine","teritorija"]:[],entrances:[]};
 const storedKey=selectionKey?"sa.photo.selection:"+selectionKey:"";
 const [choice,setChoice]=useState<Selection>(()=>photoSelection(zones,storedKey?captureSelections.get(storedKey):null) as Selection);
 const selection=photoSelection(zones,choice) as Selection;
 const pickerSelection=useRef<Selection|null>(null),sessionAccepted=useRef(0);
 function choose(next:Selection){const normalized=photoSelection(zones,next) as Selection;setChoice(normalized);if(storedKey){captureSelections.delete(storedKey);captureSelections.set(storedKey,normalized);if(captureSelections.size>32){const first=captureSelections.keys().next().value;if(first!==undefined)captureSelections.delete(first);}}}
 const file=useRef<HTMLInputElement>(null),preparingRef=useRef(false),epoch=useRef(0),preparedAt=useRef(0),pending=useRef<Pending[]>([]),running=useRef(false),pickerHold=useRef<null|(()=>void)>(null);
 const uncertainSlots=useRef(0);
 const availableSlots=()=>Math.min(JOB_PHOTO_SESSION_LIMIT-sessionAccepted.current,photoSlots(latest.current.remaining-uncertainSlots.current,pending.current));
 const latest=useRef({onUpload,onDraft,onDrained,remaining,disabled});latest.current={onUpload,onDraft,onDrained,remaining,disabled};
 function releasePicker(){pickerHold.current?.();pickerHold.current=null;}
 function dispose(p:Pending){URL.revokeObjectURL(p.url);p.release();}
 function publish(){
  setDraftCount(pending.current.length);
  latest.current.onDraft?.([...pending.current].reverse().map(p=>({id:p.requestId,url:p.url,tag:p.tag,area:p.area,entranceNumber:p.entranceNumber,phase:p.phase,error:p.error,...(p.phase==="failed"?{retry:()=>retry(p),dismiss:()=>dismiss(p)}:{})})));
 }
 function dismiss(p:Pending){if(p.phase!=="failed")return;pending.current=pending.current.filter(x=>x!==p);if(p.image)uncertainSlots.current++;dispose(p);publish();if(!pending.current.length&&!running.current)latest.current.onDrained?.();}
 function retry(p:Pending){if(p.phase!=="failed"||!pending.current.includes(p))return;p.phase="queued";p.error=undefined;publish();void drain();}
 useEffect(()=>{epoch.current++;preparedAt.current=0;setReady(false);setHelp(null);setPreparing(false);preparingRef.current=false;setMessage("");pending.current.forEach(dispose);pending.current=[];uncertainSlots.current=0;running.current=false;publish();return()=>{epoch.current++;pending.current.forEach(dispose);pending.current=[];releasePicker();}},[address.id,address.updatedAt,job.id,job.updatedAt,enabled]);
 useEffect(()=>{const el=file.current;if(!el)return;let timer:ReturnType<typeof setTimeout>;const cancel=()=>releasePicker();const wake=()=>{if(document.visibilityState==="visible"&&pickerHold.current){clearTimeout(timer);timer=setTimeout(releasePicker,1500);}};el.addEventListener("cancel",cancel);window.addEventListener("focus",wake);document.addEventListener("visibilitychange",wake);return()=>{clearTimeout(timer);el.removeEventListener("cancel",cancel);window.removeEventListener("focus",wake);document.removeEventListener("visibilitychange",wake);};},[]);
 useEffect(()=>{if(!pending.current.length&&!latest.current.disabled){uncertainSlots.current=0;}},[remaining,disabled]);
 useEffect(()=>{if(message!=="Nuotrauka išsaugota.")return;const timer=setTimeout(()=>setMessage(""),3000);return()=>clearTimeout(timer)},[message]);
 const locate=()=>locationForObject(address,currentLocation,p=>checkPosition(address,job,role,p,undefined,new Date().toISOString(),"verify"));
 async function prepare(){
  if(!enabled||latest.current.disabled||preparingRef.current||availableSlots()<=0)return;const e=epoch.current,release=holdUpdate();preparingRef.current=true;setPreparing(true);setHelp(null);setMessage("");
  try{await locate();if(e===epoch.current){preparedAt.current=Date.now();setReady(true)}}
  catch(err){if(e===epoch.current){setReady(false);setHelp(gpsHelpCode(err))}}
  finally{release();if(e===epoch.current){preparingRef.current=false;setPreparing(false)}}
 }
 function camera(){
  if(!enabled||latest.current.disabled||preparingRef.current||availableSlots()<=0)return;
  if(address.gpsProtectionEnabled===true&&(!ready||Date.now()-preparedAt.current>60000)){void prepare();return;}
  if(file.current){pickerSelection.current={...selection};releasePicker();pickerHold.current=holdUpdate();try{file.current.click();}catch{releasePicker();}}
 }
 async function drain(){
  if(running.current)return;const e=epoch.current;running.current=true;
  try{for(;;){
   if(e!==epoch.current)return;const p=nextWaiting(pending.current) as Pending|undefined;if(!p)break;
   try{
    if(!p.image){p.phase="processing";publish();await new Promise<void>(resolve=>{if(document.visibilityState==="visible")requestAnimationFrame(()=>setTimeout(resolve,0));else setTimeout(resolve,0)});if(e!==epoch.current)return;if(!p.file)throw Error("PHOTO_DECODE_FAILED");const image=await processImage(p.file);if(e!==epoch.current)return;p.image=image;p.file=null;const old=p.url;p.url=URL.createObjectURL(image.thumb);URL.revokeObjectURL(old);}
    p.phase="uploading";publish();const position=await locate();if(e!==epoch.current)return;
    await latest.current.onUpload({image:p.image,position,requestId:p.requestId,tag:p.tag,...(p.area?{area:p.area}:{}),...(p.entranceNumber!==undefined?{entranceNumber:p.entranceNumber}:{})});
    if(e!==epoch.current)return;pending.current=pending.current.filter(x=>x!==p);dispose(p);publish();setMessage("Nuotrauka išsaugota.");
   }catch(err){if(e!==epoch.current)return;const code=err instanceof Error?err.message:"";p.phase="failed";p.error=p.image?"Įkėlimas nepatvirtintas.":photoPreparationMessage(code);publish();if(code.startsWith("GPS_"))setHelp(gpsHelpCode(err));}
  }}finally{if(e===epoch.current){running.current=false;if(!pending.current.length)latest.current.onDrained?.();}}
 }
 function selected(f:File){
  if(!enabled||latest.current.disabled||availableSlots()<=0)return;
  try{const requestId=crypto.randomUUID(),url=URL.createObjectURL(f),labels=pickerSelection.current??selection;pickerSelection.current=null;pending.current.push({requestId,url,...labels,file:f,release:holdPhoto(),phase:"queued"});sessionAccepted.current++;setSessionCount(sessionAccepted.current);publish();setMessage("");void drain();}
  catch{setMessage("Nuotraukos paruošti nepavyko.");}
 }
 if(!enabled)return null;
 const totalSlots=photoSlots(remaining-uncertainSlots.current,pending.current),slots=Math.max(0,Math.min(totalSlots,JOB_PHOTO_SESSION_LIMIT-sessionCount));
 return <div className="space-y-2">{zones.areas.length>0&&<div className="space-y-1"><p className="text-xs font-medium">Fotografuojama vieta</p><div className="flex flex-wrap gap-1">{zones.areas.includes("laiptine")&&zones.entrances.map(n=><Button key={n} type="button" size="sm" variant={selection.area==="laiptine"&&selection.entranceNumber===n?"default":"outline"} aria-pressed={selection.area==="laiptine"&&selection.entranceNumber===n} disabled={disabled||preparing} onClick={()=>choose({...selection,area:"laiptine",entranceNumber:n})}>{n} laiptinė</Button>)}{zones.areas.includes("laiptine")&&!zones.entrances.length&&<Button type="button" size="sm" variant={selection.area==="laiptine"?"default":"outline"} disabled={disabled||preparing} onClick={()=>choose({...selection,area:"laiptine",entranceNumber:undefined})}>Laiptinė</Button>}{zones.areas.includes("teritorija")&&<Button type="button" size="sm" variant={selection.area==="teritorija"?"default":"outline"} aria-pressed={selection.area==="teritorija"} disabled={disabled||preparing} onClick={()=>choose({...selection,area:"teritorija",entranceNumber:undefined})}>Teritorija</Button>}</div></div>}<div className="grid grid-cols-1 gap-2"><label className="min-w-0 text-xs font-medium">Nuotraukos tipas<SmartSelect className="mt-1 block min-h-11 w-full rounded-md border bg-background px-2 text-sm" value={selection.tag} disabled={disabled||preparing} onChange={e=>choose({...selection,tag:e.target.value as UploadInput["tag"]})}><option value="pries">Prieš</option><option value="po">Po</option><option value="problema">Problema</option></SmartSelect></label>
 <Button type="button" className="min-h-14 w-full min-w-0 gap-3 px-3 py-2 text-base font-semibold" disabled={disabled||preparing||slots===0} onClick={camera} aria-label={preparing?"Tikrinama GPS…":address.gpsProtectionEnabled===true&&!ready?"Patikrinti GPS":"Fotografuoti"} title={preparing?"Tikrinama GPS…":address.gpsProtectionEnabled===true&&!ready?"Patikrinti GPS":"Fotografuoti"}><Camera className="size-6 shrink-0"/><span className="min-w-0 text-left"><span className="block">{preparing?"Tikrinama GPS…":address.gpsProtectionEnabled===true&&!ready?"Patikrinti GPS":"Fotografuoti"}</span><span className="block text-xs font-normal opacity-90">{selection.area==="laiptine"?(selection.entranceNumber?selection.entranceNumber+" laiptinė":"Laiptinė"):selection.area==="teritorija"?"Teritorija":"Objektas"} · {selection.tag==="pries"?"Prieš":selection.tag==="po"?"Po":"Problema"}</span></span></Button></div>
 <input ref={file} type="file" accept="image/*" capture="environment" className="hidden" onChange={e=>{const f=e.target.files?.[0];e.target.value="";if(f)selected(f);releasePicker();}}/>
 <p className="text-xs text-muted-foreground" title="Į limitą įskaičiuojamos rezervuotos ir šiukšliadėžėje esančios nuotraukos.">Liko vietų: {totalSlots} iš {maxPhotos} · Sesija: {sessionCount}/{JOB_PHOTO_SESSION_LIMIT}</p>
 {sessionCount>=JOB_PHOTO_SESSION_LIMIT&&totalSlots>0&&<Button type="button" variant="outline" disabled={draftCount>0||disabled} onClick={()=>{sessionAccepted.current=0;setSessionCount(0)}}>Pradėti kitą fotografavimo sesiją</Button>}
 {ready&&address.gpsProtectionEnabled===true&&<p className="text-xs text-primary">GPS patikrintas. Fotografuokite.</p>}
 {draftCount>0&&<p className="text-xs text-muted-foreground">Neuždarykite darbo, kol eilė nebaigta.</p>}
 {draftCount===0&&message&&<p role="status" className="text-sm">{message}</p>}
 <GpsHelpDialog code={help} busy={preparing} onClose={()=>setHelp(null)} onRetry={()=>void prepare()}/></div>;
}
