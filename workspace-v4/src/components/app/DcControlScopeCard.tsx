import {useEffect,useRef,useState} from "react";
import {ShieldCheck} from "lucide-react";
import {Button} from "@/components/ui/button";
import {Confirm,inputCls} from "@/components/app/ui-bits";
import {useRouteToast} from "@/lib/route-toast";
import {holdUpdate} from "@/lib/pwa-update-contract.mjs";
const endpoint="/api/workspace/dc-control-scopes";
export const groups=[["objects","Objektai"],["entrances_territory","Laiptinės ir teritorijos"],["jobs","Darbai"],["assignments","Priskyrimai"],["schedules","Darbo grafikai"],["calendar","Kalendorius"],["inspections","Patikrinimai"],["vehicles","Automobiliai"],["fuel","Kuro apskaita"],["vehicle_maintenance","Automobilių priežiūra"],["inventory","Inventorius"],["supplies","Valymo priemonės"],["tools","Įrankiai"],["photos","Nuotraukos"],["object_plans","Objektų planai"],["files","Failai"],["messages","Žinutės"],["announcements","Skelbimai"],["push","Push pranešimai"],["reminders","Priminimai"],["accounts","Paskyros"],["archive_trash","Archyvas ir šiukšliadėžė"],["reports","Ataskaitos"],["storage","Saugyklos"],["diagnostics","Diagnostika"],["settings","Nustatymai"],["audit","Auditas"]] as const;
type Level="read"|"write"|"critical";
export type ScopeValue=Level|{level:Level;expiresAt:number};
type ScopeMap=Record<string,ScopeValue>;
export function formatScopeValue(v:ScopeValue|null|undefined):string{
 if(!v)return "Nesuteikta";
 const l=typeof v==="string"?v:v.level;
 const label=l==="read"?"Skaityti":l==="write"?"Ribotas keitimas":"Skaityti / keisti";
 if(typeof v==="string")return label;
 return (v.expiresAt<=Math.floor(Date.now()/1000)?"Pasibaigusi teisė: ":"")+label+" iki "+new Date(v.expiresAt*1000).toLocaleString("lt-LT",{timeZone:"Europe/Vilnius",dateStyle:"short",timeStyle:"short"})+" (LT); po termino – nesuteikta";
}
type Grant={grantId:string;actorEmail:string;revision:string|null;scopes:ScopeMap};
function canonical(v:ScopeMap){return JSON.stringify(Object.fromEntries(Object.entries(v).sort(([a],[b])=>a.localeCompare(b))));}
export function DcControlScopeCard(){
 const toast=useRouteToast(),[ready,setReady]=useState<boolean|null>(null),[grants,setGrants]=useState<Grant[]>([]),[selected,setSelected]=useState(""),[draft,setDraft]=useState<ScopeMap>({}),[error,setError]=useState(false),[busy,setBusy]=useState(false),[pending,setPending]=useState(false);
 const mounted=useRef(false),lock=useRef(false);
 const current=grants.find(g=>g.grantId===selected),dirty=!!current&&canonical(current.scopes)!==canonical(draft);
 async function load(signal?:AbortSignal,preferred?:string){
  try{const r=await fetch(endpoint,{credentials:"same-origin",cache:"no-store",redirect:"error",signal});const v=await r.json();if(!r.ok||v?.ok!==true||typeof v.ready!=="boolean"||!Array.isArray(v.grants))throw Error("READ");if(!mounted.current||signal?.aborted)return;
   const next:Grant|undefined=v.grants.find((g:Grant)=>g.grantId===preferred)||v.grants[0];setReady(v.ready);setGrants(v.grants);setSelected(next?.grantId||"");setDraft(next?.scopes||{});setError(false);
  }catch{if(mounted.current&&!signal?.aborted)setError(true);}
 }
 useEffect(()=>{mounted.current=true;const c=new AbortController();void load(c.signal);return()=>{mounted.current=false;c.abort();};},[]);
 function choose(id:string){const g=grants.find(g=>g.grantId===id);setSelected(id);setDraft(g?.scopes||{});}
 function change(key:string,level:string){setDraft(old=>{const next={...old};if(level==="none")delete next[key];else if(level==="read"||level==="critical")next[key]=level;return next;});}
 async function save(){
  if(!pending||!current||!dirty||lock.current||error)return;lock.current=true;setBusy(true);const release=holdUpdate(),id=current.grantId;
  try{const r=await fetch(endpoint,{method:"POST",credentials:"same-origin",cache:"no-store",redirect:"error",headers:{"content-type":"application/json"},body:JSON.stringify({action:"replace",grantId:id,expectedRevision:current.revision,scopes:draft,confirmation:"PATVIRTINTI GPT MODULIU TEISES"})});const v=await r.json();if(!r.ok||v?.ok!==true||v.grantId!==id||typeof v.revision!=="string"||canonical(v.scopes)!==canonical(draft))throw Error("WRITE");toast.success("GPT modulių teisės išsaugotos");}
  catch{toast.error("Veiksmas nepatvirtintas. Patikrinkite aktualias teises.");}
  finally{setPending(false);await load(undefined,id);release();lock.current=false;if(mounted.current)setBusy(false);}
 }
 return <section className="card-surface space-y-3 p-5"><h2 className="flex items-center gap-2 font-semibold"><ShieldCheck className="size-5 text-primary"/> GPT Control Center</h2><p className="text-sm text-muted-foreground">Papildomos teisės susietos su esama DC personalo autorizacija. Leidimas nėra funkcijos parengties patvirtinimas. „Skaityti / keisti“ suteikia pilną palaikomų modulio veiksmų valdymą; kritiniai veiksmai vis tiek reikalauja atskiro patvirtinimo. Seni riboti keitimo leidimai lieka galioti, kol juos aiškiai pakeičiate. Atšaukus pagrindinę prieigą, visos papildomos teisės nustoja galioti. Laikinų teisių terminui pasibaigus, modulio prieiga atmetama. Pasirinkta nuolatinė teisė pakeičia laikinąją.</p>
 {error?<><p role="alert" className="text-sm text-destructive">Teisių patikrinti nepavyko.</p><Button variant="outline" disabled={busy} onClick={()=>void load(undefined,selected)}>Atnaujinti</Button></>:ready===null?<p>Tikrinama…</p>:!ready?<p className="text-sm text-muted-foreground">Papildomų teisių saugykla dar neaktyvuota.</p>:!current?<><p>Nėra aktyvios DC personalo autorizacijos.</p><Button variant="outline" onClick={()=>void load()}>Atnaujinti</Button></>:<>
 <label className="block text-sm font-medium">DC paskyra<select className={inputCls+" mt-1"} value={selected} disabled={busy||dirty} onChange={e=>choose(e.target.value)}>{grants.map(g=><option key={g.grantId} value={g.grantId}>{g.actorEmail}</option>)}</select></label>
 <div className="flex flex-wrap gap-2"><Button variant="outline" size="sm" disabled={busy} onClick={()=>setDraft(Object.fromEntries(groups.map(([key])=>[key,"read"])) as ScopeMap)}>Visiems nuolatinis skaitymas</Button><Button variant="outline" size="sm" disabled={busy} onClick={()=>setDraft({})}>Pašalinti papildomas teises</Button></div>
 <div className="space-y-2">{groups.map(([key,label])=><label key={key} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-center gap-2 text-sm"><span className="min-w-0 break-words">{label}</span><select className={inputCls+" min-w-0 text-sm"} disabled={busy} value={typeof draft[key]==="object"?"temporary":draft[key]||"none"} onChange={e=>change(key,e.target.value)}><option value="none">Nesuteikta</option>{typeof draft[key]==="object"&&<option value="temporary" disabled>{formatScopeValue(draft[key])}</option>}<option value="read">Skaityti</option>{draft[key]==="write"&&<option value="write" disabled>Ribotas (senas)</option>}<option value="critical">Skaityti / keisti</option></select></label>)}</div>
 <div className="flex flex-wrap gap-2"><Button disabled={!dirty||busy} onClick={()=>setPending(true)}>Išsaugoti teises</Button><Button variant="outline" disabled={!dirty||busy} onClick={()=>setDraft(current.scopes)}>Atšaukti keitimus</Button></div>
 </>}
 <Confirm open={pending} onOpenChange={o=>{if(!busy)setPending(o)}} title="Patvirtinti GPT modulių teises?" text={(current?.actorEmail||"")+" — pakeisti papildomų modulių teises pagal pasirinktą sąrašą. Personalo prieiga lieka tokia pati."} confirmLabel="Patvirtinti" busy={busy} onConfirm={save}/>
 </section>;
}
