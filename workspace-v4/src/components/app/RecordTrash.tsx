import {useEffect,useRef,useState} from "react";
import {Button} from "@/components/ui/button";
import {useWorkspace} from "@/lib/workspace";
import {useCoreData,type CoreJob} from "@/lib/core-data";
import {useAppConfirm} from "@/components/app/AppConfirmProvider";
import {loadInventory,writeInventory,type InventoryItem} from "@/lib/inventory-client";
import {holdUpdate} from "@/lib/pwa-update-contract.mjs";
import {Link} from "@tanstack/react-router";
type LinkRow={id:string;title:string;trashedAt:string};
const message=(e:unknown)=>e instanceof Error?e.message:"Veiksmas nepatvirtintas.";
function Status({loading,error,count,retry}:{loading:boolean;error:string;count:number;retry:()=>void}){
 return <>{loading?<p role="status" className="text-sm text-muted-foreground">Įkeliama…</p>:error?<p role="alert" className="text-sm text-destructive">{error} <button type="button" className="underline" onClick={retry}>Bandyti dar kartą</button></p>:!count?<p className="text-sm text-muted-foreground">Tuščia.</p>:null}</>;
}
export function RecordTrash(){
 const {session}=useWorkspace();if(session.role!=="admin")return null;
 return <div key={session.organization.id+":"+session.user.id} className="space-y-4"><RemovedJobs/><RemovedCoreRecords org={session.organization.id} kind="addresses"/><RemovedCoreRecords org={session.organization.id} kind="people"/><ArchivedInventory org={session.organization.id}/><RecruitmentTrash org={session.organization.id}/><section className="card-surface space-y-2 p-4"><h2 className="text-lg font-semibold">Pranešimai</h2><p className="text-sm text-muted-foreground">Gautų ir išsiųstų pranešimų šiukšliadėžė yra atskira kiekvienai paskyrai.</p><Link to="/pranesimai" className="text-sm font-medium text-primary underline">Atidaryti pranešimus</Link></section></div>;
}
function RemovedJobs(){
 const {data:{jobs,addresses},busy,mutate}=useCoreData(),ask=useAppConfirm(),[chosen,setChosen]=useState<string[]>([]),[error,setError]=useState(""),[working,setWorking]=useState(false);
 const lock=useRef(false),rows=jobs.filter(j=>!!j.deletedAt);
 async function restore(items:CoreJob[]){
  if(lock.current||busy||!items.length||!await ask({title:"Atkurti "+items.length+" darbų?",text:"Bus atkurti tie patys darbai su jų istorija.",confirmLabel:"Atkurti"}))return;
  if(lock.current)return;lock.current=true;setWorking(true);setError("");let n=0;
  try{for(const j of items){await mutate("jobs",{action:"restoreDeleted",id:j.id,expectedUpdatedAt:j.updatedAt});n++;}}
  catch(e){setError("Atkurta "+n+" iš "+items.length+". "+message(e))}
  finally{lock.current=false;setWorking(false);setChosen([])}
 }
 return <section className="card-surface space-y-3 p-4"><div className="flex items-center justify-between"><h2 className="text-lg font-semibold">Pašalinti darbai</h2><span className="text-sm text-muted-foreground">{rows.length}</span></div>
 {!rows.length&&<p className="text-sm text-muted-foreground">Tuščia.</p>}{error&&<p role="alert" className="text-sm text-destructive">{error}</p>}
 {rows.length>0&&<><p className="text-xs text-muted-foreground">Galutinio darbo ištrynimo mechanizmas dar neaktyvuotas; išlaikomi susiję darbų, grafikų ir nuotraukų duomenys.</p><div className="flex items-center gap-2"><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={rows.every(j=>chosen.includes(j.id))} disabled={busy||working} onChange={e=>setChosen(e.target.checked?rows.map(j=>j.id):[])}/>Visi</label><Button size="sm" variant="outline" disabled={busy||working||!rows.some(j=>chosen.includes(j.id))} onClick={()=>void restore(rows.filter(j=>chosen.includes(j.id)))}>Atkurti pažymėtus</Button></div></>}
 {rows.map(j=><div key={j.id} className="rounded-lg border p-3"><label className="flex items-start gap-2"><input type="checkbox" checked={chosen.includes(j.id)} disabled={busy||working} onChange={e=>setChosen(old=>e.target.checked?[...old,j.id]:old.filter(id=>id!==j.id))}/><span><strong className="text-sm">{addresses.find(a=>a.id===j.addressId)?.street??"Išsaugotas objektas"}</strong><span className="block text-xs text-muted-foreground">{j.date} · {j.type}</span></span></label>{chosen.includes(j.id)&&<Button size="sm" variant="outline" className="mt-2 w-full" disabled={busy||working} onClick={()=>void restore([j])}>Atkurti</Button>}</div>)}</section>;
}
function ArchivedInventory({org}:{org:string}){
 const ask=useAppConfirm(),[rows,setRows]=useState<InventoryItem[]>([]),[rev,setRev]=useState(0),[chosen,setChosen]=useState<string[]>([]),[working,setWorking]=useState(false),[loading,setLoading]=useState(true),[error,setError]=useState("");
 const lock=useRef(false),alive=useRef(true);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false}},[]);
 useEffect(()=>{const c=new AbortController();setLoading(true);setError("");const timer=setTimeout(()=>{if(!c.signal.aborted){setError("Užklausa užtruko.");setLoading(false);}c.abort();},30000);void loadInventory(org,c.signal).then(v=>{if(!c.signal.aborted){setRows(v.archivedItems.filter(i=>{try{const d=JSON.parse(i.details_json);return !!(d._trashAt||d._archivePurgePending)}catch{return false}}));setLoading(false)}}).catch(e=>{if(!c.signal.aborted){setError(message(e));setLoading(false)}}).finally(()=>clearTimeout(timer));return()=>{c.abort();clearTimeout(timer)}},[org,rev]);
 const pending=(i:InventoryItem)=>{try{return Boolean(JSON.parse(i.details_json)._archivePurgePending)}catch{return true}};
 async function change(action:"item_untrash"|"item_delete",items:InventoryItem[]){
  if(lock.current||loading||error||!items.length||action==="item_untrash"&&items.some(pending))return;
  if(!await ask({title:action==="item_untrash"?"Atkurti inventorių?":"Ištrinti inventorių visam laikui?",text:action==="item_untrash"?"Įrašas ir jo failai grįš į inventorių.":"Bus negrįžtamai pašalinti pasirinkti šiukšliadėžės įrašai ir jų susiję failai bei istorija.",confirmLabel:action==="item_untrash"?"Atkurti":"Ištrinti visam laikui",confirmVariant:action==="item_delete"?"destructive":"default"}))return;
  if(lock.current||!alive.current)return;lock.current=true;setWorking(true);setError("");let n=0;const release=holdUpdate();
  try{for(const i of items){if(!alive.current)break;await writeInventory(org,{action,id:i.id,revision:i.revision,...(action==="item_delete"?{confirmed:true}:{})});n++;}}
  catch(e){if(alive.current)setError("Patvirtinta "+n+" iš "+items.length+". "+message(e))}
  finally{release();lock.current=false;if(alive.current){setWorking(false);setChosen([]);setRev(x=>x+1);window.dispatchEvent(new Event("sa-photos-changed"));}}
 }
 const marked=rows.filter(i=>chosen.includes(i.id));
 return <section className="card-surface space-y-3 p-4"><div className="flex items-center justify-between"><h2 className="text-lg font-semibold">Ištrintas inventorius</h2><span className="text-sm text-muted-foreground">{loading||error?"—":rows.length}</span></div><Status loading={loading} error={error} count={rows.length} retry={()=>setRev(x=>x+1)}/>
 {!loading&&!error&&rows.length>0&&<><div className="flex flex-wrap items-center gap-2"><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={marked.length===rows.length} disabled={working} onChange={e=>setChosen(e.target.checked?rows.map(i=>i.id):[])}/>Visi</label><Button size="sm" variant="outline" disabled={working||!marked.length||marked.some(pending)} onClick={()=>void change("item_untrash",marked)}>Atkurti pažymėtus</Button><Button size="sm" variant="destructive" disabled={working||!marked.length} onClick={()=>void change("item_delete",marked)}>Ištrinti pažymėtus</Button></div>{rows.map(i=><div key={i.id} className="rounded-lg border p-3"><label className="flex items-start gap-2"><input type="checkbox" checked={chosen.includes(i.id)} disabled={working} onChange={e=>setChosen(old=>e.target.checked?[...old,i.id]:old.filter(id=>id!==i.id))}/><span><strong className="text-sm">{i.name}</strong><span className="block text-xs text-muted-foreground">{i.archived_at?.slice(0,10)}{pending(i)?" · Trynimas nebaigtas":""}</span></span></label>{chosen.includes(i.id)&&!pending(i)&&<div className="mt-2 flex gap-2"><Button size="sm" variant="outline" disabled={working} onClick={()=>void change("item_untrash",[i])}>Atkurti</Button></div>}</div>)}</>}</section>;
}
function RecruitmentTrash({org}:{org:string}){
 const {busy,mutate}=useCoreData(),ask=useAppConfirm(),[rows,setRows]=useState<LinkRow[]>([]),[chosen,setChosen]=useState<string[]>([]),[rev,setRev]=useState(0),[loading,setLoading]=useState(true),[working,setWorking]=useState(false),[error,setError]=useState("");
 const lock=useRef(false);
 useEffect(()=>{const c=new AbortController(),timer=setTimeout(()=>{if(!c.signal.aborted){setError("Užklausa užtruko.");setLoading(false);}c.abort()},20000);setLoading(true);setError("");void fetch("/api/workspace/recruitment?trash=1",{credentials:"same-origin",cache:"no-store",redirect:"error",signal:c.signal}).then(async r=>{const v=await r.json();if(!r.ok||v?.ok!==true||v.organizationId!==org||!Array.isArray(v.items))throw Error("Skelbimų šiukšliadėžė nepatvirtinta.");if(!c.signal.aborted){setRows(v.items);setLoading(false)}}).catch(e=>{if(!c.signal.aborted){setError(message(e));setLoading(false)}}).finally(()=>clearTimeout(timer));return()=>{c.abort();clearTimeout(timer)}},[org,rev]);
 async function change(action:"restore"|"purge",items:LinkRow[]){
  if(lock.current||busy||loading||error||!items.length||!await ask({title:action==="restore"?"Atkurti skelbimų nuorodas?":"Ištrinti skelbimų nuorodas visam laikui?",text:action==="restore"?"Bus atkurti tie patys įrašai ir jų priminimai.":"Bus pašalintos nuorodos ir su jomis susiję priminimų duomenys.",confirmLabel:action==="restore"?"Atkurti":"Ištrinti visam laikui",confirmVariant:action==="purge"?"destructive":"default"}))return;
  if(lock.current)return;lock.current=true;setWorking(true);setError("");let n=0;
  try{for(const i of items){await mutate("recruitmentLinks",{action,id:i.id,...(action==="purge"?{confirmed:true}:{})});n++;}}
  catch(e){setError("Patvirtinta "+n+" iš "+items.length+". "+message(e))}
  finally{lock.current=false;setWorking(false);setChosen([]);setRev(x=>x+1)}
 }
 const marked=rows.filter(i=>chosen.includes(i.id));
 return <section className="card-surface space-y-3 p-4"><div className="flex items-center justify-between"><h2 className="text-lg font-semibold">Skelbimų nuorodos</h2><span className="text-sm text-muted-foreground">{loading||error?"—":rows.length}</span></div><Status loading={loading} error={error} count={rows.length} retry={()=>setRev(x=>x+1)}/>
 {!loading&&!error&&rows.length>0&&<><div className="flex flex-wrap items-center gap-2"><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={marked.length===rows.length} disabled={busy||working} onChange={e=>setChosen(e.target.checked?rows.map(i=>i.id):[])}/>Visos</label><Button size="sm" variant="outline" disabled={busy||working||!marked.length} onClick={()=>void change("restore",marked)}>Atkurti pažymėtas</Button><Button size="sm" variant="destructive" disabled={busy||working||!marked.length} onClick={()=>void change("purge",marked)}>Ištrinti pažymėtas</Button></div>{rows.map(i=><div key={i.id} className="rounded-lg border p-3"><label className="flex items-start gap-2"><input type="checkbox" checked={chosen.includes(i.id)} disabled={busy||working} onChange={e=>setChosen(old=>e.target.checked?[...old,i.id]:old.filter(id=>id!==i.id))}/><span><strong className="text-sm">{i.title}</strong><span className="block text-xs text-muted-foreground">{i.trashedAt.slice(0,10)}</span></span></label>{chosen.includes(i.id)&&<Button size="sm" variant="outline" className="mt-2 w-full" disabled={busy||working} onClick={()=>void change("restore",[i])}>Atkurti</Button>}</div>)}</>}</section>;
}

