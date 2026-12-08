import {useEffect,useRef,useState} from "react";
import {Button} from "@/components/ui/button";
import {Dialog,DialogContent,DialogDescription,DialogHeader,DialogTitle} from "@/components/ui/dialog";
import {useCoreData,type CoreAddress} from "@/lib/core-data";
import {useWorkspace} from "@/lib/workspace";
import {reviewSourceManifest} from "@/lib/bulk-import-preview.mjs";
const MAX_BYTES=2*1024*1024;
type Review=ReturnType<typeof reviewSourceManifest>;
const labels:Record<string,string>={people:"Darbuotojai",phones:"Telefonai",primary:"Pagrindiniai adresai",additional:"Papildomi adresai",existing:"Esami adresai",archived:"Archyvuoti / pašalinti adresai",entrances:"Laiptinės",withCode:"Laiptinės su kodais",withFloor:"Laiptinės su aukštų skaičiumi",assignments:"Priskyrimai",reviewAssignments:"Priskyrimai, kuriuos reikia peržiūrėti",sourceReviews:"Šaltinių pastabos"};
const descriptions:Record<string,string>={PERSON_STALE_OR_INVALID:"Pasikeitęs arba netinkamas darbuotojas",PERSON_CODE_DUPLICATE:"Pasikartojantis darbuotojo kodas",PERSON_SOURCE_REVIEW:"Darbuotojo atitikmenį reikia peržiūrėti",OBJECT_DUPLICATE_OR_INVALID:"Pasikartojantis arba netinkamas objektas",LIVE_ADDRESS_AMBIGUOUS:"Keli esami adresų atitikmenys",EXISTING_ARCHIVED_DO_NOT_RESTORE:"Archyvuoto adreso automatiškai neatkurti",OBJECT_SOURCE_REVIEW:"Objekto šaltinį reikia peržiūrėti",ASSIGNMENT_REVIEW_OR_START_DATE_REQUIRED:"Patikrinti grafiką ar nustatyti pradžios datą",ASSIGNMENT_INVALID_OR_DUPLICATE:"Netinkamas arba pasikartojantis priskyrimas",ASSIGNMENT_DAYS_INVALID:"Netinkamos savaitės dienos",ADDRESS_ENTRANCES_INVALID:"Netinkami laiptinių duomenys",ADDRESS_AREA_INVALID:"Netinkamas teritorijos plotas",ADDRESS_INFO_INVALID:"Netinkamas informacinis laukas"};
export function ImportPreviewDialog(){
 const {session}=useWorkspace(),{data,busy}=useCoreData();
 const allowed=session.role==="admin"&&["people","addresses","jobs","calendar"].every(k=>session.permissions?.[k]==="edit");
 const [open,setOpen]=useState(false),[loading,setLoading]=useState(false),[result,setResult]=useState<Review|null>(null),[error,setError]=useState("");
 const controller=useRef<AbortController|null>(null),snapshot=useRef(data);snapshot.current=data;
 function clear(){controller.current?.abort();controller.current=null;setResult(null);setLoading(false);setError("");}
 useEffect(()=>()=>{controller.current?.abort()},[]);
 useEffect(()=>{clear();setOpen(false)},[session.organization.id,session.user.id]);
 // A fresh data snapshot invalidates previously displayed results.
 useEffect(()=>{clear()},[data]);
 async function inspect(file:File){
  clear();if(!allowed||busy||file.size<2||file.size>MAX_BYTES){setError("Pasirinkite iki 2 MB dydžio JSON peržiūros failą.");return}
  const c=new AbortController();controller.current=c;setLoading(true);const baseline=snapshot.current;
  const timer=setTimeout(()=>c.abort(),20000);
  try{
   const manifest=JSON.parse(await file.text());
   // GET only. Include restorable old address records in duplicate review.
   const response=await fetch("/api/workspace/addresses?trash=1",{credentials:"same-origin",cache:"no-store",redirect:"error",signal:c.signal});
   const old=await response.json();
   if(!response.ok||old?.ok!==true||old.organizationId!==session.organization.id||!Array.isArray(old.items)||old.items.length>1000)throw Error("ARCHIVE_UNCONFIRMED");
   const addresses=new Map<string,CoreAddress>(baseline.addresses.map(a=>[a.id,a]));
   for(const a of old.items){if(!a||typeof a.id!=="string"||!a.deletedAt)throw Error("ARCHIVE_UNCONFIRMED");if(!addresses.has(a.id))addresses.set(a.id,a);}
   const reviewed=reviewSourceManifest(manifest,{people:baseline.people,addresses:[...addresses.values()],schedules:baseline.schedules});
   if(!c.signal.aborted&&controller.current===c&&snapshot.current===baseline)setResult(reviewed);
  }catch{if(!c.signal.aborted&&controller.current===c)setError("Failo arba esamos sistemos duomenų nepavyko patvirtinti. Jokie duomenys neįrašyti.");}
  finally{clearTimeout(timer);if(controller.current===c){controller.current=null;setLoading(false);if(c.signal.aborted)setError("Peržiūra nutraukta. Jokie duomenys neįrašyti.");}}
 }
 if(!allowed)return null;
 return <><Button type="button" variant="outline" disabled={busy} onClick={()=>{clear();setOpen(true)}}>Importo peržiūra</Button><Dialog open={open} onOpenChange={v=>{if(!v)clear();setOpen(v)}}><DialogContent className="max-h-[90dvh] w-[calc(100vw-1rem)] max-w-lg overflow-y-auto"><DialogHeader><DialogTitle>Duomenų importo peržiūra</DialogTitle><DialogDescription>Patikrinkite parengtą JSON suvestinę. Failo turinys nesiunčiamas į serverį; šis veiksmas nieko neįrašo.</DialogDescription></DialogHeader><label className="grid gap-2 text-sm">Pasirinkite importo suvestinę<input className="max-w-full" type="file" accept=".json,application/json" disabled={busy||loading} onChange={e=>{const f=e.currentTarget.files?.[0];e.currentTarget.value="";if(f)void inspect(f)}}/></label>{loading&&<p role="status">Tikrinami duomenys…</p>}{error&&<p role="alert" className="text-sm text-destructive">{error}</p>}{result&&<div className="space-y-3"><p className="rounded-lg bg-muted p-3 text-sm">Tik peržiūra. Galutinio importo ir pašalintų techninių objektų dublikatų patikrinimo dar nėra. Esamų įrašų revizijos bus tikrinamos dar kartą prieš realų importą.</p><div className="grid grid-cols-2 gap-2">{Object.entries(labels).map(([k,label])=><div key={k} className="rounded border p-2"><strong className="block text-lg">{String((result.counts as Record<string,number>)[k]??0)}</strong><span className="text-xs">{label}</span></div>)}</div><p role="status" className="text-sm">Klaidos: {result.errors.length} · Pastabos: {result.warnings.length}</p>{[...result.errors,...result.warnings].slice(0,100).map((w:{section:string;index:number;code:string},i:number)=><p key={i} className="text-xs">{({people:"Darbuotojai",objects:"Objektai",assignments:"Priskyrimai"} as Record<string,string>)[w.section]??"Įrašas"} #{w.index+1}: {descriptions[w.code]??"Reikia patikrinti šaltinio duomenis"}</p>)}{result.errors.length+result.warnings.length>100&&<p className="text-xs">Rodomos pirmos 100 pastabų.</p>}</div>}<Button type="button" variant="outline" onClick={()=>{clear();setOpen(false)}}>Uždaryti</Button></DialogContent></Dialog></>;
}
