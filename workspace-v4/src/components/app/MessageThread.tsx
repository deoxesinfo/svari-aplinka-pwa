import {useRef,useState} from "react";
import {Send,Check,CheckCheck,Reply,MessageCircle} from "lucide-react";
import {safeDiagnosticCode,pushDeliveryLabel} from "@/lib/push-diagnostics.mjs";
import {VisibleMessageRead} from "./VisibleMessageRead";
import {Button} from "@/components/ui/button";
import {sendThreadReply,readThreadReplies,type MessageReceipt,type ThreadReply,type ThreadSide} from "@/lib/staff-messages";
const pushLabels:Record<string,string>={sent:"Push paslauga priėmė (gavimas telefone nepatvirtintas)",failed:"Push nepavyko",processing:"Siunčiama",processing_unconfirmed:"Siuntimas nepatvirtintas",expired:"Siuntimo laikas pasibaigė",not_required:"Push nebereikalingas",no_queue:"Eilės įrašo nėra",scheduled:"Suplanuota",no_active_device:"Nėra aktyvaus įrenginio",pending:"Laukia siuntimo"};
const fmt=(v:string)=>!v?"Laikas nežinomas":new Date(v).toLocaleString("lt-LT",{timeZone:"Europe/Vilnius"});
export function MessageThread({org,receipt,side,allowed,canReply=allowed,onRefresh}:{org:string;receipt:MessageReceipt;side:ThreadSide;allowed:boolean;canReply?:boolean;onRefresh:()=>Promise<void>}){
 const [open,setOpen]=useState(false),[text,setText]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const pending=useRef<{text:string;id:string}|null>(null),lock=useRef(false);
 const replies:ThreadReply[]=[...(receipt.thread_replies??[])];
 const legacy=receipt.reply_text?{id:"legacy",side:"recipient" as const,text:receipt.reply_text,created_at:receipt.replied_at??receipt.read_at??"",read_at:null}:null;
 if(legacy)replies.push(legacy);
 replies.sort((a,b)=>a.created_at.localeCompare(b.created_at)||a.id.localeCompare(b.id));
 const used=replies.filter(r=>r.side===side).length,remaining=Math.max(0,2-used);

 async function send(){
  const value=text.trim();if(lock.current||!canReply||!remaining||!value||value.length>300)return;
  if(pending.current&&pending.current.text!==value){setError("Ankstesnis siuntimas nepatvirtintas. Pirma atnaujinkite pokalbį.");return;}
  lock.current=true;setBusy(true);setError("");
  if(!pending.current)pending.current={text:value,id:crypto.randomUUID()};
  try{await sendThreadReply(org,receipt.id,side,pending.current.id,value);pending.current=null;setText("");setOpen(false);window.dispatchEvent(new Event("sa-message-updated"));await onRefresh();}
  catch{setError("Siuntimas nepatvirtintas. Pakartokite tą patį atsakymą arba atnaujinkite pokalbį.");}
  finally{lock.current=false;setBusy(false);}
 }
 async function readVisible(id:string){
  if(!allowed||lock.current)return false;
  await readThreadReplies(org,receipt.id,side,[id]);
  window.dispatchEvent(new Event("sa-message-updated"));
  await onRefresh();return true;
 }
 return <div className="mt-3 min-w-0 space-y-2 rounded-xl border p-3">
  <div className="flex flex-wrap items-center justify-between gap-2"><strong className="flex items-center gap-1 text-sm"><MessageCircle className="size-4"/> Susirašinėjimas</strong><span className="text-xs text-muted-foreground">{used}/2 jūsų atsakymai</span></div>
  {replies.map(r=><div key={r.id} className={"flex "+(r.side===side?"justify-end":"justify-start")}><div className={"max-w-[88%] min-w-0 rounded-xl px-3 py-2 text-sm "+(r.side===side?"bg-primary text-primary-foreground":"bg-muted")}>
   <p className="flex items-center gap-1 text-xs opacity-80">{r.side===side?"Jūs":r.side==="sender"?"Siuntėjas":"Gavėjas"}{allowed&&r.id!=="legacy"&&r.side!==side&&!r.read_at&&<span className="rounded-full bg-primary/10 px-2 py-0.5 font-semibold text-primary">Nauja</span>}</p><VisibleMessageRead identity={org+":"+receipt.id+":"+side+":"+r.id} enabled={allowed&&r.id!=="legacy"&&r.side!==side&&!r.read_at} onRead={()=>readVisible(r.id)}><p className="whitespace-pre-wrap break-words">{r.text}</p></VisibleMessageRead><p className="mt-1 flex flex-wrap items-center gap-1 text-xs opacity-80">{fmt(r.created_at)}{r.side===side&&r.id!=="legacy"&&<>{r.read_at?<><CheckCheck className="size-3"/> Perskaityta</>:<><Check className="size-3"/> Išsaugota</>}</>}</p>

  </div></div>)}
  {replies.some(r=>r.push_status)&&<details className="text-xs text-muted-foreground"><summary className="cursor-pointer">Pristatymo diagnostika</summary>{replies.filter(r=>r.push_status).map(r=><p key={r.id} className="mt-1 break-words">{fmt(r.created_at)} · {pushDeliveryLabel(r.push_status,r.push_code,pushLabels)}{r.push_code&&" · "+safeDiagnosticCode(r.push_code)}</p>)}</details>}
  {canReply&&remaining>0&&<><Button type="button" className="w-full min-h-11 whitespace-normal" disabled={busy} onClick={()=>setOpen(v=>!v)}><Reply className="size-4"/> Atsakyti ({remaining} liko)</Button>{open&&<div className="space-y-2"><textarea aria-label="Atsakymas" className="w-full rounded-lg border bg-card p-3 text-base" rows={2} maxLength={300} value={text} disabled={busy||!!pending.current} onChange={e=>setText(e.target.value)}/><Button type="button" size="sm" disabled={busy||!text.trim()} onClick={()=>void send()}><Send className="size-4"/> Siųsti atsakymą</Button></div>}</>}
  {canReply&&!remaining&&<p className="text-xs text-muted-foreground">Panaudoti abu atsakymai.</p>}
  {allowed&&!canReply&&<p className="text-xs text-muted-foreground">Istorija išsaugota. Šiame pokalbyje atsakyti negalima.</p>}
  {error&&<p role="alert" className="text-xs text-destructive">{error}</p>}
 </div>;
}