type CoreTrashRow={id:string;title?:string;street?:string;updatedAt:string;trashedAt?:string;deletedAt?:string};
function RemovedCoreRecords({org,kind}:{org:string;kind:"addresses"|"people"}){
 const {busy,mutate}=useCoreData(),ask=useAppConfirm(),[rows,setRows]=useState<CoreTrashRow[]>([]),[chosen,setChosen]=useState<string[]>([]),[rev,setRev]=useState(0),[loading,setLoading]=useState(true),[working,setWorking]=useState(false),[error,setError]=useState("");
 const lock=useRef(false),person=kind==="people",marked=rows.filter(i=>chosen.includes(i.id));
 useEffect(()=>{const c=new AbortController(),timer=setTimeout(()=>{if(!c.signal.aborted){setError("Užklausa užtruko.");setLoading(false);}c.abort()},20000);setLoading(true);setError("");void fetch("/api/workspace/"+kind+"?trash=1",{credentials:"same-origin",cache:"no-store",redirect:"error",signal:c.signal}).then(async r=>{const v=await r.json();if(!r.ok||v?.ok!==true||v.organizationId!==org||!Array.isArray(v.items))throw Error("Sąrašas nepatvirtintas.");if(!c.signal.aborted){setRows(v.items);setLoading(false)}}).catch(e=>{if(!c.signal.aborted){setError(message(e));setLoading(false)}}).finally(()=>clearTimeout(timer));return()=>{c.abort();clearTimeout(timer)}},[org,kind,rev]);
 async function restore(items:CoreTrashRow[]){
  if(lock.current||busy||loading||error||!items.length||!await ask({title:"Atkurti "+items.length+" įrašus?",text:person?"Darbuotojai grįš į personalo archyvą.":"Adresai grįš į ankstesnę būseną.",confirmLabel:"Atkurti"}))return;
  if(lock.current)return;lock.current=true;setWorking(true);setError("");let n=0;
  try{for(const i of items){await mutate(kind,{action:person?"restoreTrash":"restoreDeleted",id:i.id,expectedUpdatedAt:i.updatedAt});n++;}}
  catch(e){setError("Atkurta "+n+" iš "+items.length+". "+message(e))}
  finally{lock.current=false;setWorking(false);setChosen([]);setRev(x=>x+1)}
 }
 return <section className="card-surface space-y-3 p-4"><div className="flex items-center justify-between"><h2 className="text-lg font-semibold">{person?"Pašalinti darbuotojai":"Pašalinti adresai"}</h2><span className="text-sm text-muted-foreground">{loading||error?"—":rows.length}</span></div><Status loading={loading} error={error} count={rows.length} retry={()=>setRev(x=>x+1)}/>
 {!loading&&!error&&rows.length>0&&<><p className="text-xs text-muted-foreground">Galutinis šalinimas priklauso nuo susietų įrašų ir istorijos; kol kas galima atkurti.</p><div className="flex flex-wrap items-center gap-2"><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={marked.length===rows.length} disabled={busy||working} onChange={e=>setChosen(e.target.checked?rows.map(i=>i.id):[])}/>Visi</label><Button size="sm" variant="outline" disabled={busy||working||!marked.length} onClick={()=>void restore(marked)}>Atkurti pažymėtus</Button></div>{rows.map(i=><div key={i.id} className="rounded-lg border p-3"><label className="flex items-start gap-2"><input type="checkbox" checked={chosen.includes(i.id)} disabled={busy||working} onChange={e=>setChosen(old=>e.target.checked?[...old,i.id]:old.filter(id=>id!==i.id))}/><span><strong className="text-sm">{i.title??i.street??"Išsaugotas įrašas"}</strong><span className="block text-xs text-muted-foreground">{(i.trashedAt??i.deletedAt??"").slice(0,10)}</span></span></label>{chosen.includes(i.id)&&<Button size="sm" variant="outline" className="mt-2 w-full" disabled={busy||working} onClick={()=>void restore([i])}>Atkurti</Button>}</div>)}</>}</section>;
}
