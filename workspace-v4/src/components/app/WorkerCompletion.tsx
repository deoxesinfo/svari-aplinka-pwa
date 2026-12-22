import {useAppConfirm} from "@/components/app/AppConfirmProvider";
import {useEffect,useRef,useState} from "react";
import {Button} from "@/components/ui/button";
import {EntranceCompletionPicker} from "./EntranceCompletionPicker";
import {usePendingPhotos} from "@/lib/photo-pending";
import {pendingPhotos,holdUpdate} from "@/lib/pwa-update-contract.mjs";
import {currentLocation} from "@/lib/location-permission";
import {GPS_HELP,gpsHelpCode} from "@/lib/object-gps-flow.mjs";
import {useRouteToast} from "@/lib/route-toast";
export function WorkerCompletion({item,refresh,gpsRequired=false}:{item:any;refresh:()=>void;gpsRequired?:boolean}){
 const ask=useAppConfirm();
 const numbers:number[]=["laiptine","abu"].includes(item.type)&&Array.isArray(item.assignedEntrances)?item.assignedEntrances.map((r:any)=>r.number):["laiptine","abu"].includes(item.type)&&Array.isArray(item.entranceNumbers)?item.entranceNumbers:[];
 const [completed,setCompleted]=useState<number[]>(()=>[...numbers]);
 const combined=item.type==="abu"&&numbers.length>0,[territory,setTerritory]=useState(true),partial=numbers.length>0&&(completed.length<numbers.length||combined&&!territory),noWork=numbers.length>0&&!completed.length&&(!combined||!territory);
 const [busy,setBusy]=useState(false),[gps,setGps]=useState(false),[uncertain,setUncertain]=useState(false),[error,setError]=useState("");const needsGps=gpsRequired||gps;const lock=useRef(false),controller=useRef<AbortController|null>(null),pending=usePendingPhotos(),toast=useRouteToast();
 useEffect(()=>()=>controller.current?.abort(),[]);
 async function complete(){
  if(lock.current||pendingPhotos()||uncertain||item.status!=="laukia"||noWork)return;
  if(!(await ask({title:partial?"Užbaigti dalinai atliktą darbą?":"Pažymėti šį darbą atliktu?",confirmLabel:"Patvirtinti atlikimą"})))return;
  lock.current=true;setBusy(true);setError("");const release=holdUpdate(),c=new AbortController();controller.current=c;let attempted=false,timer:ReturnType<typeof setTimeout>|undefined;
  try{
   const position=needsGps?await currentLocation():null;if(c.signal.aborted||pendingPhotos())return;
   timer=setTimeout(()=>c.abort(),20000);attempted=true;
   const r=await fetch("/api/workspace/complete-job",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({jobId:item.id,addressId:item.addressId,expectedUpdatedAt:item.updatedAt,position,...(numbers.length?{completedEntranceNumbers:completed,...(combined?{territoryCompleted:territory}:{})}:{})}),signal:c.signal,credentials:"same-origin",cache:"no-store",redirect:"error",referrerPolicy:"no-referrer"});
   if(r.status===401){location.replace("/");return;}
   const v=await r.json();if(r.status===409&&v?.ok===false){if(v.code==="GPS_POSITION_INVALID"){setGps(true);setError("Šiam objektui būtina GPS patikra.");}else if(v.code==="JOB_OWN_PHOTO_REQUIRED"){setError("Prieš užbaigdami įkelkite bent vieną savo nuotrauką.");}else if(v.code==="GPS_OUTSIDE_RADIUS"||v.code==="GPS_ACCURACY_LOW"||v.code==="GPS_OBJECT_PIN_REQUIRED"){setGps(true);setError(GPS_HELP[gpsHelpCode(v.code)]);}else{setError("Darbo užbaigimas atmestas. Atnaujinkite duomenis.");setUncertain(true);}return;}
   if(!r.ok||v?.ok!==true||v.item?.id!==item.id||v.item.status!=="atlikta"||typeof v.item.updatedAt!=="string"||v.item.updatedAt===item.updatedAt||v.item.completedAt!==v.item.updatedAt)throw Error("UNCONFIRMED");
   // The server already confirmed the write; never submit it again while waiting for readback.
   setUncertain(true);setError("Darbas užbaigtas. Atnaujinama būsena; jei ji nepasikeis, atnaujinkite darbą.");
   toast.success("Darbas užbaigtas");refresh();
  }catch(e){if(!c.signal.aborted||attempted){setUncertain(attempted);setError(attempted?"Rezultatas nepatvirtintas. Prieš kartodami atnaujinkite darbą.":e instanceof Error?e.message:"GPS patikra nepavyko.");}}
  finally{clearTimeout(timer);release();lock.current=false;if(!c.signal.aborted)setBusy(false);else if(attempted)setBusy(false);}
 }
 if(item.status!=="laukia")return null;
 return <div className="space-y-2 border-t pt-3">{numbers.length>0&&<EntranceCompletionPicker numbers={numbers} selected={completed} onChange={setCompleted} disabled={busy||uncertain}/>} {combined&&<label className="flex items-center gap-2 rounded border p-3 text-sm"><input type="checkbox" className="size-5 accent-primary" checked={territory} disabled={busy||uncertain} onChange={e=>setTerritory(e.target.checked)}/>Teritorija išvalyta</label>}<Button className="min-h-11 w-full" disabled={busy||pending>0||uncertain||noWork} onClick={()=>void complete()}>{busy?"Tikrinama…":needsGps?"Patikrinti GPS ir užbaigti":"Pažymėti atliktu"}</Button>{pending>0&&<p className="text-sm">Palaukite, kol nuotraukos bus išsaugotos.</p>}{error&&<p role="alert" className="text-sm">{error}</p>}{uncertain&&<Button variant="outline" onClick={refresh}>Atnaujinti darbą</Button>}</div>;
}
