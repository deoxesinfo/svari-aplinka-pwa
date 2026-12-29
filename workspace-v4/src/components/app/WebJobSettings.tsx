import {useState,useRef} from "react";
import {Button} from "@/components/ui/button";
import {ChevronDown} from "lucide-react";
const names={"teritorijos-priziuretojas-kaune":"Teritorijos prižiūrėtojas","laiptiniu-valytoja-kaune":"Laiptinių valytoja"};
const types=[["gross","Bruto"],["net","Į rankas"],["gross_bonus","Bruto + priedai"],["net_bonus","Į rankas + priedai"],["both","Bruto ir į rankas"],["custom","Kita – individualus tekstas"]];
type Job={active:boolean;type:string;amount:string;net:string;custom:string};
type Snapshot={revision:number;jobs:Record<string,Job>};
async function api(command?:unknown):Promise<Snapshot>{
 const r=await fetch("/api/workspace/web-jobs"+(command?"":"?fresh="+Date.now()+"-"+Math.random().toString(36).slice(2)),{credentials:"same-origin",cache:"no-store",redirect:"error",...(command?{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(command)}:{})});
 if(!r.ok)throw Object.assign(Error(r.status===409?"Duomenys pasikeitė. Atnaujinkite.":r.status===400?"Patikrinkite atlyginimo laukus.":"Svetainės skelbimai nepasiekiami."),{status:r.status});
 return await r.json();
}
export function WebJobSettings(){
 const [snapshot,setSnapshot]=useState<Snapshot|null>(null),[draft,setDraft]=useState<Record<string,Job>>({}),[error,setError]=useState(""),[busy,setBusy]=useState(false),[saved,setSaved]=useState("");const lock=useRef(false);
 async function reload(){if(lock.current)return;lock.current=true;setBusy(true);setError("");setSaved("");try{const v=await api();setSnapshot(v);setDraft(v.jobs)}catch(e){setError((e as Error).message)}finally{lock.current=false;setBusy(false)}}
 function change(slug:string,value:Partial<Job>){setSaved("");setDraft(d=>({...d,[slug]:{...d[slug],...value}}))}
 async function save(slug:string,toggle?:boolean){
 if(lock.current||!snapshot)return;lock.current=true;setBusy(true);setError("");setSaved("");
 const base=snapshot.jobs[slug];const desired=toggle===undefined?draft[slug]:{...base,active:toggle};
 const keys=(Object.keys(desired) as (keyof Job)[]).filter(k=>desired[k]!==base[k]);let fresh:Snapshot|null=null;
 try{
  for(let attempt=0;attempt<2;attempt++){
   fresh=await api();const latest=fresh.jobs[slug];
   if(keys.some(k=>latest[k]!==base[k]&&latest[k]!==desired[k]))throw Error("Skelbimas buvo pakeistas kitur. Rodomi naujausi duomenys.");
   const job={...latest,...Object.fromEntries(keys.map(k=>[k,desired[k]]))};
   try{
    const v=keys.every(k=>latest[k]===desired[k])?fresh:await api({slug,expectedRevision:fresh.revision,job});
    setSnapshot(v);setDraft(d=>Object.fromEntries(Object.entries(v.jobs).map(([id,value])=>{
     const prior=snapshot.jobs[id];const pending=d[id];
     const keep=(Object.keys(value) as (keyof Job)[]).filter(k=>pending&&prior&&pending[k]!==prior[k]&&!(id===slug&&(toggle===undefined||k==="active")));
     return [id,{...value,...Object.fromEntries(keep.map(k=>[k,pending[k]]))}];
    })));setSaved("Išsaugota svetainėje.");return;
   }catch(e){if((e as Error & {status?:number}).status!==409||attempt===1)throw e;}
  }
 }catch(e){
  try{const v=await api();setSnapshot(v);setDraft(d=>Object.fromEntries(Object.entries(v.jobs).map(([id,job])=>[id,id===slug?job:d[id]??job])))}catch{/* preserve current visible data if unavailable */}
  setError((e as Error).message);
 }finally{lock.current=false;setBusy(false)}
 }
 const field="w-full rounded-md border bg-background px-3 py-2 text-sm";
 return <details className="rounded-xl border bg-card p-3" onToggle={e=>{if(e.currentTarget.open&&!snapshot&&!lock.current)void reload()}}><summary className="flex cursor-pointer list-none items-center justify-between font-semibold">Svetainės skelbimai<ChevronDown className="size-4"/></summary><div className="mt-3 space-y-3">
 {error&&<p role="alert" className="text-sm text-destructive">{error}</p>}{saved&&<p role="status" className="text-sm text-green-600">{saved}</p>}
 {!snapshot?<Button size="sm" variant="outline" disabled={busy} onClick={reload}>{busy?"Kraunama…":"Atnaujinti"}</Button>:Object.entries(names).map(([slug,name])=>{const job=draft[slug];if(!job)return null;return <div key={slug} className="space-y-3 rounded-lg border p-3"><div className="flex items-center justify-between gap-2"><h3 className="font-medium">{name}</h3><button type="button" role="switch" aria-label={name} aria-checked={job.active} disabled={busy} className={job.active?"rounded-full bg-green-600 px-4 py-1 text-sm text-white":"rounded-full bg-muted px-4 py-1 text-sm"} onClick={()=>void save(slug,!job.active)}>{job.active?"ON":"OFF"}</button></div>
 <label className="block text-sm">Atlyginimo tipas<select className={field} disabled={busy} value={job.type} onChange={e=>change(slug,{type:e.target.value})}>{types.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
 {job.type==="custom"?<label className="block text-sm">Atlyginimo tekstas<input className={field} disabled={busy} maxLength={200} value={job.custom} onChange={e=>change(slug,{custom:e.target.value})}/></label>:<label className="block text-sm">{job.type==="both"?"Bruto (€)":"Suma (€)"}<input className={field} disabled={busy} inputMode="decimal" value={job.amount} onChange={e=>change(slug,{amount:e.target.value})}/></label>}
 {job.type==="both"&&<label className="block text-sm">Į rankas (€)<input className={field} disabled={busy} inputMode="decimal" value={job.net} onChange={e=>change(slug,{net:e.target.value})}/></label>}
 <Button size="sm" disabled={busy||JSON.stringify(job)===JSON.stringify(snapshot.jobs[slug])} onClick={()=>save(slug)}>Išsaugoti</Button></div>})}
 {snapshot&&<Button size="sm" variant="ghost" disabled={busy} onClick={reload}>Atnaujinti</Button>}</div></details>;
}
