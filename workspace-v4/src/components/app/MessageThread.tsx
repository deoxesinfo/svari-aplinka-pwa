import {useRef,useState} from "react";
import {Send,Check,MessageCircle} from "lucide-react";
import {safeDiagnosticCode,pushDeliveryLabel} from "@/lib/push-diagnostics.mjs";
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
 const unread=replies.filter(r=>r.id!=="legacy"&&r.side!==side&&!r.read_at).map(r=>r.id);
 async function send(){
  const value=text.trim();if(lock.current||!canReply||!remaining||!value||value.length>300)return;
  if(pending.current&&pending.current.text!==value){setError("Ankstesnis siuntimas nepatvirtintas. Pirma atnaujinkite pokalbį.");return;}
  lock.current=true;setBusy(true);setError("");
  if(!pending.current)pending.current={text:value,id:crypto.randomUUID()};
  try{await sendThreadReply(org,receipt.id,side,pending.current.id,value);pending.current=null;setText("");setOpen(false);await onRefresh();}
  catch{setError("Siuntimas nepatvirtintas. Pakartokite tą patį atsakymą arba atnaujinkite pokalbį.");}
  finally{lock.current=false;setBusy(false);}
 }
 async function read(){
  if(lock.current||!allowed||!unread.length)return;lock.current=true;setBusy(true);setError("");
  try{await readThreadReplies(org,receipt.id,side,unread);await onRefresh();}
  catch{setError("Perskaitymo būsena nepatvirtinta.");}
  finally{lock.current=false;setBusy(false);}
 }
 return <div className="mt-3 space-y-2 rounded-xl border p-3">
  <div className="flex flex-wrap items-center justify-between gap-2"><strong className="flex items-center gap-1 text-sm"><MessageCircle className="size-4"/> Susirašinėjimas</strong><span className="text-xs text-muted-foreground">{used}/2 jūsų atsakymai</span></div>
  {replies.map(r=><div key={r.id} className={"flex "+(r.side===side?"justify-end":"justify-start")}><div className={"max-w-[88%] min-w-0 rounded-xl px-3 py-2 text-sm "+(r.side===side?"bg-primary text-primary-foreground":"bg-muted")}>
   <p className="text-xs opacity-80">{r.side===side?"Jūs":r.side==="sender"?"Siuntėjas":"Gavėjas"}</p><p className="whitespace-pre-wrap break-words">{r.text}</p><p className="mt-1 text-xs opacity-80">{fmt(r.created_at)}{r.id==="legacy"?"":r.read_at?" · Perskaityta "+fmt(r.read_at):" · Išsaugota"}</p>
   {r.push_status&&<p className="mt-1 text-xs opacity-90">Push: {pushDeliveryLabel(r.push_status,r.push_code,pushLabels)}{r.push_code&&" · "+safeDiagnosticCode(r.push_code)}</p>}
  </div></div>)}
  {allowed&&unread.length>0&&<Button type="button" variant="outline" size="sm" disabled={busy} onClick={()=>void read()}><Check className="size-4"/> Perskaičiau atsakymus ({unread.length})</Button>}
  {canReply&&remaining>0&&<><Button type="button" variant="outline" size="sm" disabled={busy} onClick={()=>setOpen(v=>!v)}>Atsakyti ({remaining} liko)</Button>{open&&<div className="space-y-2"><textarea aria-label="Atsakymas" className="w-full rounded-lg border bg-card p-3 text-base" rows={2} maxLength={300} value={text} disabled={busy||!!pending.current} onChange={e=>setText(e.target.value)}/><Button type="button" size="sm" disabled={busy||!text.trim()} onClick={()=>void send()}><Send className="size-4"/> Siųsti atsakymą</Button></div>}</>}
  {canReply&&!remaining&&<p className="text-xs text-muted-foreground">Panaudoti abu atsakymai.</p>}
  {allowed&&!canReply&&<p className="text-xs text-muted-foreground">Istorija išsaugota. Kitas dalyvis savo kopiją pašalino visam laikui; nauji atsakymai nebesiunčiami.</p>}
  {error&&<p role="alert" className="text-xs text-destructive">{error}</p>}
 </div>;
}
