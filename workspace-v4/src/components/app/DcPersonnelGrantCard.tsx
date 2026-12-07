import {useEffect,useRef,useState} from "react";
import {ShieldCheck} from "lucide-react";
import {Button} from "@/components/ui/button";
import {Confirm,inputCls} from "@/components/app/ui-bits";
import {useRouteToast} from "@/lib/route-toast";
import {holdUpdate} from "@/lib/pwa-update-contract.mjs";
type Grant={id:string;actorId:string;actorEmail:string;createdAt:string};
type Pending={action:"grant";actorId:string;actorEmail:string}|{action:"revoke";id:string;actorEmail:string};
const endpoint="/api/workspace/dc-personnel-grants";
export function DcPersonnelGrantCard(){
 const toast=useRouteToast(),[ready,setReady]=useState<boolean|null>(null),[grants,setGrants]=useState<Grant[]>([]),[text,setText]=useState(""),[pending,setPending]=useState<Pending|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(false);
 const mounted=useRef(false),lock=useRef(false);
 async function load(signal?:AbortSignal){try{const r=await fetch(endpoint,{credentials:"same-origin",cache:"no-store",redirect:"error",signal});const v=await r.json();if(!r.ok||v?.ok!==true||typeof v.ready!=="boolean"||!Array.isArray(v.grants))throw Error("READ");if(mounted.current&&!signal?.aborted){setReady(v.ready);setGrants(v.grants);setError(false);}}catch{if(mounted.current&&!signal?.aborted)setError(true);}}
 useEffect(()=>{mounted.current=true;const c=new AbortController();void load(c.signal);return()=>{mounted.current=false;c.abort();};},[]);
 const parsed=/^DC PERSONNEL ([a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}) ([^@\s]{1,64}@[a-z0-9.-]+\.[a-z]{2,})$/i.exec(text.trim());
 async function save(){
  if(!pending||lock.current||!ready||error)return;lock.current=true;setBusy(true);const release=holdUpdate();
  const c=pending.action==="grant"?{action:"grant",actorId:pending.actorId,actorEmail:pending.actorEmail,confirmation:"SUTEIKTI DC PERSONALUI"}:{action:"revoke",id:pending.id,confirmation:"ATŠAUKTI DC PERSONALĄ"};
  try{const r=await fetch(endpoint,{method:"POST",credentials:"same-origin",cache:"no-store",redirect:"error",headers:{"content-type":"application/json"},body:JSON.stringify(c)});const v=await r.json();if(!r.ok||v?.ok!==true||typeof v.id!=="string")throw Error("WRITE");toast.success(pending.action==="grant"?"DC personalo prieiga suteikta":"DC personalo prieiga atšaukta");setText("");}catch{toast.error("Veiksmas nepatvirtintas. Patikrinkite sąrašą prieš kartodami.");}finally{setPending(null);await load();release();lock.current=false;if(mounted.current)setBusy(false);}
 }
 return <section className="card-surface space-y-3 p-5"><h2 className="flex items-center gap-2 font-semibold"><ShieldCheck className="size-5 text-primary"/> DC personalo prieiga</h2><p className="text-sm text-muted-foreground">Suteikite tik savo patikimai DC paskyrai leidimą valdyti šios įmonės darbuotojų korteles. Tai nėra prisijungimo paskyra ar bendras duomenų bazės leidimas. Prieigą galima bet kada atšaukti.</p>
 {error?<><p role="alert" className="text-sm text-destructive">Prieigos būsenos patikrinti nepavyko.</p><Button variant="outline" disabled={busy} onClick={()=>void load()}>Atnaujinti</Button></>:ready===null?<p className="text-sm text-muted-foreground">Tikrinama…</p>:!ready?<p className="text-sm text-muted-foreground">Autorizacijos saugykla dar neaktyvuota.</p>:<>
 <label className="block text-sm font-medium">DC personalo prieigos prašymas<input className={inputCls+" mt-1"} value={text} onChange={e=>setText(e.target.value)} maxLength={330} placeholder="DC PERSONNEL …" disabled={busy}/></label>
 <Button disabled={busy||!parsed} onClick={()=>{if(parsed)setPending({action:"grant",actorId:parsed[1],actorEmail:parsed[2].toLowerCase()})}}>Suteikti prieigą</Button>
 {grants.length?grants.map(g=><div key={g.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3"><span className="min-w-0 break-all text-sm">{g.actorEmail}</span><Button variant="outline" size="sm" disabled={busy} onClick={()=>setPending({action:"revoke",id:g.id,actorEmail:g.actorEmail})}>Atšaukti</Button></div>):<p className="text-sm text-muted-foreground">Papildomų DC prieigų nėra.</p>}
 </>}
 <Confirm open={!!pending} onOpenChange={o=>{if(!busy&&!o)setPending(null)}} title={pending?.action==="grant"?"Suteikti DC personalo prieigą?":"Atšaukti DC personalo prieigą?"} text={(pending?.actorEmail||"")+(pending?.action==="grant"?" galės peržiūrėti, importuoti, redaguoti ir archyvuoti darbuotojų korteles pagal atskirus patvirtinimus. Suteikite tik jei atpažįstate paskyrą.":" neteks šios papildomos personalo prieigos.")} confirmLabel={pending?.action==="grant"?"Suteikti":"Atšaukti prieigą"} busy={busy} onConfirm={save}/>
 </section>;
}
