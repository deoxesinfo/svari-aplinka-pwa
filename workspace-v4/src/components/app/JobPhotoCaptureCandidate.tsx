import {useEffect,useRef,useState} from "react";
import {Button} from "@/components/ui/button";
import {Camera} from "lucide-react";
import {holdUpdate} from "@/lib/pwa-update-contract.mjs";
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
export type LocalPhotoDraft={id:string;url:string;tag:UploadInput["tag"];phase:"processing"|"uploading"|"failed";error?:string;retry?:()=>void};
type Pending={requestId:string;url:string;tag:UploadInput["tag"];file:File|null;image?:UploadInput["image"];release:()=>void};
// Keep exact bytes and request ID on a retry while mounted. No automatic replay.
export function JobPhotoCaptureCandidate({address,job,role,enabled,remaining,disabled=false,onUpload,onDraft}:{address:CaptureAddress;job:CaptureJob;role:"admin"|"worker"|"manager";enabled:boolean;remaining:number;disabled?:boolean;onUpload:(data:UploadInput)=>Promise<void>;onDraft?:(draft:LocalPhotoDraft|null)=>void}){
 const [ready,setReady]=useState(false),[busy,setBusy]=useState(false),[help,setHelp]=useState<string|null>(null),[message,setMessage]=useState(""),[tag,setTag]=useState<UploadInput["tag"]>("po"),[hasPending,setHasPending]=useState(false);
 const file=useRef<HTMLInputElement>(null),lock=useRef(false),epoch=useRef(0),preparedAt=useRef(0),pending=useRef<Pending|null>(null),draftCallback=useRef(onDraft),pickerHold=useRef<null|(()=>void)>(null);
 function releasePicker(){pickerHold.current?.();pickerHold.current=null;}
 draftCallback.current=onDraft;
 function dispose(){const p=pending.current;pending.current=null;if(p){URL.revokeObjectURL(p.url);p.release();}}
 function show(p:Pending,phase:LocalPhotoDraft["phase"],error?:string){draftCallback.current?.({id:p.requestId,url:p.url,tag:p.tag,phase,...(error?{error}:{}),...(phase==="failed"?{retry:()=>void retry()}: {})});}
 useEffect(()=>{epoch.current++;preparedAt.current=0;setReady(false);setHelp(null);setBusy(false);lock.current=false;dispose();setHasPending(false);setMessage("");draftCallback.current?.(null);return()=>{epoch.current++;dispose();releasePicker();}},[address.id,address.updatedAt,job.id,job.updatedAt,enabled]);
 useEffect(()=>{const el=file.current;if(!el)return;let timer:ReturnType<typeof setTimeout>;const cancel=()=>releasePicker();const wake=()=>{if(document.visibilityState==="visible"&&pickerHold.current){clearTimeout(timer);timer=setTimeout(releasePicker,1500);}};el.addEventListener("cancel",cancel);window.addEventListener("focus",wake);document.addEventListener("visibilitychange",wake);return()=>{clearTimeout(timer);el.removeEventListener("cancel",cancel);window.removeEventListener("focus",wake);document.removeEventListener("visibilitychange",wake);};},[]);
 useEffect(()=>{if(message!=="Nuotrauka išsaugota.")return;const timer=setTimeout(()=>setMessage(""),3000);return()=>clearTimeout(timer)},[message]);
 const locate=()=>locationForObject(address,currentLocation,p=>checkPosition(address,job,role,p,undefined,new Date().toISOString(),"verify"));
 async function prepare(){
  if(!enabled||disabled||lock.current||hasPending||remaining===0)return;const e=epoch.current;const release=holdUpdate();lock.current=true;setBusy(true);setHelp(null);setMessage("");
  try{await locate();if(e===epoch.current){preparedAt.current=Date.now();setReady(true)}}
  catch(err){if(e===epoch.current){setReady(false);setHelp(gpsHelpCode(err))}}
  finally{release();if(e===epoch.current){lock.current=false;setBusy(false)}}
 }
 function camera(){
  if(!enabled||disabled||lock.current||pending.current||remaining===0)return;
  if(address.gpsProtectionEnabled===true&&(!ready||Date.now()-preparedAt.current>60000)){void prepare();return;}
  if(file.current){releasePicker();pickerHold.current=holdUpdate();try{file.current.click();}catch{releasePicker();}}
 }
 async function send(e:number){
  const p=pending.current;if(!p)return;
  if(!p.image){show(p,"processing");if(!p.file)throw Error("PHOTO_DECODE_FAILED");const image=await processImage(p.file);if(e!==epoch.current||pending.current!==p)return;p.image=image;p.file=null;const old=p.url;p.url=URL.createObjectURL(image.thumb);URL.revokeObjectURL(old);}
  show(p,"uploading");
  const position=await locate();if(e!==epoch.current||pending.current!==p)return;
  await onUpload({image:p.image,position,requestId:p.requestId,tag:p.tag});
  if(e===epoch.current&&pending.current===p){draftCallback.current?.(null);dispose();setHasPending(false);setMessage("Nuotrauka išsaugota.")}
 }
 function failed(e:number,err:unknown){
  if(e!==epoch.current)return;
  const code=err instanceof Error?err.message:"",p=pending.current;
  if(code.startsWith("GPS_"))setHelp(gpsHelpCode(code));
  const msg=p?.image?"Įkėlimas nepatvirtintas.":photoPreparationMessage(code);
  if(p)show(p,"failed",msg);else setMessage(msg);
 }
 async function selected(f:File){
  if(!enabled||disabled||lock.current||pending.current||remaining===0)return;const e=epoch.current;lock.current=true;setBusy(true);setReady(false);setMessage("");setHelp(null);
  try{
   const requestId=crypto.randomUUID(),url=URL.createObjectURL(f);
   const p={requestId,url,tag,file:f,release:holdUpdate()};pending.current=p;setHasPending(true);show(p,"processing");
   // Yield to painting before encoding. Original stays ephemeral, never uploaded or persisted.
   await new Promise<void>(resolve=>{if(document.visibilityState==="visible")requestAnimationFrame(()=>setTimeout(resolve,0));else setTimeout(resolve,0)});if(e!==epoch.current||pending.current!==p)return;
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
 return <div className="space-y-2"><div className="grid grid-cols-2 items-end gap-2"><label className="min-w-0 text-xs font-medium">Nuotraukos tipas<select className="mt-1 block min-h-11 w-full rounded-md border bg-background px-2 text-sm" value={tag} disabled={busy||disabled||hasPending} onChange={e=>setTag(e.target.value as UploadInput["tag"])}><option value="pries">Prieš</option><option value="po">Po</option><option value="problema">Problema</option></select></label>
 <Button type="button" className="min-h-11 min-w-0 px-2 text-xs sm:text-sm" disabled={busy||disabled||hasPending||remaining===0} onClick={camera}><Camera className="size-4 shrink-0"/>{busy?"Apdorojama…":address.gpsProtectionEnabled===true&&!ready?"Patikrinti GPS":"Fotografuoti"}</Button></div>
 <input ref={file} type="file" accept="image/*" capture="environment" className="hidden" onChange={e=>{const f=e.target.files?.[0];e.target.value="";if(f)void selected(f);releasePicker();}}/>
 <p className="text-xs text-muted-foreground" title="Į limitą įskaičiuojamos rezervuotos ir šiukšliadėžėje esančios nuotraukos.">Liko vietų: {remaining} iš 15</p>
 {ready&&address.gpsProtectionEnabled===true&&<p className="text-xs text-primary">GPS patikrintas. Fotografuokite.</p>}
 {hasPending&&<p className="text-xs text-muted-foreground">Neuždarykite darbo, kol įkėlimas nepatvirtintas.</p>}
 {!busy&&message&&<p role="status" className="text-sm">{message}</p>}
 <GpsHelpDialog code={help} busy={busy} onClose={()=>setHelp(null)} onRetry={()=>void(hasPending?retry():prepare())}/></div>;
}
