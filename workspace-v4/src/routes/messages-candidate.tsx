import {SmartSelect} from "@/components/ui/smart-select";
import {LoadingIndicator} from "@/components/app/LoadingIndicator";
import {useCallback,useEffect,useMemo,useRef,useState,type FormEvent} from "react";
import {useSessionViewState} from "@/lib/session-navigation.tsx";
import {Send,Clock,MessageSquare,Trash2,Undo2,ArrowLeft} from "lucide-react";
import {Button} from "@/components/ui/button";
import {holdUpdate} from "@/lib/pwa-update-contract.mjs";
import {vilniusInstant} from "@/lib/vilnius-time.mjs";
import {safeDiagnosticCode,pushDeliveryLabel} from "@/lib/push-diagnostics.mjs";
import {SA_RELEASE_VERSION} from "@/lib/release-version";
import {PageHeader,inputCls,textareaCls} from "@/components/app/ui-bits";
import {StaffInbox} from "@/components/app/StaffInbox";
import {MessageThread} from "@/components/app/MessageThread";
import {answerLabels,answerLabel,answerCounts,isQuickKind} from "@/lib/quick-replies.mjs";
import {Confirm} from "@/components/app/ui-bits";
import {canEdit,useSAAccess} from "@/lib/sa-access";
import {useWorkspace} from "@/lib/workspace";
import {listSentStaffMessages,listStaffRecipientOptions,listStaffParticipants,sendStaffMessage,hideSentStaffMessages,restoreSentStaffMessages,purgeSentStaffMessages,
 type StaffRecipient,type StaffMessage,type MessageReceipt,type MessageKind} from "@/lib/staff-messages";

