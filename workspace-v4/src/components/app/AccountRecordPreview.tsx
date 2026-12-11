import {useEffect,useRef,useState} from "react";
import {Button} from "@/components/ui/button";
import {AddressCard} from "./AddressCard";
import {JobIdentity,JobStatusPill,JobDateLine,JobWorker,PersonnelIdentity} from "./SharedRecordPresentation";
import {pendingPhotos,updateHeld,holdUpdate} from "@/lib/pwa-update-contract.mjs";
const modules=[["addresses","Adresai"],["jobs","Darbai"],["calendar","Kalendorius · darbai"],["people","Darbuotojai"]] as const;
export function AccountRecordPreview({target,permissions}:{target:string;permissions:Record<string,string>}){
 const [result,setResult]=useState<any>(null),[error,setError]=useState(""),[busy,setBusy]=useState(false);
 const running=useRef<AbortController|null>(null);
 useEffect(()=>()=>{running.current?.abort();running.current=null;},[]);
 async function read(module:string,after?:string){
  if(running.current||pendingPhotos()||updateHeld())return;
  const c=new AbortController();running.current=c;const timer=setTimeout(()=>c.abort(),15000),release=holdUpdate();setBusy(true);setError("");setResult(null);
  try{
   const r=await fetch("/api/workspace/account-preview",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({target,module,...(after?{after}:{})}),credentials:"same-origin",cache:"no-store",redirect:"error",referrerPolicy:"no-referrer",signal:c.signal});
   const v=await r.json();if(!r.ok||v?.ok!==true||v.target!==target||v.module!==module||!["view","edit"].includes(v.access)||v.audited!==true||!Array.isArray(v.items)||v.items.length>100||!(v.next===null||typeof v.next==="string"&&/^[A-Za-z0-9_-]{1,128}$/.test(v.next)&&v.items.length===100&&v.items.at(-1)?.id===v.next&&(!after||v.next>after))||v.hasMore!==(v.next!==null))throw Error("ACCOUNT_PREVIEW_UNCONFIRMED");
   if(running.current===c&&!c.signal.aborted)setResult({...v,after:after??null});
  }catch{if(running.current===c)setError("Peržiūra nepatvirtinta. Teisės galėjo pasikeisti. Automatiškai nekartojama.");}
  finally{clearTimeout(timer);release();if(running.current===c){running.current=null;setBusy(false);}}
 }
 return <section className="space-y-3 rounded-xl border p-3"><h3 className="font-semibold">Faktinių įrašų peržiūra</h3><p className="text-xs text-muted-foreground">Tik skaitymas pagal pasirinktos paskyros serverio patvirtintas teises. Veiksmai, asmeninės žinutės, privatūs automobiliai ir dokumentai neatidaromi. Peržiūra registruojama istorijoje.</p><div className="flex flex-wrap gap-2">{modules.filter(([key])=>["view","edit"].includes(permissions[key])).map(([key,label])=><Button key={key} type="button" size="sm" variant="outline" disabled={busy} onClick={()=>void read(key)}>{label}</Button>)}</div>
 {busy&&<p role="status" className="text-sm">Tikrinama peržiūra…</p>}{error&&<p role="alert" className="text-sm text-destructive">{error}</p>}
 {result&&<div className="space-y-2"><p className="text-xs text-muted-foreground">Serverio patvirtinta · {result.access==="edit"?"Paskyrai leidžiama redaguoti":"Tik peržiūros teisė"} · {result.items.length} įrašų{result.hasMore?" · yra daugiau":""}</p>{result.items.length===0&&<p className="text-sm">Įrašų nėra.</p>}
 {result.items.map((item:any)=>result.module==="addresses"?<AddressCard key={item.id} address={item} jobCount={null} photoCount={null} inlineAccess showAccessCodes={result.access==="edit"} readOnlyPreview/>:result.module==="people"?<article key={item.id} className="card-surface p-3"><PersonnelIdentity person={item}/></article>:<article key={item.id} className="card-surface space-y-2 p-3"><JobIdentity street={item.street} city={item.city} done={item.status==="atlikta"}/><div className="flex flex-wrap items-center gap-2 text-xs"><JobStatusPill status={item.status}/><JobDateLine date={item.date} startTime={item.startTime}/><JobWorker worker={item.worker}/></div></article>)}<div className="flex flex-wrap gap-2">{result.after&&<Button type="button" size="sm" variant="outline" disabled={busy} onClick={()=>void read(result.module)}>Pirmas puslapis</Button>}{result.hasMore&&<Button type="button" size="sm" variant="outline" disabled={busy} onClick={()=>void read(result.module,result.next)}>Kitas puslapis</Button>}</div></div>}
 </section>;
}
