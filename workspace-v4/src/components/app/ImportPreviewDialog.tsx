import {useEffect,useRef,useState} from "react";
import {Button} from "@/components/ui/button";
import {Dialog,DialogContent,DialogDescription,DialogHeader,DialogTitle} from "@/components/ui/dialog";
import {useCoreData} from "@/lib/core-data";
import {useWorkspace} from "@/lib/workspace";
import {importRejectedBeforeWrite,importCountsConfirmed} from "@/lib/bulk-import-preview.mjs";
const MAX_BYTES=2*1024*1024;
type Notice={section:string;index:number;code:string};
type Review={counts:Record<string,number>;errors:Notice[];warnings:Notice[]};
type ServerPlan={counts:Record<string,number>;review:Review;skipped:Record<string,number>;executable:boolean;digest:string;issuedAt:string;nonce:string};
const labels:Record<string,string>={people:"Atnaujinami darbuotojai",phones:"Telefonai",addresses:"Nauji adresai",entrances:"Laiptinės",schedules:"Nauji grafikai",skipped:"Praleisti įrašai"};
const descriptions:Record<string,string>={PERSON_STALE_OR_INVALID:"Pasikeitęs arba netinkamas darbuotojas",PERSON_CODE_DUPLICATE:"Pasikartojantis darbuotojo kodas",PERSON_SOURCE_REVIEW:"Darbuotojo atitikmenį reikia peržiūrėti",OBJECT_DUPLICATE_OR_INVALID:"Pasikartojantis arba netinkamas objektas",LIVE_ADDRESS_AMBIGUOUS:"Keli esami adresų atitikmenys",EXISTING_ARCHIVED_DO_NOT_RESTORE:"Archyvuoto adreso automatiškai neatkurti",OBJECT_SOURCE_REVIEW:"Objekto šaltinį reikia peržiūrėti",ASSIGNMENT_REVIEW_OR_START_DATE_REQUIRED:"Patikrinti grafiką ar nustatyti pradžios datą",ASSIGNMENT_INVALID_OR_DUPLICATE:"Netinkamas arba pasikartojantis priskyrimas",ASSIGNMENT_DAYS_INVALID:"Netinkamos savaitės dienos",ADDRESS_ENTRANCES_INVALID:"Netinkami laiptinių duomenys",ADDRESS_AREA_INVALID:"Netinkamas teritorijos plotas",ADDRESS_INFO_INVALID:"Netinkamas informacinis laukas"};
export function ImportPreviewDialog(){
 const {session}=useWorkspace(),{data,busy,refresh}=useCoreData();
 const allowed=session.role==="admin"&&["people","addresses","jobs","calendar"].every(k=>session.permissions?.[k]==="edit");
 const [open,setOpen]=useState(false),[loading,setLoading]=useState(false),[result,setResult]=useState<ServerPlan|null>(null),[error,setError]=useState(""),[date,setDate]=useState(""),[includeAdditional,setIncludeAdditional]=useState(false),[file,setFile]=useState<File|null>(null),[confirmed,setConfirmed]=useState(false),[uncertain,setUncertain]=useState(false),[success,setSuccess]=useState("");
 const controller=useRef<AbortController|null>(null),snapshot=useRef(data);snapshot.current=data;
 const manifest=useRef<unknown>(null),inFlight=useRef(false);
 function invalidate(){controller.current?.abort();controller.current=null;manifest.current=null;setResult(null);setConfirmed(false);setError("");setLoading(false);}
 function reset(){invalidate();setFile(null);setDate("");setIncludeAdditional(false);setSuccess("");}
 useEffect(()=>()=>{controller.current?.abort()},[]);
 useEffect(()=>{reset();setUncertain(false);setOpen(false)},[session.organization.id,session.user.id]);
 useEffect(()=>{if(!inFlight.current)invalidate()},[data]);
 async function requestPlan(execute:boolean){
  if(!allowed||busy||inFlight.current||uncertain||!file||!date)return;
  if(execute&&(!result?.executable||!confirmed||!manifest.current))return;
  const approved=result;
  const c=new AbortController();controller.current=c;inFlight.current=true;setLoading(true);setError("");setSuccess("");
  const baseline=snapshot.current,timer=setTimeout(()=>c.abort(),execute?60000:25000);
  try{
   if(file.size<2||file.size>MAX_BYTES)throw Error("FILE_SIZE");
   if(!execute){setResult(null);setConfirmed(false);manifest.current=JSON.parse(await file.text());}
   const payload={manifest:manifest.current,options:{startDate:date,includeAdditional},...(execute?{confirmation:"PATVIRTINU IMPORTĄ",digest:approved?.digest,issuedAt:approved?.issuedAt,nonce:approved?.nonce}:{})};
   const response=await fetch("/api/workspace/import-review",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(payload),credentials:"same-origin",cache:"no-store",redirect:"error",referrerPolicy:"no-referrer",signal:c.signal});
   const body=await response.json();
   if(!response.ok||body?.ok!==true){
    if(execute&&!importRejectedBeforeWrite(response.status,body)){setUncertain(true);setError("Importo rezultatas nepatvirtintas. Patikrinkite veiksmų istoriją. Nekartokite importo. ID: "+approved?.nonce);return;}
    setError(body?.code==="IMPORT_BACKUP_UNVERIFIED"?"Nepavyko patvirtinti atsarginės kopijos. Importas neatliktas.":body?.code==="IMPORT_EXECUTION_DISABLED"?"Importo vykdymas šioje aplinkoje neaktyvuotas.":body?.code==="IMPORT_CONFLICT"||body?.code==="IMPORT_PLAN_INVALID_OR_CHANGED"?"Duomenys arba patvirtinimas pasikeitė. Būtina nauja peržiūra.":"Nepavyko patvirtinti importo plano. Jokie duomenys neįrašyti.");
    if(body?.code==="IMPORT_REVIEW_ERRORS"&&!execute&&body.review){setError("Rasti konfliktai: "+body.review.errors.length+". Importas negalimas.");}
    setResult(null);setConfirmed(false);return;
   }
   if(body.organizationId!==session.organization.id)throw Error("ORG_MISMATCH");
   if(execute){if(body.readOnly!==false||body.auditId!==approved?.nonce||!importCountsConfirmed(approved?.counts,body.counts))throw Error("WRITE_UNCONFIRMED");setResult(null);setConfirmed(false);manifest.current=null;setFile(null);setSuccess("Importas patvirtintas. Darbuotojai: "+body.counts.people+" · Adresai: "+body.counts.addresses+" · Grafikai: "+body.counts.schedules);refresh();}
   else if(!c.signal.aborted&&controller.current===c&&snapshot.current===baseline&&body.readOnly===true&&typeof body.digest==="string"&&Array.isArray(body.review?.errors)&&Array.isArray(body.review?.warnings))setResult(body);
  }catch{if(execute){setUncertain(true);setError("Vykdymo atsakymas nepatvirtintas. Nekartokite importo; patikrinkite veiksmų istoriją. ID: "+approved?.nonce);}else setError("Nepavyko patikrinti failo arba serverio atsakymo. Jokie duomenys neįrašyti.");}
  finally{clearTimeout(timer);if(controller.current===c)controller.current=null;inFlight.current=false;setLoading(false);}
 }
 if(!allowed)return null;
 return <><Button type="button" variant="outline" disabled={busy} onClick={()=>{if(!uncertain)reset();setOpen(true)}}>Importo peržiūra</Button><Dialog open={open} onOpenChange={v=>{if(loading)return;if(!v&&!uncertain)reset();setOpen(v)}}><DialogContent className="max-h-[90dvh] w-[calc(100vw-1rem)] max-w-lg overflow-y-auto"><DialogHeader><DialogTitle>Duomenų importas</DialogTitle><DialogDescription>Pasirinkite JSON suvestinę. Tik paspaudus peržiūros mygtuką failas siunčiamas į šios organizacijos serverį patikrai. Peržiūra nieko neįrašo.</DialogDescription></DialogHeader>
 <label className="grid gap-2 text-sm">Importo suvestinė<input className="max-w-full" type="file" accept=".json,application/json" disabled={busy||loading||uncertain} onChange={e=>{invalidate();setFile(e.currentTarget.files?.[0]??null)}}/></label>
 {file&&<p className="break-all text-xs">{file.name}</p>}
 <label className="grid gap-2 text-sm">Grafikų pradžios data<input type="date" value={date} disabled={loading||uncertain} className="rounded border bg-background p-2" onChange={e=>{invalidate();setDate(e.target.value)}}/></label>
 <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={includeAdditional} disabled={loading||uncertain} onChange={e=>{invalidate();setIncludeAdditional(e.target.checked)}}/>Įtraukti papildomus objektus kaip sustabdytus</label>
 <Button type="button" variant="outline" disabled={busy||loading||uncertain||!file||!date} onClick={()=>void requestPlan(false)}>Patikrinti importo planą</Button>
 {loading&&<p role="status">Tikrinami duomenys…</p>}{error&&<p role="alert" className="text-sm text-destructive">{error}</p>}{success&&<p role="status" className="text-sm">{success}</p>}
 {result&&<div className="space-y-3"><div className="grid grid-cols-2 gap-2">{Object.entries(labels).map(([k,label])=><div key={k} className="rounded border p-2"><strong className="block text-lg">{String(result.counts[k]??0)}</strong><span className="text-xs">{label}</span></div>)}</div>
 <p className="text-sm">Pastabos: {result.review.warnings.length} · Klaidos: {result.review.errors.length}. Esami įrašai neperrašomi.</p>
 {[...result.review.errors,...result.review.warnings].slice(0,100).map((w,i)=><p key={i} className="text-xs">#{w.index+1}: {descriptions[w.code]??"Reikia patikrinti šaltinio duomenis"}</p>)}
 {result.executable?<><p className="text-xs">Planas galioja 15 minučių. Prieš įrašymą serveris patikrins duomenis ir atsarginę kopiją.</p><label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={confirmed} disabled={loading||uncertain} onChange={e=>setConfirmed(e.target.checked)}/>Patvirtinu būtent šį importo planą.</label><Button type="button" disabled={!confirmed||loading||busy||uncertain} onClick={()=>void requestPlan(true)}>Vykdyti importą</Button></>:<p className="rounded-lg bg-muted p-3 text-sm">Importo vykdymas šioje aplinkoje dar neaktyvuotas. Peržiūra saugi.</p>}</div>}
 <Button type="button" variant="outline" disabled={loading} onClick={()=>{if(!uncertain)reset();setOpen(false)}}>Uždaryti</Button></DialogContent></Dialog></>;
}