const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const KINDS:Record<MessageKind,string>={
 info:"Informuoti",read:"Reikia patvirtinti, kad perskaitė",response:"Reikia atsakymo (Sutinku / Nesutinku)",yes_no:"Taip / Ne",done:"Atlikta / Neatlikta",attendance:"Dalyvausiu / Nedalyvausiu",
};
const pushLabels:Record<string,string>={sent:"Push paslauga priėmė",failed:"Push nepavyko",processing:"Vykdomas siuntimas",processing_unconfirmed:"Siuntimas nepatvirtintas; automatiškai nekartojamas",expired:"Pasibaigė siuntimo laikas",not_required:"Siuntimas nebereikalingas",no_queue:"Siuntimo eilės įrašo nėra",scheduled:"Suplanuota",no_active_device:"Nėra aktyvaus gavėjo įrenginio",pending:"Laukia siuntimo"};
function PushStatus({status,code}:{status?:string;code?:string|null}){const [copied,setCopied]=useState("");const label=pushDeliveryLabel(status,code,pushLabels);const safe=code?safeDiagnosticCode(code):null;const diagnostic="ŠA "+SA_RELEASE_VERSION+" | "+label+(safe?" | "+safe:"");return <details className="mt-1 text-xs text-muted-foreground"><summary className="cursor-pointer">Pristatymo diagnostika</summary><span className="block">Push: {label}{safe&&" · "+safe}{status==="sent"&&" (gavimas telefone nepatvirtintas)"}{status&&(status!=="sent"||Boolean(safe))&&status!=="not_required"&&<><Button type="button" size="sm" variant="outline" className="ml-1" onClick={()=>void (async()=>{try{await navigator.clipboard.writeText(diagnostic);setCopied("Nukopijuota.");}catch{setCopied(diagnostic);}})()}>Kopijuoti diagnostiką</Button>{copied&&<span role="status" className="block break-all select-all">{copied}</span>}</>}</span></details>}
export function MessagesCandidate({trashOnly=false}:{trashOnly?:boolean}={}){
 const {session}=useWorkspace();
 const org=session.organization.id;
 const raw=new URLSearchParams(location.hash.split("?")[1]||"");
 const tabParam=raw.get("tab"),messageParam=raw.get("message"),receiptParam=raw.get("receipt");
 const search={tab:tabParam==="issiusti"||tabParam==="gauti"?tabParam:undefined,message:messageParam&&uuid.test(messageParam)?messageParam:undefined,receipt:receiptParam&&uuid.test(receiptParam)?receiptParam:undefined} as {tab?:"issiusti"|"gauti";message?:string;receipt?:string};
 useSAAccess();
 const canSend=canEdit("messages");
 const [recipients,setRecipients]=useState<StaffRecipient[]>([]);
 const [participants,setParticipants]=useState<StaffRecipient[]>([]);
 const [selected,setSelected]=useState<string[]>([]);
 const [title,setTitle]=useState("");
 const [body,setBody]=useState("");
 const [kind,setKind]=useState<MessageKind>("info");
 const [quickAvailable,setQuickAvailable]=useState(false);
 const [schedule,setSchedule]=useState("");
 const [scheduled,setScheduled]=useState(false);
 const [sending,setSending]=useState(false);
 const [error,setError]=useState("");
 const [success,setSuccess]=useState("");
 const [rawMessages,setMessages]=useState<StaffMessage[]>([]);
 const [rawReceipts,setReceipts]=useState<MessageReceipt[]>([]);
 const [sentView,setSentView]=useState<"sent"|"trash">(trashOnly?"trash":"sent"),[loadedScope,setLoadedScope]=useState("");
 const scopeKey=org+":"+session.user.id+":"+sentView;
 const messages=scopeKey===loadedScope?rawMessages:[],receipts=scopeKey===loadedScope?rawReceipts:[];
 const loadEpoch=useRef(0);
 const [markedSent,setMarkedSent]=useState<string[]>([]),[confirmSent,setConfirmSent]=useState(false),[hidingSent,setHidingSent]=useState(false);
 const hideLock=useRef(false);
 const removable=messages.filter(m=>m.sender_id===session.user.id&&Date.parse(m.scheduled_for)<=Date.now()).map(m=>m.id);
 const marked=markedSent.filter(id=>removable.includes(id));
 const [tab,setTab]=useSessionViewState<"gauti"|"kurti"|"issiusti"|"trash">("messages.tab",trashOnly?"trash":search.tab||"gauti");
 const [trashSide,setTrashSide]=useSessionViewState<"gauti"|"issiusti">("messages.trashSide","gauti");
 const [inboxBusy,setInboxBusy]=useState(false);
 const previousTab=useRef<"gauti"|"kurti"|"issiusti">("gauti");
 const pendingSend=useRef<{key:string;id:string}|null>(null);
 useEffect(()=>{if(!trashOnly&&search.tab){setTab(search.tab);setSentView("sent");}},[trashOnly,search.tab,search.message]);
 useEffect(()=>{const select=(e:Event)=>{if(trashOnly)return;const next=(e as CustomEvent).detail;if(next==="gauti"||next==="issiusti"){setTab(next);setSentView("sent");}};window.addEventListener("sa-message-open-tab",select);return()=>window.removeEventListener("sa-message-open-tab",select);},[trashOnly]);
 // Deep links only select items already visible through existing RLS policies.
 useEffect(()=>{
  if(tab!=="issiusti"||!search.message||!messages.some(m=>m.id===search.message))return;
  const target=search.receipt
    ?receipts.find(r=>r.id===search.receipt&&r.message_id===search.message)
    :null;
  if(search.receipt&&!target)return; // Never mark a receipt not belonging to this visible message.
  const item=(target&&document.getElementById("sa-reply-"+target.id))
    ||document.getElementById("sa-message-"+search.message);
  item?.scrollIntoView?.({block:"center",behavior:"smooth"});

 },[tab,org,search.message,search.receipt,messages,receipts]);
 const labels=useMemo(()=>new Map([...participants,...recipients].map(p=>[p.userId,p.name])),[participants,recipients]);
 const refresh=useCallback(async()=>{
  if(!org||!canSend)return;const epoch=++loadEpoch.current;
  try{
   const [people,outbox,historyNames]=await Promise.all([listStaffRecipientOptions(org),listSentStaffMessages(org,sentView),listStaffParticipants(org).catch(()=>[])]);
   if(epoch!==loadEpoch.current)return;setRecipients(people.items);setQuickAvailable(people.quickRepliesAvailable);setKind(old=>!people.quickRepliesAvailable&&isQuickKind(old)?"info":old);setParticipants(historyNames);setMessages(outbox.messages);setReceipts(outbox.receipts);setLoadedScope(scopeKey);setError("");
  }catch(e){if(epoch===loadEpoch.current)setError(e instanceof Error?e.message:"Duomenų nepavyko atnaujinti")}
 },[org,canSend,sentView,scopeKey]);
 const needsOutbox=canSend&&(tab==="kurti"||tab==="issiusti"||tab==="trash"&&trashSide==="issiusti");
 useEffect(()=>{if(needsOutbox)void refresh();return()=>{++loadEpoch.current;};},[refresh,needsOutbox]);
 // A reply updates an existing receipt rather than creating a new sent message:
 // refresh the sender's view while visible, without discarding any compose form edits.
 useEffect(()=>{
  if(!needsOutbox)return;
  const update=()=>{if(document.visibilityState==="visible"&&!sending&&!hideLock.current)void refresh()};
  const timer=window.setInterval(update,15000);
  window.addEventListener("focus",update);
  window.addEventListener("sa-message-updated",update);
  document.addEventListener("visibilitychange",update);
  return ()=>{
   window.clearInterval(timer);
   window.removeEventListener("focus",update);
   window.removeEventListener("sa-message-updated",update);
   document.removeEventListener("visibilitychange",update);
  };
 },[needsOutbox,refresh,sending]);
 const changeSentView=(next:"sent"|"trash")=>{if(next!==sentView){++loadEpoch.current;setSentView(next);}setMarkedSent([]);setError("");setSuccess("");};
 const navigate=(next:"gauti"|"kurti"|"issiusti"|"trash")=>{if(inboxBusy||hidingSent||sending||tab===next)return;if(next==="trash"){if(tab!=="trash")previousTab.current=tab;setTrashSide(tab==="issiusti"?"issiusti":"gauti");changeSentView("trash");}else changeSentView("sent");setTab(next);};
 const hideSent=async(restore=false)=>{
  if(!canSend||hideLock.current||!marked.length)return;
  const release=holdUpdate();hideLock.current=true;setHidingSent(true);setConfirmSent(false);setError("");setSuccess("");
  try{if(restore)await restoreSentStaffMessages(org,marked);else if(sentView==="trash")await purgeSentStaffMessages(org,marked);else await hideSentStaffMessages(org,marked);setSuccess((restore?"Atkurta: ":sentView==="trash"?"Visam laikui pašalinta tik jūsų paskyroje: ":"Perkelta į jūsų šiukšlinę: ")+marked.length);setMarkedSent([]);await refresh();window.dispatchEvent(new Event("sa-message-updated"));}
  catch(e){await refresh();setError(e instanceof Error?e.message:"Pašalinimas nepatvirtintas");}
  finally{hideLock.current=false;setHidingSent(false);setConfirmSent(false);release();}
 };
 const send=async(e:FormEvent)=>{
  e.preventDefault();
  if(!org||!canSend||sending)return;
  let sendAt:string|undefined;
  if(scheduled){
   try{sendAt=vilniusInstant(schedule);if(Date.parse(sendAt)<=Date.now())throw Error("Pasirinkite būsimą siuntimo datą ir laiką");}catch(e){setError(e instanceof Error?e.message:"Netinkamas laikas");return;}
  }
  const release=holdUpdate();setSending(true);setError("");setSuccess("");
  try{
   const input={title,body,kind,recipients:selected,...(sendAt?{sendAt}:{})};
   const key=JSON.stringify(input);if(pendingSend.current?.key!==key)pendingSend.current={key,id:crypto.randomUUID()};
   await sendStaffMessage(org,{...input,requestId:pendingSend.current.id});pendingSend.current=null;
   window.dispatchEvent(new Event("sa-message-updated"));
   setSuccess(scheduled?"Pranešimas suplanuotas":"Pranešimas įrašytas ir pasiekiamas gavėjams");
   setTitle("");setBody("");setSelected([]);setScheduled(false);setSchedule("");
   await refresh();
   setSentView("sent");setTab("issiusti");
  }catch(e){setError(e instanceof Error?e.message:"Pranešimo išsiųsti nepavyko")}
  finally{release();setSending(false)}
 };
 if(!org)return <div className="p-4">Pranešimai prieinami tik prisijungus prie įmonės paskyros.</div>;
 return <div className="space-y-6" data-sa-editing={sending||Boolean(title.trim()||body.trim()||selected.length||scheduled)}>
  {!trashOnly&&<PageHeader title={tab==="trash"&&canSend?"Šiukšliadėžė":"Pranešimai"} subtitle={tab==="trash"&&canSend?"Ištrintos žinutės":canSend?"Asmeninės žinutės, planavimas ir gavėjų būsenos":"Gauti įmonės pranešimai"}/>}
  {canSend&&<>
   {tab==="trash"?<>
    {!trashOnly&&<Button type="button" variant="outline" disabled={inboxBusy||hidingSent} onClick={()=>navigate(previousTab.current)}><ArrowLeft className="size-4"/> Grįžti į žinutes</Button>}
    <div className="grid grid-cols-2 gap-2" role="tablist" aria-label="Šiukšliadėžės skiltys">
     {([["gauti","Gautos ištrintos"],["issiusti","Išsiųstos ištrintos"]] as const).map(([key,label])=><button key={key} type="button" role="tab" disabled={inboxBusy||hidingSent} aria-selected={trashSide===key} onClick={()=>{setTrashSide(key);setMarkedSent([]);setError("");setSuccess("");}} className={"min-h-11 rounded-lg border px-2 text-sm font-semibold "+(trashSide===key?"border-primary bg-primary text-primary-foreground":"bg-card")}>{label}</button>)}
    </div>
   </>:<div className="grid grid-cols-4 gap-1 sm:gap-2" role="tablist" aria-label="Pranešimų skiltys">
    {([["gauti","Gauti"],["kurti","Kurti"],["issiusti","Išsiųsti"],["trash","Šiukšliadėžė"]] as const).map(([key,label])=><button
     key={key} type="button" role="tab" disabled={inboxBusy||hidingSent||sending} aria-selected={tab===key} onClick={()=>navigate(key)}
     className={"min-h-11 min-w-0 rounded-lg border px-1 text-[11px] min-[420px]:text-xs sm:px-2 sm:text-sm font-semibold "+(tab===key?"border-primary bg-primary text-primary-foreground":"bg-card")}>{label}</button>)}
   </div>}
   {(tab==="gauti"||tab==="trash"&&trashSide==="gauti")&&<StaffInbox key={tab} view={tab==="trash"?"trash":"gauti"} onBusyChange={setInboxBusy} targetMessageId={tab==="gauti"&&search.tab==="gauti"?search.message:undefined}/>}
   {tab==="kurti"&&<section className="rounded-xl border bg-card p-4 sm:p-6">
    <h2 className="mb-4 flex items-center gap-2 text-lg font-bold"><Send className="size-5"/> Naujas pranešimas</h2>
    <form className="space-y-4" onSubmit={e=>void send(e)}>
     <div>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
       <label className="block text-sm font-medium">Gavėjai · {recipients.length} aktyvios paskyros</label>

      </div>
      {recipients.length===0?<p className="text-sm text-amber-700">Dar nėra aktyvių įmonės paskyrų. Gavėjas privalo turėti prisijungimą.</p>:
      <div className="grid max-h-40 grid-cols-1 gap-2 overflow-y-auto rounded-lg border p-3 sm:grid-cols-2">
       {recipients.map(p=><label key={p.userId} className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={selected.includes(p.userId)} onChange={e=>
         setSelected(old=>e.target.checked?[...old,p.userId]:old.filter(id=>id!==p.userId))}/>
        <span className="flex flex-wrap items-baseline gap-2">
         <span>{p.name}</span>
         <span className="text-xs text-muted-foreground">({p.role==="admin"?"Administratorius":p.role==="manager"?"Vadybininkas":"Darbuotojas"})</span>
        </span>
       </label>)}
      </div>}
     </div>
     <label className="block text-sm font-medium">Pavadinimas
      <input required maxLength={120} className={inputCls+" mt-1"} value={title}
       onChange={e=>setTitle(e.target.value)} placeholder="Svarbi informacija"/>
     </label>
     <label className="block text-sm font-medium">Tekstas
      <textarea required maxLength={2000} rows={4} className={textareaCls+" mt-1"}
       value={body} onChange={e=>setBody(e.target.value)}/>
     </label>
     <label className="block text-sm font-medium">Pranešimo tipas
      <SmartSelect className={inputCls+" mt-1"} value={kind} onChange={e=>setKind(e.target.value as MessageKind)}>
       {Object.entries(KINDS).filter(([value])=>quickAvailable||!isQuickKind(value)).map(([value,label])=><option key={value} value={value}>{label}</option>)}
      </SmartSelect>
      {answerLabels(kind)&&<span className="mt-2 flex flex-wrap gap-2 text-xs"><span className="rounded-full bg-primary/10 px-2 py-1 text-primary">{answerLabels(kind)?.[0]}</span><span className="rounded-full bg-destructive/10 px-2 py-1 text-destructive">{answerLabels(kind)?.[1]}</span></span>}
     </label>
     <label className="flex items-center gap-2 text-sm">
      <input type="checkbox" checked={scheduled} onChange={e=>setScheduled(e.target.checked)}/>
      Suplanuoti siuntimo laiką
     </label>
     {scheduled&&<label className="block text-sm font-medium">Siuntimo data ir laikas (Lietuvos laiku)
      <input lang="lt-LT" type="datetime-local" required className={inputCls+" mt-1"} value={schedule}
       onChange={e=>setSchedule(e.target.value)}/>
     </label>}
     {error&&<p role="alert" className="text-sm text-destructive">{error}</p>}
     {success&&<p role="status" className="text-sm text-primary">{success}</p>}
     <Button type="submit" disabled={sending||!selected.length||!title.trim()||!body.trim()}>
      {scheduled?<Clock className="size-4"/>:<Send className="size-4"/>}
      {sending?"Siunčiama…":scheduled?"Suplanuoti":"Išsiųsti"}
     </Button>
     <p className="text-xs text-muted-foreground">Gavėjas žinutę matys PWA pranešimų skiltyje. Suplanuotos žinutės iki nustatyto laiko nerodomos. Telefono Push siuntimo būsena rodoma prie gavėjo; paslaugos priėmimas dar nepatvirtina gavimo telefone.</p>
    </form>
   </section>}
   {(tab==="issiusti"||tab==="trash"&&trashSide==="issiusti")&&<section className="space-y-3">
    {sentView==="sent"&&<h2 className="flex items-center gap-2 text-lg font-bold"><MessageSquare className="size-5"/> Išsiųsti ir suplanuoti</h2>}
    {error&&<p role="alert" className="text-sm text-destructive">{error}</p>}
    {success&&<p role="status" className="text-sm text-primary">{success}</p>}
    {removable.length>0&&<div className={"flex flex-wrap items-center gap-3 rounded-xl border p-3 "+(sentView==="trash"?"bg-muted/40":"")} >{sentView==="trash"&&<h2 className="flex w-full items-center gap-2 font-semibold"><Trash2 className="size-5"/> Šiukšliadėžės valdymas</h2>}<label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={removable.every(id=>marked.includes(id))} disabled={hidingSent} onChange={e=>setMarkedSent(e.target.checked?removable:[])}/> Pažymėti visus ({removable.length})</label>{sentView==="trash"&&<Button type="button" variant="outline" size="sm" disabled={hidingSent||!marked.length} onClick={()=>void hideSent(true)}><Undo2 className="size-4"/> Atkurti ({marked.length})</Button>}<Button type="button" variant={sentView==="trash"?"destructive":"outline"} size="sm" disabled={hidingSent||!marked.length} onClick={()=>setConfirmSent(true)}><Trash2 className="size-4"/> {sentView==="trash"?"Ištrinti visam laikui":"Į šiukšlinę"} ({marked.length})</Button></div>}
    <Confirm open={confirmSent} onOpenChange={v=>{if(!hidingSent)setConfirmSent(v)}} title={(sentView==="trash"?"Galutinai ištrinti ":"Perkelti į šiukšlinę ")+marked.length+" išsiųstus pranešimus?"} text={sentView==="trash"?"Jūsų kopijos atkurti nebegalėsite. Gavėjų kopijos ir jų pokalbio istorija išliks. Bendri duomenys pašalinami tik kai jų nebereikia nė vienam dalyviui.":"Pranešimai bus perkelti tik į jūsų šiukšlinę. Gavėjų kopijos ir suplanuoti pranešimai nepaveikiami."} confirmLabel={sentView==="trash"?"Ištrinti visam laikui":"Į šiukšlinę"} busy={hidingSent} onConfirm={()=>void hideSent()}/>
    {sentView==="trash"&&<h2 className="flex items-center gap-2 font-bold"><Trash2 className="size-5"/> Ištrintos žinutės ({messages.length})</h2>}
    {loadedScope!==scopeKey&&!error?<LoadingIndicator compact/>:messages.length===0?<p className="rounded-xl border p-4 text-sm text-muted-foreground">{sentView==="trash"?"Šiukšlinė tuščia.":"Pranešimų istorija tuščia."}</p>:
     messages.map(m=>{
      const own=receipts.filter(r=>r.message_id===m.id),choices=answerLabels(m.kind),counts=answerCounts(own);
      const delivered=new Date(m.scheduled_for).getTime()<=Date.now();
      return <article key={m.id} id={"sa-message-"+m.id}
       className={"rounded-xl border bg-card p-4 "+(search.message===m.id?"ring-2 ring-primary/50":"")}>
       <div className="flex flex-wrap items-start justify-between gap-2">
        <label className="flex min-w-0 items-center gap-2">{removable.includes(m.id)&&<input type="checkbox" aria-label={"Pažymėti "+m.title} checked={marked.includes(m.id)} disabled={hidingSent} onChange={e=>setMarkedSent(prev=>e.target.checked?[...new Set([...prev,m.id])]:prev.filter(id=>id!==m.id))}/>}<strong>{m.title}</strong></label>
        <span className="rounded-full bg-muted px-2 py-1 text-xs">{sentView==="trash"?"Ištrinta":delivered?"Išsiųsta programėlėje":"Suplanuota"}</span>
       </div>
       <p className="mt-2 text-xs text-muted-foreground">Nuo: <strong>{labels.get(m.sender_id)||"Paskyra "+m.sender_id.slice(0,8)}</strong></p>
       <p className="mt-1 text-xs text-muted-foreground">Kam: <strong>{own.map(r=>labels.get(r.recipient_id)||"Paskyra "+r.recipient_id.slice(0,8)).join(", ")||"Gavėjų įrašų nėra"}</strong></p>
       <p className="mt-2 whitespace-pre-wrap break-words text-sm">{m.body}</p>
       <p className="mt-2 text-xs text-muted-foreground">Laikas: {new Date(m.scheduled_for).toLocaleString("lt-LT",{timeZone:"Europe/Vilnius"})}</p>
       {choices&&<div className="mt-3 space-y-2 rounded-lg border p-3"><div className="flex justify-between gap-2 text-sm font-semibold"><span>Gavėjų atsakymai</span><span>{counts.yes+counts.no} iš {counts.total}</span></div>{counts.total>0&&<div className="flex h-2 overflow-hidden rounded-full bg-muted"><span className="bg-primary" style={{width:100*counts.yes/counts.total+"%"}}/><span className="bg-destructive" style={{width:100*counts.no/counts.total+"%"}}/></div>}<div className="flex flex-wrap justify-between gap-2 text-xs"><span className="text-primary">{choices[0]}: {counts.yes}</span><span className="text-destructive">{choices[1]}: {counts.no}</span><span className="text-muted-foreground">Neatsakė: {counts.pending}</span></div></div>}
       <div className="mt-3 space-y-1">
        {own.map(r=><div key={r.id} id={"sa-reply-"+r.id}
          className={"text-sm "+(search.receipt===r.id?"rounded-md bg-primary/5 p-2 ring-2 ring-primary/40":"")}>
         {labels.get(r.recipient_id)||"Gavėjas"}: <strong>{r.response?(answerLabel(m.kind,r.response)||"Atsakyta"):delivered&&choices?"Neatsakė":r.read_at?"Perskaitė":delivered?"Neperskaitė":"Laukia siuntimo"}</strong>
         {r.responded_at?" · "+new Date(r.responded_at).toLocaleString("lt-LT"):r.read_at?" · "+new Date(r.read_at).toLocaleString("lt-LT"):""}
         {r.push_status&&<PushStatus status={r.push_status} code={r.push_code}/>}
         {r.reply_text&&<PushStatus status={r.reply_push_status} code={r.reply_push_code}/>}
         <MessageThread org={org} receipt={r} side="sender" allowed={delivered&&m.sender_id===session.user.id&&sentView==="sent"} canReply={delivered&&m.sender_id===session.user.id&&sentView==="sent"} onRefresh={refresh}/> 
        </div>)}
       </div>
      </article>;
     })}
   </section>}
  </>}
  {!canSend&&<StaffInbox view={trashOnly?"trash":"gauti"} targetMessageId={!trashOnly&&search.tab==="gauti"?search.message:undefined}/>}
 </div>;
}
