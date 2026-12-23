import {useEffect,useRef,useState,type ReactNode} from "react";
import {Button} from "@/components/ui/button";
import {EntranceCompletionPicker} from "./EntranceCompletionPicker";
import {usePendingPhotos} from "@/lib/photo-pending";
import {pendingPhotos,holdUpdate} from "@/lib/pwa-update-contract.mjs";
import {currentLocation} from "@/lib/location-permission";
import {GPS_HELP,gpsHelpCode} from "@/lib/object-gps-flow.mjs";
import {useRouteToast} from "@/lib/route-toast";
type CompletionResult={id:string;status:"atlikta";updatedAt:string;completedAt:string};
type ActionProps={complete:()=>void;disabled:boolean;busy:boolean;needsGps:boolean};
export function WorkerCompletion({item,refresh,onCompleted,gpsRequired=false,renderAction,blocked=false}:{item:any;refresh:(confirmed?:CompletionResult,expectedUpdatedAt?:string)=>boolean;onCompleted?:()=>void;gpsRequired?:boolean;renderAction?:(action:ActionProps)=>ReactNode;blocked?:boolean}){
 const numbers:number[]=["laiptine","abu"].includes(item.type)&&Array.isArray(item.assignedEntrances)?item.assignedEntrances.map((r:any)=>r.number):["laiptine","abu"].includes(item.type)&&Array.isArray(item.entranceNumbers)?item.entranceNumbers:[];
 const [completed,setCompleted]=useState<number[]>(()=>[...numbers]);
 const combined=item.type==="abu"&&numbers.length>0,[territory,setTerritory]=useState(true),noWork=numbers.length>0&&!completed.length&&(!combined||!territory);
 const [busy,setBusy]=useState(false),[gps,setGps]=useState(false),[uncertain,setUncertain]=useState(false),[error,setError]=useState("");const needsGps=gpsRequired||gps;const lock=useRef(false),controller=useRef<AbortController|null>(null),pending=usePendingPhotos(),toast=useRouteToast();
 useEffect(()=>()=>controller.current?.abort(),[]);
 async function complete(){
  if(lock.current||pendingPhotos()||uncertain||blocked||item.status!=="laukia"||noWork)return;
  lock.current=true;setBusy(true);setError("");const release=holdUpdate(),c=new AbortController();controller.current=c;let attempted=false,timer:ReturnType<typeof setTimeout>|undefined;
  try{
   if(pendingPhotos()){setError("Palaukite, kol nuotraukos bus išsaugotos.");return;}
   const position=needsGps?await currentLocation():null;if(c.signal.aborted)return;if(pendingPhotos()){setError("Palaukite, kol nuotraukos bus išsaugotos.");return;}
   timer=setTimeout(()=>c.abort(),20000);attempted=true;
   const r=await fetch("/api/workspace/complete-job",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({jobId:item.id,addressId:item.addressId,expectedUpdatedAt:item.updatedAt,position,...(numbers.length?{completedEntranceNumbers:completed,...(combined?{territoryCompleted:territory}:{})}:{})}),signal:c.signal,credentials:"same-origin",cache:"no-store",redirect:"error",referrerPolicy:"strict-origin"});
   if(r.status===401){location.replace("/");return;}
   const v=await r.json();if(r.status===403&&v?.ok===false){const message=v.code==="ORIGIN_DENIED"?"Serveris atmetė prisijungimo adresą. Iš naujo atidarykite programėlę.":"Neturite teisės užbaigti šio darbo.";setError(message);toast.error(message);return;}
   if(r.status===409&&v?.ok===false){
    let message:string;
    if(v.code==="GPS_POSITION_INVALID"){setGps(true);message="Šiam objektui būtina GPS patikra.";}
    else if(v.code==="JOB_OWN_PHOTO_REQUIRED")message="Prieš užbaigdami įkelkite bent vieną savo nuotrauką.";
    else if(v.code==="GPS_OUTSIDE_RADIUS"||v.code==="GPS_ACCURACY_LOW"||v.code==="GPS_OBJECT_PIN_REQUIRED"){setGps(true);message=GPS_HELP[gpsHelpCode(v.code)];}
    else{const code=typeof v.code==="string"&&/^[A-Z_]{1,70}$/.test(v.code)?" ("+v.code+")":"";message="Darbo užbaigimas atmestas"+code+". Atnaujinkite duomenis.";setUncertain(true);}
    setError(message);toast.error(message);return;
   }
   if([400,404].includes(r.status)&&v?.ok===false){const code=typeof v.code==="string"&&/^[A-Z_]{1,70}$/.test(v.code)?" ("+v.code+")":"";const message="Darbo užbaigimas atmestas"+code+". Patikrinkite duomenis.";setError(message);toast.error(message);if(r.status===404)setUncertain(true);return;}
   if(!r.ok||v?.ok!==true||v.item?.id!==item.id||v.item.status!=="atlikta"||typeof v.item.updatedAt!=="string"||v.item.updatedAt===item.updatedAt||v.item.completedAt!==v.item.updatedAt)throw Error("UNCONFIRMED");
   // The server already confirmed the write; never submit it again while waiting for readback.
   setUncertain(true);setError("Darbas užbaigtas. Atnaujinama būsena; jei ji nepasikeis, atnaujinkite darbą.");
   toast.completion("Darbas atliktas.");if(refresh(v.item,item.updatedAt))onCompleted?.();
  }catch(e){if(!c.signal.aborted||attempted){setUncertain(attempted);const message=attempted?"Rezultatas nepatvirtintas. Prieš kartodami atnaujinkite darbą.":e instanceof Error?e.message:"GPS patikra nepavyko.";setError(message);toast.error(message);}}
  finally{clearTimeout(timer);release();lock.current=false;if(!c.signal.aborted)setBusy(false);else if(attempted)setBusy(false);}
 }
 if(item.status!=="laukia")return null;
 const disabled=busy||pending>0||uncertain||noWork||blocked;
 const feedback=<>{pending>0&&<p className="text-sm">Palaukite, kol nuotraukos bus išsaugotos.</p>}{error&&<p role="alert" className="text-sm">{error}</p>}{uncertain&&<Button type="button" variant="outline" onClick={()=>refresh()}>Atnaujinti darbą</Button>}</>;
 if(renderAction)return <>{renderAction({complete:()=>void complete(),disabled,busy,needsGps})}{feedback}</>;
 return <div className="space-y-2 border-t pt-3">{numbers.length>0&&<EntranceCompletionPicker numbers={numbers} selected={completed} onChange={setCompleted} disabled={busy||uncertain}/>} {combined&&<label className="flex items-center gap-2 rounded border p-3 text-sm"><input type="checkbox" className="size-5 accent-primary" checked={territory} disabled={busy||uncertain} onChange={e=>setTerritory(e.target.checked)}/>Teritorija išvalyta</label>}<Button type="button" className="min-h-11 w-full" disabled={disabled} onClick={()=>void complete()}>{busy?"Tikrinama…":needsGps?"Patikrinti GPS ir užbaigti":"Pažymėti atliktu"}</Button>{feedback}</div>;
}
