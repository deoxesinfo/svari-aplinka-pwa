import {useEffect,useRef,useState} from "react";
import {Upload} from "lucide-react";
import {Button} from "@/components/ui/button";
import {Dialog,DialogContent,DialogHeader,DialogTitle,DialogDescription,DialogFooter} from "@/components/ui/dialog";
import {useCoreData} from "@/lib/core-data";
import {useWorkspace} from "@/lib/workspace";
import {holdUpdate,pendingPhotos} from "@/lib/pwa-update-contract.mjs";
import {readAccessWorkbook} from "@/lib/access-import-xlsx";
const reasons:Record<string,string>={"unmatched-address":"Adresas nerastas","ambiguous-address":"Keli adresų atitikmenys","inactive-address":"Objektas neaktyvus arba netinkamo tipo","territory-first-only":"Teritorijai naudojamas tik 1 laiptinės kodas","territory-info-review":"Teritorijos bendrą informaciją reikia patikrinti","unknown-entrance":"Laiptinė nenurodyta arba neatitinka esamos","invalid-existing":"Esamos laiptinės struktūrą būtina peržiūrėti","invalid-code":"Kodo formatą būtina patikrinti","conflict":"Nesutampanti informacija – palikta nepakeista"};
export function AccessImportDialog(){
 const {session}=useWorkspace(),{busy,refresh}=useCoreData();
 const allowed=session.role==="admin"&&["people","addresses","jobs","calendar"].every(k=>session.permissions?.[k]==="edit");
 const [open,setOpen]=useState(false),[working,setWorking]=useState(false),[plan,setPlan]=useState<any>(null),[error,setError]=useState(""),[done,setDone]=useState(""),[confirmed,setConfirmed]=useState(false),[uncertain,setUncertain]=useState(false);
 const rows=useRef<any[]>([]),lock=useRef(false);const scope=session.organization.id+":"+session.user.id;
 useEffect(()=>{rows.current=[];setPlan(null);setConfirmed(false);setOpen(false);setError("");setDone("");setUncertain(false)},[scope]);
 function reset(){rows.current=[];setPlan(null);setConfirmed(false);setError("");setDone("");setUncertain(false);}
 async function review(file:File){
  if(!allowed||busy||lock.current||pendingPhotos())return;reset();lock.current=true;setWorking(true);const release=holdUpdate();
  try{rows.current=await readAccessWorkbook(file);const result=await request({action:"reviewAccessImport",rows:rows.current});if(result.readOnly!==true||typeof result.digest!=="string")throw Error("INVALID");setPlan(result);}
  catch{rows.current=[];setError("Nepavyko nuskaityti arba sutikrinti Excel failo. Duomenys neįrašyti.");}
  finally{lock.current=false;setWorking(false);release();}
 }
 async function request(command:any){const c=new AbortController(),timer=setTimeout(()=>c.abort(),45000);try{const r=await fetch("/api/workspace/addresses",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(command),credentials:"same-origin",cache:"no-store",redirect:"error",referrerPolicy:"no-referrer",signal:c.signal});const v=await r.json();if(!r.ok||v?.ok!==true)throw Error(v?.code??"INVALID");return v;}finally{clearTimeout(timer);}}
 async function apply(){
  if(!allowed||busy||lock.current||!plan?.counts.changedAddresses||!confirmed||uncertain||pendingPhotos())return;
  lock.current=true;setWorking(true);const release=holdUpdate();
  try{const r=await request({action:"applyAccessImport",rows:rows.current,digest:plan.digest,confirmed:true});if(r.readOnly!==false||r.counts?.addedFields!==plan.counts.addedFields||r.counts?.changedAddresses!==plan.counts.changedAddresses)throw Error("INVALID");setDone("Papildyta objektų: "+r.counts.changedAddresses+" · laukų: "+r.counts.addedFields);rows.current=[];setPlan(null);setConfirmed(false);}
  catch{setUncertain(true);setError("Importo rezultatas nepatvirtintas arba duomenys pasikeitė. Atnaujinkite objektus ir iš naujo sutikrinkite; nekartokite seno patvirtinimo.");}
  finally{lock.current=false;setWorking(false);release();refresh();}
 }
 if(!allowed)return null;
 return <><Button variant="outline" onClick={()=>{reset();setOpen(true)}}><Upload/>Importuoti kodus ir vandenį</Button><Dialog open={open} onOpenChange={v=>{if(!lock.current){setOpen(v);if(!v)reset()}}}><DialogContent className="max-w-2xl"><DialogHeader><DialogTitle>Laiptinių kodų ir vandens importas</DialogTitle><DialogDescription>Pasirinkite originalų LAIPTINĖS.xlsx. Sutikrinami visi septyni skirtukai. Esami kodai, laiptinių skaičius, priskyrimai ir kiti duomenys nekeičiami.</DialogDescription></DialogHeader><input type="file" accept=".xlsx" disabled={working||busy} onChange={e=>{const f=e.target.files?.[0];if(f)void review(f);e.target.value=""}}/>{working&&<p role="status">Tikrinama / saugoma…</p>}{error&&<p role="alert" className="text-sm text-destructive">{error}</p>}{done&&<p className="text-sm text-primary">{done}</p>}{plan&&<div className="space-y-3"><div className="grid grid-cols-2 gap-2 text-sm"><div>Šaltinio eilutės: <strong>{plan.counts.rows}</strong></div><div>Rasti objektai: <strong>{plan.counts.matchedAddresses}</strong></div><div>Sutampantys laukai: <strong>{plan.counts.matchedFields}</strong></div><div>Papildomi laukai: <strong>{plan.counts.addedFields}</strong></div><div>Konfliktai: <strong>{plan.counts.conflicts}</strong></div><div>Neaiškūs įrašai: <strong>{plan.counts.unresolved}</strong></div></div><details><summary className="cursor-pointer">Papildomi objektai ({plan.counts.changedAddresses})</summary><div className="max-h-40 overflow-auto divide-y">{plan.changes.map((c:any,i:number)=><p key={i} className="py-2 text-sm">{c.street}, {c.city} · {c.fields} lauk.</p>)}</div></details><details><summary className="cursor-pointer">Neatitikimai ({plan.notices.length})</summary><div className="max-h-48 overflow-auto divide-y">{plan.notices.map((n:any,i:number)=><p className="py-2 text-sm" key={i}>{n.street} · {n.number??"?"} laipt. · {reasons[n.reason]??n.reason} {n.field??""}<span className="block text-xs text-muted-foreground">{n.source}</span></p>)}</div></details><label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/>Patvirtinu tik trūkstamų, vienareikšmiškai susietų laukų papildymą.</label></div>}<DialogFooter><Button variant="outline" disabled={working} onClick={()=>{setOpen(false);reset()}}>Uždaryti</Button><Button disabled={working||busy||!confirmed||!plan?.counts.changedAddresses||uncertain} onClick={()=>void apply()}>Patvirtinti papildymą</Button></DialogFooter></DialogContent></Dialog></>;
}
