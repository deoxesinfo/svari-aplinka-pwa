import {useEffect,useRef,useState} from "react";
import {Button} from "@/components/ui/button";
import {notificationRoute} from "@/lib/notification-navigation.mjs";
import {pendingPhotos,updateHeld} from "@/lib/pwa-update-contract.mjs";
import {useWorkspace} from "@/lib/workspace";
// A notification never overrides an active save, upload or open edit form.
export function NotificationNavigation(){
 const {session}=useWorkspace();
 const [queued,setQueued]=useState<string|null>(null),pending=useRef<string|null>(null);
 useEffect(()=>{
  pending.current=null;setQueued(null);
  const blocked=()=>pendingPhotos()>0||updateHeld()||Boolean(document.querySelector('[role="dialog"],[aria-modal="true"]'));
  const go=()=>{
   const route=pending.current;if(!route||blocked())return;
   pending.current=null;setQueued(null);
   if(location.hash!=="#"+route)location.hash=route;
   window.dispatchEvent(new CustomEvent("sa-notification-open",{detail:route}));
  };
  const receive=(e:MessageEvent)=>{
   if(e.source!==navigator.serviceWorker.controller||e.data?.type!=="SA_NOTIFICATION_NAVIGATE")return;
   const route=notificationRoute(e.data.path);if(!route)return;
   pending.current=route;setQueued(route);e.ports[0]?.postMessage("SA_NOTIFICATION_ACCEPTED");go();
  };
  navigator.serviceWorker?.addEventListener("message",receive);
  const wake=()=>{if(document.visibilityState==="visible")go();};
  window.addEventListener("focus",wake);document.addEventListener("visibilitychange",wake);
  return()=>{pending.current=null;navigator.serviceWorker?.removeEventListener("message",receive);window.removeEventListener("focus",wake);document.removeEventListener("visibilitychange",wake)};
 },[session.user.id]);
 if(!queued)return null;
 return <div role="status" className="mb-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-card p-3 text-sm"><span>Pranešimas gautas. Užbaikite atidarytą veiksmą.</span><Button type="button" size="sm" onClick={()=>{if(pendingPhotos()||updateHeld()||document.querySelector('[role="dialog"],[aria-modal="true"]'))return;const route=pending.current;if(!route)return;pending.current=null;setQueued(null);if(location.hash!=="#"+route)location.hash=route;window.dispatchEvent(new CustomEvent("sa-notification-open",{detail:route}));}}>Atidaryti pranešimą</Button></div>;
}
