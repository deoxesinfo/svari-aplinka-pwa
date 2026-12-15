import {LoadingIndicator} from "@/components/app/LoadingIndicator";
import {useCallback,useEffect,useRef,useState,type TouchEvent} from "react";
import {Check,Clock3,Trash2,Undo2,Inbox} from "lucide-react";
import {Button} from "@/components/ui/button";
import {holdUpdate} from "@/lib/pwa-update-contract.mjs";
import {VisibleMessageRead} from "./VisibleMessageRead";
import {MessageThread} from "./MessageThread";
import {answerLabels,answerLabel,isQuickKind} from "@/lib/quick-replies.mjs";
import {Confirm} from "@/components/app/ui-bits";
import {useWorkspace} from "@/lib/workspace";
import {useSessionRouteMemory} from "@/lib/core-data";
import {canEdit,useSAAccess} from "@/lib/sa-access";
import {acknowledgeStaffMessage,answerQuickMessage,hideStaffMessage,listStaffInbox,listStaffParticipants,purgeReceivedStaffMessages,type InboxMessage} from "@/lib/staff-messages";

export function StaffInbox({targetMessageId,view="gauti",onBusyChange}:{targetMessageId?:string;view?:"gauti"|"trash";onBusyChange?:(busy:boolean)=>void}={}){
 const {session}=useWorkspace();const org=session.organization.id;
 useSAAccess();
 const canModify=canEdit("messages"),memory=useSessionRouteMemory(),scopeKey=org+":"+session.user.id+":"+view,memoryKey="inbox:"+view;
 const [initial]=useState(()=>memory.get(memoryKey)?.value as {items:InboxMessage[];names:[string,string][]}|undefined);
 const [rawItems,setItems]=useState<InboxMessage[]>(initial?.items??[]),[loaded,setLoaded]=useState(!!initial);
 const [loadedScope,setLoadedScope]=useState(initial?scopeKey:""),[confirmedScope,setConfirmedScope]=useState("");
 const loadEpoch=useRef(0),inFlight=useRef<Promise<void>|null>(null),lastConfirmed=useRef(0);
 const [participantNames,setParticipantNames]=useState<Map<string,string>>(new Map(initial?.names??[]));
 const fresh=confirmedScope===scopeKey,items=loadedScope===scopeKey?rawItems.filter(x=>canModify||!x.receipt.hidden_at):[];
 const [marked,setMarked]=useState<string[]>([]);
 const [selectedReceived,setSelectedReceived]=useState<string[]>([]);
 const [confirmBulkHide,setConfirmBulkHide]=useState(false);
 const [purgeConfirm,setPurgeConfirm]=useState(false);
 const [busy,setBusy]=useState("");
 const busyRef=useRef(false);const [success,setSuccess]=useState("");
 useEffect(()=>{onBusyChange?.(!!busy);return()=>onBusyChange?.(false);},[busy,onBusyChange]);
 const [error,setError]=useState(""),[readError,setReadError]=useState("");
 const [swiped,setSwiped]=useState<string|null>(null);
 const [toHide,setToHide]=useState<InboxMessage|null>(null);
 const [undo,setUndo]=useState<{id:string;title:string}|null>(null);
 const touch=useRef<{id:string;x:number;y:number}|null>(null);
 const targetVisited=useRef<string|null>(null);
 const load=useCallback((force=false)=>{
  if(!org)return Promise.resolve();if(inFlight.current&&!force)return inFlight.current;const requestId=++loadEpoch.current;
  const task=(async()=>{try{
   const [inbox,participants]=await Promise.all([
    listStaffInbox(org,view),
    // Inbox must remain usable if an older database has not yet received the name lookup.
    listStaffParticipants(org).catch(()=>[]),
   ]);
   if(requestId!==loadEpoch.current)return;
   const names=participants.map(p=>[p.userId,p.name] as [string,string]);memory.put(memoryKey,{items:inbox,names});lastConfirmed.current=Date.now();setItems(inbox);setLoadedScope(scopeKey);setConfirmedScope(scopeKey);setLoaded(true);setParticipantNames(new Map(names));setReadError("");
  }
  catch(e){if(requestId!==loadEpoch.current)return;memory.drop(memoryKey);setConfirmedScope("");// An unconfirmed inbox response may include a scope mismatch even on HTTP 200.
   setItems([]);setParticipantNames(new Map());setLoaded(false);setLoadedScope("");setReadError(e instanceof Error?e.message:"Pranešimų nepavyko įkelti")}
  finally{if(requestId===loadEpoch.current)inFlight.current=null;}})();inFlight.current=task;return task;
 },[org,view,scopeKey,memory,memoryKey]);
 useEffect(()=>{
  void load();
  // Keep the inbox fresh without an explicit refresh button. Follow focus,
  // same-device message events, and a bounded foreground polling fallback.
  const refresh=()=>{if(document.visibilityState==="visible"&&!busyRef.current&&Date.now()-lastConfirmed.current>=1500)void load()};
  const timer=window.setInterval(refresh,15000);
  window.addEventListener("focus",refresh);
  window.addEventListener("sa-message-updated",refresh);
  document.addEventListener("visibilitychange",refresh);
  return()=>{
    ++loadEpoch.current;inFlight.current=null;
   window.clearInterval(timer);
    window.removeEventListener("focus",refresh);
    window.removeEventListener("sa-message-updated",refresh);
    document.removeEventListener("visibilitychange",refresh);
  };
 },[load]);
 // A direct incoming-message link opens only a receipt visible to this account.
 useEffect(()=>{
  if(!org||!targetMessageId||view!=="gauti")return;
  const item=items.find(entry=>entry.message.id===targetMessageId);
  if(!item)return;
  if(targetVisited.current===item.receipt.id)return;
  document.getElementById("sa-receipt-"+item.receipt.id)?.scrollIntoView?.({block:"center",behavior:"smooth"});
  targetVisited.current=item.receipt.id;
 },[org,targetMessageId,view,items,load]);
 const refreshed=async()=>{memory.drop(memoryKey);await load(true);window.dispatchEvent(new Event("sa-message-updated"))};
 const readVisible=async(id:string)=>{if(!fresh||view!=="gauti"||busyRef.current||busy)return false;memory.drop(memoryKey);await acknowledgeStaffMessage(org,id);await refreshed();return true;};
 const visibleMarked=marked.filter(id=>items.some(x=>x.receipt.id===id));
 const ack=async(item:InboxMessage,reply?: "sutinku"|"nesutinku")=>{
  if(!fresh||!org||busy)return;
  memory.drop(memoryKey);setBusy(item.receipt.id);setError("");
  try{await acknowledgeStaffMessage(org,item.receipt.id,reply);await refreshed()}
  catch(e){setError(e instanceof Error?e.message:"Nepavyko atnaujinti pranešimo")}
  finally{setBusy("")}
 };
 const quickAnswer=async(item:InboxMessage,choice:"yes"|"no")=>{if(!fresh||!org||busy||busyRef.current||!isQuickKind(item.message.kind))return;memory.drop(memoryKey);const release=holdUpdate();busyRef.current=true;setBusy(item.receipt.id);setError("");try{await answerQuickMessage(org,item.receipt.id,item.message.kind,choice);await refreshed();}catch(e){setError(e instanceof Error?e.message:"Atsakymas nepatvirtintas");}finally{busyRef.current=false;setBusy("");release();}};
 const hide=async()=>{
  if(!fresh||!canModify||!org||!toHide||busy)return;memory.drop(memoryKey);
  const entry=toHide;setBusy(entry.receipt.id);setToHide(null);setSwiped(null);setError("");
  try{
   await hideStaffMessage(org,entry.receipt.id);
   setUndo({id:entry.receipt.id,title:entry.message.title});
   await refreshed();
  }catch(e){setError(e instanceof Error?e.message:"Nepavyko pašalinti iš sąrašo")}
  finally{setBusy("")}
 };
 const restore=async()=>{
  if(!fresh||!canModify||!org||!undo||busy)return;memory.drop(memoryKey);
  const target=undo;setBusy(target.id);
  try{await hideStaffMessage(org,target.id,false);setUndo(null);await refreshed()}
  catch(e){setError(e instanceof Error?e.message:"Nepavyko atkurti")}
  finally{setBusy("")}
 };
 const moveSelectedToTrash=async()=>{
  if(!fresh||!canModify||!org||busy||!selectedReceived.length)return;memory.drop(memoryKey);
  setBusy("move-bulk");setConfirmBulkHide(false);setError("");
  const ids=[...selectedReceived];let moved=0;
  try{
   for(const id of ids){await hideStaffMessage(org,id);moved++;}
   setConfirmBulkHide(false);setSelectedReceived([]);setSwiped(null);
   await refreshed();
  }catch(e){
   setConfirmBulkHide(false);setSelectedReceived([]);
   setError((e instanceof Error?e.message:"Perkelti nepavyko")+
    (moved?" ("+moved+" iš "+ids.length+" perkelta)":""));
   await refreshed();
  }finally{setBusy("")}
 };
 const restoreSelected=async()=>{
  if(!fresh||!canModify||!org||busy||!marked.length)return;memory.drop(memoryKey);const ids=[...visibleMarked];let restored=0;setBusy("restore-bulk");setError("");
  try{for(const id of ids){await hideStaffMessage(org,id,false);restored++;}setMarked([]);await refreshed();}
  catch(e){setMarked([]);await refreshed();setError((e instanceof Error?e.message:"Atkurti nepavyko")+" ("+restored+"/"+ids.length+")");}
  finally{setBusy("");}
 };
 const permanentlyRemove=async()=>{
  if(!fresh||!canModify||!org||busy||busyRef.current)return;memory.drop(memoryKey);
  const ids=items.map(x=>x.receipt.id).filter(id=>marked.includes(id));if(!ids.length)return;
  const release=holdUpdate();busyRef.current=true;setBusy("purging");setPurgeConfirm(false);setError("");setSuccess("");
  let removed=0;
  try{
   for(let i=0;i<ids.length;i+=50){const chunk=ids.slice(i,i+50);await purgeReceivedStaffMessages(org,chunk);removed+=chunk.length;}
   setMarked([]);setSuccess("Visam laikui pašalinta tik jūsų paskyroje: "+removed);
  }catch(e){setError((e instanceof Error?e.message:"Trinti nepavyko")+" (patvirtinta "+removed+" iš "+ids.length+")");}
  finally{setPurgeConfirm(false);await load(true);window.dispatchEvent(new Event("sa-message-updated"));busyRef.current=false;setBusy("");release();}
 };
 const onStart=(e:TouchEvent<HTMLDivElement>,id:string)=>{
  const point=e.changedTouches[0];if(point)touch.current={id,x:point.clientX,y:point.clientY};
 };
 const onEnd=(e:TouchEvent<HTMLDivElement>,id:string)=>{
  const t=touch.current;const point=e.changedTouches[0];touch.current=null;
  if(!t||!point||t.id!==id)return;
  const dx=point.clientX-t.x,dy=point.clientY-t.y;
  if(Math.abs(dx)>55&&Math.abs(dx)>Math.abs(dy)*1.3)setSwiped(dx<0?id:null);
 };
 const answerButtons=(item:InboxMessage)=>{const labels=answerLabels(item.message.kind);if(!labels)return null;const saved=answerLabel(item.message.kind,item.receipt.response);if(saved)return <p className="mt-2 text-sm font-medium text-primary">Jūsų atsakymas: {saved}</p>;const submit=(yes:boolean)=>isQuickKind(item.message.kind)?quickAnswer(item,yes?"yes":"no"):ack(item,yes?"sutinku":"nesutinku");return <div className="mt-2 grid w-full grid-cols-2 gap-2"><Button type="button" className="h-auto min-h-11 whitespace-normal" disabled={!!busy} onClick={()=>void submit(true)}><Check className="size-4 shrink-0"/> {labels[0]}</Button><Button type="button" className="h-auto min-h-11 whitespace-normal border-destructive/50 text-destructive" variant="outline" disabled={!!busy} onClick={()=>void submit(false)}>{labels[1]}</Button></div>;};
 return <section className="space-y-3">
  {view==="gauti"&&<h2 className="flex items-center gap-2 text-lg font-bold"><Inbox className="size-5"/> Gautos žinutės ({loadedScope===scopeKey?items.length:"—"})</h2>}
  {!fresh&&loadedScope===scopeKey&&<p role="status" className="text-xs text-muted-foreground">Rodomas paskutinis patvirtintas sąrašas. Veiksmai galimi patvirtinus naujausius duomenis.</p>}
  {(error||readError)&&<div role="alert" className="text-sm text-destructive">{error||readError} <Button size="sm" variant="outline" disabled={!!busy} onClick={()=>{setError("");void load();}}>Patikrinti sąrašą</Button></div>}
  {success&&<p role="status" className="text-sm text-primary">{success}</p>}
  {fresh&&canModify&&view==="gauti"&&undo&&<div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/50 p-3 text-sm" role="status">
   <span>Pranešimas „{undo.title}“ paslėptas tik tavo sąraše.</span>
   <Button variant="outline" size="sm" disabled={!!busy} onClick={()=>void restore()}><Undo2 className="size-4"/> Atkurti</Button>
  </div>}
  {fresh&&canModify&&view==="gauti"&&items.length>0&&<div className="flex flex-wrap items-center gap-3 rounded-xl border p-3">
   <label className="flex items-center gap-2 text-sm">
    <input type="checkbox" aria-label="Pažymėti visus gautus pranešimus"
     checked={items.length>0&&items.every(({receipt})=>selectedReceived.includes(receipt.id))}
     onChange={e=>setSelectedReceived(e.target.checked?items.map(x=>x.receipt.id):[])}/>
    Pažymėti visus ({items.length})
   </label>
   <Button type="button" size="sm" variant="outline"
    disabled={!!busy||!selectedReceived.length} onClick={()=>setConfirmBulkHide(true)}>
    <Trash2 className="size-4"/> Į šiukšlinę ({selectedReceived.length})
   </Button>
  </div>}
  {fresh&&canModify&&view==="trash"&&items.length>0&&<div className="space-y-3 rounded-xl border bg-muted/40 p-3">
   <h2 className="flex items-center gap-2 font-semibold"><Trash2 className="size-5"/> Šiukšliadėžės valdymas</h2>
   <label className="flex items-center gap-2 text-sm">
    <input type="checkbox" disabled={!!busy} checked={items.length>0&&visibleMarked.length===items.length}
     onChange={e=>setMarked(e.target.checked?items.map(x=>x.receipt.id):[])}/>
    Pažymėti visus ({items.length})
   </label>
   <div className="grid grid-cols-2 gap-2"><Button className="h-auto min-h-11 whitespace-normal px-2 py-2" size="sm" variant="outline" disabled={!!busy||!visibleMarked.length} onClick={()=>void restoreSelected()}><Undo2 className="size-4 shrink-0"/> Atkurti pažymėtus ({visibleMarked.length})</Button>
   <Button className="h-auto min-h-11 whitespace-normal px-2 py-2" size="sm" variant="destructive" disabled={!!busy||!visibleMarked.length} onClick={()=>setPurgeConfirm(true)}><Trash2 className="size-4 shrink-0"/> Ištrinti visam laikui ({visibleMarked.length})</Button></div>
  </div>}
  {view==="trash"&&<h2 className="flex items-center gap-2 font-bold"><Trash2 className="size-5"/> Ištrintos žinutės ({items.length})</h2>}
  {!readError&&(!loaded||loadedScope!==scopeKey)&&<LoadingIndicator compact/>}
  {!readError&&loaded&&loadedScope===scopeKey&&fresh&&items.length===0?<p className="rounded-xl border p-6 text-sm text-muted-foreground">{view==="trash"?"Šiukšlinė tuščia.":"Šiuo metu pranešimų nėra."}</p>:
   items.map(({message,receipt})=><div key={receipt.id} className="relative overflow-hidden rounded-xl"
    onTouchStart={e=>{if(fresh&&canModify&&view==="gauti")onStart(e,receipt.id)}}
    onTouchEnd={e=>{if(fresh&&canModify&&view==="gauti")onEnd(e,receipt.id)}}>
    {fresh&&canModify&&view==="gauti"&&<div className="absolute inset-y-0 right-0 flex w-28 items-stretch bg-destructive/10 p-1">
     <button type="button" disabled={!!busy} aria-label={"Paslėpti pranešimą "+message.title}
      tabIndex={swiped===receipt.id?0:-1} onClick={()=>setToHide({message,receipt})}
      className="flex w-full items-center justify-center gap-1 rounded-lg bg-destructive text-sm font-semibold text-destructive-foreground">
      <Trash2 className="size-4"/> Į šiukšlinę</button>
    </div>}
    <article id={"sa-receipt-"+receipt.id} className={"relative rounded-xl border bg-card p-4 transition-transform duration-200 ease-out "+(targetMessageId===message.id?"ring-2 ring-primary/50":"")}
      style={{transform:fresh&&canModify&&view==="gauti"&&swiped===receipt.id?"translateX(-112px)":"translateX(0)"}}>
     <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex min-w-0 items-center gap-2">
       {fresh&&canModify&&<input type="checkbox" aria-label={"Pažymėti "+message.title}
        disabled={!!busy} checked={view==="trash"?visibleMarked.includes(receipt.id):selectedReceived.includes(receipt.id)}
        onChange={e=>{
         if(view==="trash")setMarked(prev=>e.target.checked?[...prev,receipt.id]:prev.filter(x=>x!==receipt.id));
         else setSelectedReceived(prev=>e.target.checked?[...prev,receipt.id]:prev.filter(x=>x!==receipt.id));
        }}/>}
       <h3 className="font-semibold">{message.title}</h3>
      </div>
      <span className={"rounded-full px-2 py-1 text-xs "+(receipt.read_at?"bg-muted":"bg-primary/10 text-primary")}>
       {view==="trash"?"Ištrinta":receipt.response?(answerLabel(message.kind,receipt.response)||"Atsakyta"):receipt.read_at?"Perskaityta":"Nauja"}
      </span>
     </div>
     <p className="mt-2 text-xs text-muted-foreground">Nuo: <strong>{participantNames.get(message.sender_id)||"Paskyra "+message.sender_id.slice(0,8)}</strong> · Kam: man</p>
     {fresh?<VisibleMessageRead identity={scopeKey+":"+receipt.id} enabled={view==="gauti"&&!receipt.read_at&&!receipt.hidden_at} onRead={()=>readVisible(receipt.id)}><p className="mt-2 whitespace-pre-wrap break-words text-sm">{message.body}</p></VisibleMessageRead>:<p className="mt-2 whitespace-pre-wrap break-words text-sm">{message.body}</p>}
     <div className="mt-2 flex items-center gap-1 text-xs text-muted-foreground">
      <Clock3 className="size-3"/>{new Date(message.scheduled_for).toLocaleString("lt-LT")}
     </div>
     {fresh&&(view==="trash"&&canModify?<div className="mt-3 flex flex-wrap gap-2">
      <Button size="sm" variant="outline" disabled={!!busy}
       onClick={()=>void (async()=>{
        if(!fresh||!canModify||!org)return;memory.drop(memoryKey);setBusy(receipt.id);setError("");
        try{await hideStaffMessage(org,receipt.id,false);setMarked(old=>old.filter(x=>x!==receipt.id));await refreshed()}
        catch(e){setError(e instanceof Error?e.message:"Nepavyko atkurti")}
        finally{setBusy("")}
       })()}><Undo2 className="size-4"/> Atkurti</Button>
     </div>:view==="gauti"?<div className="mt-3 flex flex-wrap gap-2">
      {answerButtons({message,receipt})}
      {canModify&&<Button type="button" size="sm" variant="ghost" className="sm:hidden"
       onClick={()=>setToHide({message,receipt})}><Trash2 className="size-4"/> Į šiukšlinę</Button>}
     </div>:null)}
     {fresh&&<MessageThread org={org} receipt={receipt} side="recipient" allowed={view==="gauti"&&!receipt.hidden_at} canReply={view==="gauti"&&!receipt.hidden_at} onRefresh={refreshed}/> }
     {receipt.read_at&&<p className="mt-2 text-xs text-muted-foreground">Perskaityta: {new Date(receipt.read_at).toLocaleString("lt-LT")}</p>}
     {receipt.responded_at&&<p className="text-xs text-muted-foreground">Atsakyta: {new Date(receipt.responded_at).toLocaleString("lt-LT")}</p>}
    </article>
   </div>)
  }
  <Confirm open={fresh&&canModify&&!!toHide} onOpenChange={open=>{if(!open)setToHide(null)}} title="Ar tikrai norite perkelti pranešimą į šiukšlinę?"
   text="Pranešimas liks jūsų šiukšlinėje ir jį galėsite atkurti. Kitų gavėjų žinutės nekeičiamos."
   confirmLabel="Į šiukšlinę" onConfirm={()=>void hide()}/>
  <Confirm open={fresh&&canModify&&confirmBulkHide} onOpenChange={setConfirmBulkHide}
   title={"Ar tikrai norite perkelti "+selectedReceived.length+" pasirinktus pranešimus į šiukšlinę?"}
   text={"Pažymėta pranešimų: "+selectedReceived.length+". Pasirinktos žinutės bus paslėptos tik jūsų gautų pranešimų sąraše. Šiukšlinėje jas galima atkurti. Kiti gavėjai nepaveikiami."}
   confirmLabel="Į šiukšlinę" onConfirm={()=>void moveSelectedToTrash()}/>
  <Confirm open={fresh&&canModify&&purgeConfirm} onOpenChange={setPurgeConfirm} busy={!!busy} title={"Galutinai ištrinti "+visibleMarked.length+" pranešimų?"}
   text="Šių asmeninių pranešimų kopijų atkurti nebegalėsite. Bus pašalinta tik jūsų kopija. Siuntėjo istorija ir kitų gavėjų kopijos išliks. Bendri duomenys išvalomi, kai jų nebereikia nė vienam dalyviui."
   confirmLabel="Taip, ištrinti visam laikui" onConfirm={()=>void permanentlyRemove()}/>
 </section>;
}
