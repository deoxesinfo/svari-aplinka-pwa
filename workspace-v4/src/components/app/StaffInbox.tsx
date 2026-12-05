import {useCallback,useEffect,useRef,useState,type TouchEvent} from "react";
import {Check,Clock3,Trash2,Undo2,Inbox} from "lucide-react";
import {Button} from "@/components/ui/button";
import {holdUpdate} from "@/lib/pwa-update-contract.mjs";
import {MessageThread} from "./MessageThread";
import {answerLabels,answerLabel,isQuickKind} from "@/lib/quick-replies.mjs";
import {Confirm} from "@/components/app/ui-bits";
import {useWorkspace} from "@/lib/workspace";
import {canEdit,useSAAccess} from "@/lib/sa-access";
import {acknowledgeStaffMessage,answerQuickMessage,hideStaffMessage,listStaffInbox,listStaffParticipants,purgeReceivedStaffMessages,type InboxMessage} from "@/lib/staff-messages";

export function StaffInbox({targetMessageId,view="gauti",onBusyChange}:{targetMessageId?:string;view?:"gauti"|"trash";onBusyChange?:(busy:boolean)=>void}={}){
 const {session}=useWorkspace();const org=session.organization.id;
 useSAAccess();
 const canModify=canEdit("messages");
 const [rawItems,setItems]=useState<InboxMessage[]>([]),[loaded,setLoaded]=useState(false);
 const [loadedScope,setLoadedScope]=useState("");
 const loadEpoch=useRef(0);
 const [participantNames,setParticipantNames]=useState<Map<string,string>>(new Map());
 const scopeKey=org+":"+session.user.id+":"+view,items=loadedScope===scopeKey?rawItems:[];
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
 const load=useCallback(async()=>{
  if(!org)return;const requestId=++loadEpoch.current;
  try{
   const [inbox,participants]=await Promise.all([
    listStaffInbox(org,view),
    // Inbox must remain usable if an older database has not yet received the name lookup.
    listStaffParticipants(org).catch(()=>[]),
   ]);
   if(requestId!==loadEpoch.current)return;
   setItems(inbox);setLoadedScope(scopeKey);setLoaded(true);setParticipantNames(new Map(participants.map(p=>[p.userId,p.name])));setReadError("");
  }
  catch(e){if(requestId!==loadEpoch.current)return;setLoaded(false);if(e instanceof Error&&/\b(401|403)\b/.test(e.message))setItems([]);setReadError(e instanceof Error?e.message:"Pranešimų nepavyko įkelti")}
 },[org,view,scopeKey]);
 useEffect(()=>{
  void load();
  // Keep the inbox fresh without an explicit refresh button. Follow focus,
  // same-device message events, and a bounded foreground polling fallback.
  const refresh=()=>{if(document.visibilityState==="visible"&&!busyRef.current)void load()};
  const timer=window.setInterval(refresh,15000);
  window.addEventListener("focus",refresh);
  window.addEventListener("sa-message-updated",refresh);
  document.addEventListener("visibilitychange",refresh);
  return()=>{
    ++loadEpoch.current;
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
  document.getElementById("sa-receipt-"+item.receipt.id)?.scrollIntoView?.({block:"center",behavior:"smooth"});
  if(item.receipt.read_at||targetVisited.current===item.receipt.id)return;
  targetVisited.current=item.receipt.id;
  void acknowledgeStaffMessage(org,item.receipt.id)
    .then(()=>{window.dispatchEvent(new Event("sa-message-updated"));return load()})
    .catch(e=>setError(e instanceof Error?e.message:"Nepavyko pažymėti pranešimo perskaitytu"));
 },[org,targetMessageId,view,items,load]);
 const refreshed=async()=>{await load();window.dispatchEvent(new Event("sa-message-updated"))};
 const visibleMarked=marked.filter(id=>items.some(x=>x.receipt.id===id));
 const ack=async(item:InboxMessage,reply?: "sutinku"|"nesutinku")=>{
  if(!org||busy)return;
  setBusy(item.receipt.id);setError("");
  try{await acknowledgeStaffMessage(org,item.receipt.id,reply);await refreshed()}
  catch(e){setError(e instanceof Error?e.message:"Nepavyko atnaujinti pranešimo")}
  finally{setBusy("")}
 };
 const quickAnswer=async(item:InboxMessage,choice:"yes"|"no")=>{if(!org||busy||busyRef.current||!isQuickKind(item.message.kind))return;const release=holdUpdate();busyRef.current=true;setBusy(item.receipt.id);setError("");try{await answerQuickMessage(org,item.receipt.id,item.message.kind,choice);await refreshed();}catch(e){setError(e instanceof Error?e.message:"Atsakymas nepatvirtintas");}finally{busyRef.current=false;setBusy("");release();}};
 const hide=async()=>{
  if(!org||!toHide||busy)return;
  const entry=toHide;setBusy(entry.receipt.id);setError("");
  try{
   await hideStaffMessage(org,entry.receipt.id);
   setToHide(null);setSwiped(null);
   setUndo({id:entry.receipt.id,title:entry.message.title});
   await refreshed();
  }catch(e){setError(e instanceof Error?e.message:"Nepavyko pašalinti iš sąrašo")}
  finally{setBusy("")}
 };
 const restore=async()=>{
  if(!org||!undo||busy)return;
  const target=undo;setBusy(target.id);
  try{await hideStaffMessage(org,target.id,false);setUndo(null);await refreshed()}
  catch(e){setError(e instanceof Error?e.message:"Nepavyko atkurti")}
  finally{setBusy("")}
 };
 const moveSelectedToTrash=async()=>{
  if(!org||busy||!selectedReceived.length)return;
  setBusy("move-bulk");setError("");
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
  if(!org||busy||!marked.length)return;const ids=[...visibleMarked];let restored=0;setBusy("restore-bulk");setError("");
  try{for(const id of ids){await hideStaffMessage(org,id,false);restored++;}setMarked([]);await refreshed();}
  catch(e){setMarked([]);await refreshed();setError((e instanceof Error?e.message:"Atkurti nepavyko")+" ("+restored+"/"+ids.length+")");}
  finally{setBusy("");}
 };
 const permanentlyRemove=async()=>{
  if(!org||busy||busyRef.current)return;
  const ids=items.map(x=>x.receipt.id).filter(id=>marked.includes(id));if(!ids.length)return;
  const release=holdUpdate();busyRef.current=true;setBusy("purging");setError("");setSuccess("");
  let removed=0;
  try{
   for(let i=0;i<ids.length;i+=50){const chunk=ids.slice(i,i+50);await purgeReceivedStaffMessages(org,chunk);removed+=chunk.length;}
   setMarked([]);setSuccess("Visam laikui pašalinta tik jūsų paskyroje: "+removed);
  }catch(e){setError((e instanceof Error?e.message:"Trinti nepavyko")+" (patvirtinta "+removed+" iš "+ids.length+")");}
  finally{setPurgeConfirm(false);await load();window.dispatchEvent(new Event("sa-message-updated"));busyRef.current=false;setBusy("");release();}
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
 if(!canModify)return <section className="space-y-3">
  <div className="flex items-center justify-between gap-2">
   <h2 className="text-lg font-bold">Gauti pranešimai</h2>
   <span className="text-xs text-muted-foreground" role="status">Atnaujinama automatiškai</span>
  </div>
  {(error||readError)&&<div role="alert" className="text-sm text-destructive">{error||readError} <Button size="sm" variant="outline" disabled={!!busy} onClick={()=>{setError("");void load();}}>Patikrinti sąrašą</Button></div>}
  {!readError&&!loaded&&<p role="status" className="text-sm text-muted-foreground">Kraunami pranešimai…</p>}
  {!readError&&loaded&&items.length===0?<p className="rounded-xl border p-6 text-sm text-muted-foreground">Šiuo metu pranešimų nėra.</p>
   :items.filter(({receipt})=>!receipt.hidden_at).map(item=><article key={item.receipt.id} id={"sa-receipt-"+item.receipt.id}
    className={"rounded-xl border bg-card p-4 "+(targetMessageId===item.message.id?"ring-2 ring-primary/50":"")}>
      <div className="flex flex-wrap justify-between gap-2">
        <h3 className="font-semibold">{item.message.title}</h3>
        <span className="text-xs text-muted-foreground">{answerLabel(item.message.kind,item.receipt.response)||(item.receipt.read_at?"Perskaityta":"Nauja")}</span>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">Nuo: <strong>{participantNames.get(item.message.sender_id)||"Paskyra "+item.message.sender_id.slice(0,8)}</strong> · Kam: man</p>
      <p className="mt-2 whitespace-pre-wrap break-words text-sm">{item.message.body}</p>
      <p className="mt-2 text-xs text-muted-foreground">{new Date(item.message.scheduled_for).toLocaleString("lt-LT")}</p>
      {!item.receipt.read_at&&<Button type="button" size="sm" variant="outline" className="mt-3"
        disabled={!!busy} onClick={()=>void ack(item)}><Check className="size-4"/> Perskaičiau</Button>}
      {answerButtons(item)}
      <MessageThread org={org} receipt={item.receipt} side="recipient" allowed={!item.receipt.hidden_at} canReply={!item.receipt.hidden_at&&!item.receipt.sender_purged} onRefresh={refreshed}/>
   </article>)}
 </section>;
 return <section className="space-y-3">
  {view==="gauti"&&<h2 className="flex items-center gap-2 text-lg font-bold"><Inbox className="size-5"/> Gautos žinutės ({items.length})</h2>}
  {(error||readError)&&<div role="alert" className="text-sm text-destructive">{error||readError} <Button size="sm" variant="outline" disabled={!!busy} onClick={()=>{setError("");void load();}}>Patikrinti sąrašą</Button></div>}
  {success&&<p role="status" className="text-sm text-primary">{success}</p>}
  {view==="gauti"&&undo&&<div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/50 p-3 text-sm" role="status">
   <span>Pranešimas „{undo.title}“ paslėptas tik tavo sąraše.</span>
   <Button variant="outline" size="sm" disabled={!!busy} onClick={()=>void restore()}><Undo2 className="size-4"/> Atkurti</Button>
  </div>}
  {view==="gauti"&&items.length>0&&<div className="flex flex-wrap items-center gap-3 rounded-xl border p-3">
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
  {view==="trash"&&items.length>0&&<div className="space-y-3 rounded-xl border bg-muted/40 p-3">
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
  {!readError&&!loaded&&<p role="status" className="text-sm text-muted-foreground">Kraunami pranešimai…</p>}
  {!readError&&loaded&&items.length===0?<p className="rounded-xl border p-6 text-sm text-muted-foreground">{view==="trash"?"Šiukšlinė tuščia.":"Šiuo metu pranešimų nėra."}</p>:
   items.map(({message,receipt})=><div key={receipt.id} className="relative overflow-hidden rounded-xl"
    onTouchStart={e=>{if(view==="gauti")onStart(e,receipt.id)}}
    onTouchEnd={e=>{if(view==="gauti")onEnd(e,receipt.id)}}>
    {view==="gauti"&&<div className="absolute inset-y-0 right-0 flex w-28 items-stretch bg-destructive/10 p-1">
     <button type="button" disabled={!!busy} aria-label={"Paslėpti pranešimą "+message.title}
      tabIndex={swiped===receipt.id?0:-1} onClick={()=>setToHide({message,receipt})}
      className="flex w-full items-center justify-center gap-1 rounded-lg bg-destructive text-sm font-semibold text-destructive-foreground">
      <Trash2 className="size-4"/> Į šiukšlinę</button>
    </div>}
    <article id={"sa-receipt-"+receipt.id} className={"relative rounded-xl border bg-card p-4 transition-transform duration-200 ease-out "+(targetMessageId===message.id?"ring-2 ring-primary/50":"")}
      style={{transform:view==="gauti"&&swiped===receipt.id?"translateX(-112px)":"translateX(0)"}}>
     <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex min-w-0 items-center gap-2">
       <input type="checkbox" aria-label={"Pažymėti "+message.title}
        disabled={!!busy} checked={view==="trash"?visibleMarked.includes(receipt.id):selectedReceived.includes(receipt.id)}
        onChange={e=>{
         if(view==="trash")setMarked(prev=>e.target.checked?[...prev,receipt.id]:prev.filter(x=>x!==receipt.id));
         else setSelectedReceived(prev=>e.target.checked?[...prev,receipt.id]:prev.filter(x=>x!==receipt.id));
        }}/>
       <h3 className="font-semibold">{message.title}</h3>
      </div>
      <span className={"rounded-full px-2 py-1 text-xs "+(receipt.read_at?"bg-muted":"bg-primary/10 text-primary")}>
       {view==="trash"?"Ištrinta":receipt.response?(answerLabel(message.kind,receipt.response)||"Atsakyta"):receipt.read_at?"Perskaityta":"Nauja"}
      </span>
     </div>
     <p className="mt-2 text-xs text-muted-foreground">Nuo: <strong>{participantNames.get(message.sender_id)||"Paskyra "+message.sender_id.slice(0,8)}</strong> · Kam: man</p>
     <p className="mt-2 whitespace-pre-wrap break-words text-sm">{message.body}</p>
     <div className="mt-2 flex items-center gap-1 text-xs text-muted-foreground">
      <Clock3 className="size-3"/>{new Date(message.scheduled_for).toLocaleString("lt-LT")}
     </div>
     {view==="trash"?<div className="mt-3 flex flex-wrap gap-2">
      <Button size="sm" variant="outline" disabled={!!busy}
       onClick={()=>void (async()=>{
        if(!org)return;setBusy(receipt.id);setError("");
        try{await hideStaffMessage(org,receipt.id,false);setMarked(old=>old.filter(x=>x!==receipt.id));await refreshed()}
        catch(e){setError(e instanceof Error?e.message:"Nepavyko atkurti")}
        finally{setBusy("")}
       })()}><Undo2 className="size-4"/> Atkurti</Button>
     </div>:<div className="mt-3 flex flex-wrap gap-2">
      {!receipt.read_at&&<Button type="button" size="sm" variant="outline" disabled={!!busy}
       onClick={()=>void ack({message,receipt})}><Check className="size-4"/> Perskaičiau</Button>}
      {answerButtons({message,receipt})}
      <Button type="button" size="sm" variant="ghost" className="sm:hidden"
       onClick={()=>setToHide({message,receipt})}><Trash2 className="size-4"/> Į šiukšlinę</Button>
     </div>}
     <MessageThread org={org} receipt={receipt} side="recipient" allowed={view==="gauti"&&!receipt.hidden_at} canReply={view==="gauti"&&!receipt.hidden_at&&!receipt.sender_purged} onRefresh={refreshed}/>
     {receipt.read_at&&<p className="mt-2 text-xs text-muted-foreground">Perskaityta: {new Date(receipt.read_at).toLocaleString("lt-LT")}</p>}
     {receipt.responded_at&&<p className="text-xs text-muted-foreground">Atsakyta: {new Date(receipt.responded_at).toLocaleString("lt-LT")}</p>}
    </article>
   </div>)
  }
  <Confirm open={!!toHide} onOpenChange={open=>{if(!open)setToHide(null)}} title="Ar tikrai norite perkelti pranešimą į šiukšlinę?"
   text="Pranešimas liks jūsų šiukšlinėje ir jį galėsite atkurti. Kitų gavėjų žinutės nekeičiamos."
   confirmLabel="Į šiukšlinę" onConfirm={()=>void hide()}/>
  <Confirm open={confirmBulkHide} onOpenChange={setConfirmBulkHide}
   title={"Ar tikrai norite perkelti "+selectedReceived.length+" pasirinktus pranešimus į šiukšlinę?"}
   text={"Pažymėta pranešimų: "+selectedReceived.length+". Pasirinktos žinutės bus paslėptos tik jūsų gautų pranešimų sąraše. Šiukšlinėje jas galima atkurti. Kiti gavėjai nepaveikiami."}
   confirmLabel="Į šiukšlinę" onConfirm={()=>void moveSelectedToTrash()}/>
  <Confirm open={purgeConfirm} onOpenChange={setPurgeConfirm} busy={!!busy} title={"Galutinai ištrinti "+visibleMarked.length+" pranešimų?"}
   text="Šių asmeninių pranešimų kopijų atkurti nebegalėsite. Bus pašalinta tik jūsų kopija. Siuntėjo istorija ir kitų gavėjų kopijos išliks. Bendri duomenys išvalomi, kai jų nebereikia nė vienam dalyviui."
   confirmLabel="Taip, ištrinti visam laikui" onConfirm={()=>void permanentlyRemove()}/>
 </section>;
}
