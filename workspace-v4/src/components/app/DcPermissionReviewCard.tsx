import {useEffect,useRef,useState} from "react";
import {ShieldCheck} from "lucide-react";
import {Button} from "@/components/ui/button";
import {Confirm} from "@/components/app/ui-bits";
import {useWorkspace} from "@/lib/workspace";
import {holdUpdate} from "@/lib/pwa-update-contract.mjs";
import {readPermissionDraftHash,validatePermissionDraft} from "@/lib/dc-permission-review.mjs";
import {DcControlScopeCard,groups,formatScopeValue,type ScopeValue} from "@/components/app/DcControlScopeCard";
import {DcPersonnelGrantCard} from "@/components/app/DcPersonnelGrantCard";
const endpoint="/api/workspace/dc-control-scopes";
const titles=new Map<string,string>(groups);
const canonical=(v:Record<string,ScopeValue>)=>JSON.stringify(Object.fromEntries(Object.entries(v).sort(([a],[b])=>a<b?-1:a>b?1:0)));
export function DcPermissionReviewEntry(){
 const [raw,setRaw]=useState(()=>readPermissionDraftHash(window.location.hash));
 useEffect(()=>{const read=()=>setRaw(readPermissionDraftHash(window.location.hash));window.addEventListener("hashchange",read);return()=>window.removeEventListener("hashchange",read)},[]);
 return raw===null?<><DcPersonnelGrantCard/><DcControlScopeCard/></>:<DcPermissionReviewCard key={raw} raw={raw}/>;
}
function DcPermissionReviewCard({raw}:{raw:string}){
 const {session}=useWorkspace();
 const [review,setReview]=useState<ReturnType<typeof validatePermissionDraft>|null>(null),[status,setStatus]=useState("loading"),[pending,setPending]=useState(false),[busy,setBusy]=useState(false);
 const lock=useRef(false),mounted=useRef(false);
 useEffect(()=>{mounted.current=true;const c=new AbortController();
  void (async()=>{try{const r=await fetch(endpoint,{credentials:"same-origin",cache:"no-store",redirect:"error",signal:c.signal});const v=await r.json();if(!r.ok||v?.ok!==true||v.ready!==true)throw Error("READ");const next=validatePermissionDraft(raw,{environment:v.reviewEnvironment,origin:window.location.origin,role:session.role,org:session.organization.id,adminId:session.user.id,grants:v.grants,now:Date.now()});if(mounted.current&&!c.signal.aborted){setReview(next);setStatus("ready")}}catch{if(mounted.current&&!c.signal.aborted)setStatus("invalid")}})();
  return()=>{mounted.current=false;c.abort()};
 },[raw,session.role,session.organization.id,session.user.id]);
 async function save(){
  if(!pending||!review||lock.current||status!=="ready")return;
  if(Date.now()>=Date.parse(review.expiresAt)||review.diff.some(x=>x.after&&typeof x.after==="object"&&x.after.expiresAt<=Math.floor(Date.now()/1000))){setPending(false);setStatus("invalid");return;}
  lock.current=true;setBusy(true);const release=holdUpdate();
  try{const r=await fetch(endpoint,{method:"POST",credentials:"same-origin",cache:"no-store",redirect:"error",headers:{"content-type":"application/json"},body:JSON.stringify({action:"replace",grantId:review.grantId,expectedRevision:review.expectedRevision,scopes:review.after,confirmation:"PATVIRTINTI GPT MODULIU TEISES",review:{id:review.id,org:review.org,adminId:review.adminId,environment:review.environment,issuedAt:review.issuedAt,expiresAt:review.expiresAt}})});const v=await r.json();
   if(!r.ok||v?.ok!==true||v.grantId!==review.grantId||typeof v.revision!=="string"||canonical(v.scopes)!==canonical(review.after))throw Error("WRITE");
   if(mounted.current)setStatus("success");
  }catch{if(mounted.current)setStatus("unconfirmed")}
  finally{release();lock.current=false;if(mounted.current){setBusy(false);setPending(false)}}
 }
 return <section className="card-surface space-y-3 p-5"><h2 className="flex items-center gap-2 font-semibold"><ShieldCheck className="size-5 text-primary"/> GPT teisių patvirtinimas</h2>
 {status==="loading"?<p role="status">Tikrinamos aktualios teisės…</p>:status==="invalid"?<p role="alert">Prašymas netinkamas, pasibaigęs arba teisės pasikeitė. Paprašykite naujos peržiūros.</p>:status==="unconfirmed"?<p role="alert">Rezultatas nepatvirtintas. Nekartokite operacijos – patikrinkite aktualias teises.</p>:status==="success"?<p role="status">Teisės išsaugotos ir patvirtintos.</p>:review&&<>
 <p className="text-sm">Aplinka: <strong>{review.environment==="production"?"LIVE":"TEST"}</strong>. DC paskyra: <strong>{review.actorEmail}</strong>.</p>
 <p className="text-sm text-muted-foreground">Prašymas yra tik pasiūlymas. Patvirtinus bus pakeistos tik žemiau išvardytos papildomos teisės; pagrindinė personalo autorizacija nekeičiama.</p>
 <div className="space-y-2">{review.diff.map(x=><div key={x.module} className="rounded border p-2 text-sm"><strong>{titles.get(x.module)||x.module}</strong><p>{formatScopeValue(x.before)} → {formatScopeValue(x.after)}</p></div>)}</div>
 <p className="text-xs text-muted-foreground">Pasiūlymo galiojimas: {new Date(review.expiresAt).toLocaleTimeString("lt-LT")}. Laikinų teisių atskiri terminai nurodyti prie modulių; po termino teisė nesuteikiama. Pasiūlymo galiojimas nėra suteiktų teisių galiojimo terminas.</p>
 <Button disabled={busy} onClick={()=>setPending(true)}>Patvirtinti teisių pakeitimą</Button>
 </>}
 <a href="#/nustatymai/gpt" className="block text-sm text-primary underline">Grįžti į GPT Control Center</a>
 <Confirm open={pending} onOpenChange={o=>{if(!busy)setPending(o)}} title="Patvirtinti peržiūrėtus GPT leidimus?" text={(review?.environment==="production"?"LIVE":"TEST")+" — "+(review?.actorEmail||"")+". Pakeitimų skaičius: "+(review?.diff.length||0)} confirmLabel="Patvirtinti" busy={busy} onConfirm={save}/>
 </section>;
}
