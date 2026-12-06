import {useEffect,useRef,useState} from "react";
import {UserRound,Plus,Trash2} from "lucide-react";
import {Button} from "@/components/ui/button";
import type {Person} from "@/lib/types";
import {processAvatar} from "@/lib/process-image";
import {photoPreparationMessage} from "@/lib/photo-browser-codec.mjs";
const path=(id:string)=>"/api/workspace/person-avatar?personId="+encodeURIComponent(id);
export type AvatarDraft=Blob|"remove"|null;
export async function savePersonAvatar(id:string,draft:Exclude<AvatarDraft,null>){
 const c=new AbortController(),timer=setTimeout(()=>c.abort(),30000);
 try{
 const r=await fetch(path(id),{method:"POST",body:draft==="remove"?JSON.stringify({action:"remove"}):draft,headers:{"content-type":draft==="remove"?"application/json":"image/webp"},credentials:"same-origin",cache:"no-store",redirect:"error",referrerPolicy:"no-referrer",signal:c.signal});
 const v=await r.json();if(!r.ok||v?.ok!==true||v.personId!==id||v.removed!==(draft==="remove"))throw Error(v?.code==="AVATAR_TRASH_FIRST"?"Pirmiausia atkurkite arba galutinai pašalinkite ankstesnę profilio nuotrauką šiukšliadėžėje.":"AVATAR_UNCONFIRMED");window.dispatchEvent(new Event("sa-photos-changed"));
 }finally{clearTimeout(timer);}
}
function useAvatar(id:string,revision:number){
 const [state,setState]=useState<{url:string;present:boolean;loading:boolean}>({url:"",present:false,loading:!!id});
 useEffect(()=>{const c=new AbortController();let url="";setState({url:"",present:false,loading:!!id});if(!id)return()=>c.abort();
 const timer=setTimeout(()=>{c.abort();setState(s=>({...s,loading:false}));},15000);
 void fetch(path(id),{credentials:"same-origin",cache:"no-store",redirect:"error",referrerPolicy:"no-referrer",signal:c.signal}).then(async r=>{if(!r.ok||r.headers.get("content-type")!=="image/webp")return;const b=await r.blob();if(!b.size||b.size>524288||c.signal.aborted)return;url=URL.createObjectURL(b);setState({url,present:true,loading:false});}).catch(()=>{}).finally(()=>{clearTimeout(timer);if(!c.signal.aborted)setState(s=>({...s,loading:false}));});
 return()=>{clearTimeout(timer);c.abort();if(url)URL.revokeObjectURL(url);};},[id,revision]);
 return state;
}
export function PersonAvatar({person,size="md",revision=0}:{person:Person;size?:"md"|"lg";revision?:number}){
 const avatar=useAvatar(person.id,revision);
 return <span aria-label={"Profilio nuotrauka: "+person.name} className={"grid shrink-0 place-items-center overflow-hidden rounded-full border bg-primary/10 text-primary "+(size==="lg"?"size-20":"size-11")}>{avatar.url?<img src={avatar.url} alt="" className="h-full w-full object-cover" draggable={false}/>:<UserRound className={size==="lg"?"size-10":"size-5"}/>}</span>;
}
export function PersonAvatarEditor({personId,draft,onChange,busy,onPreparing,revision=0}:{personId:string;draft:AvatarDraft;onChange:(v:AvatarDraft)=>void;busy:boolean;onPreparing:(v:boolean)=>void;revision?:number}){
 const input=useRef<HTMLInputElement>(null),alive=useRef(true);
 const [local,setLocal]=useState(""),[error,setError]=useState(""),[preparing,setPreparing]=useState(false);
 const avatar=useAvatar(personId,revision);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false};},[]);
 useEffect(()=>{if(!draft||draft==="remove"){setLocal("");return;}const u=URL.createObjectURL(draft);setLocal(u);return()=>URL.revokeObjectURL(u)},[draft]);
 const displayed=draft==="remove"?"":local||avatar.url;
 const waiting=!!personId&&avatar.loading;
 async function choose(file?:File){if(!file||preparing||busy||waiting)return;setPreparing(true);onPreparing(true);setError("");try{const b=await processAvatar(file);if(alive.current)onChange(b);}catch(e){if(alive.current)setError(photoPreparationMessage(e instanceof Error?e.message:""));}finally{if(alive.current){setPreparing(false);onPreparing(false);}}}
 return <div className="rounded-xl border bg-background p-3">
 <div className="flex items-center gap-3"><button type="button" disabled={busy||preparing||waiting} onClick={()=>input.current?.click()} aria-label={displayed?"Pakeisti darbuotojo nuotrauką":"Įkelti darbuotojo nuotrauką"} className="sa-person-avatar-editor relative shrink-0 rounded-full bg-primary/10 text-primary"><span className="sa-person-avatar-frame border">{displayed?<img src={displayed} alt="" draggable={false}/>:<UserRound className="size-10"/>}</span><span className="absolute -bottom-1 -right-1 grid size-7 place-items-center rounded-full border-2 border-background bg-primary text-primary-foreground"><Plus className="size-4"/></span></button>
 <div className="min-w-0 flex-1"><p className="font-semibold">Darbuotojo nuotrauka</p><p className="text-xs text-muted-foreground">Neprivaloma</p><Button type="button" variant="outline" size="sm" className="mt-2 h-auto min-h-9 whitespace-normal" disabled={busy||preparing||waiting} onClick={()=>input.current?.click()}>{waiting?"Kraunama…":preparing?"Apdorojama…":displayed?"Pakeisti nuotrauką":"Įkelti nuotrauką"}</Button>{(displayed||draft!==null)&&<Button type="button" variant="ghost" size="sm" disabled={busy||preparing||waiting} onClick={()=>{onChange(avatar.present?"remove":null);setError("")}}><Trash2 className="size-4"/> Pašalinti</Button>}</div></div>
 <input ref={input} type="file" accept="image/*" className="sr-only" aria-label="Pasirinkti darbuotojo nuotrauką" disabled={busy||preparing||waiting} onChange={e=>{const file=e.target.files?.[0];e.target.value="";void choose(file)}}/>
 {error&&<p role="alert" className="mt-2 text-xs text-destructive">{error}</p>}
 </div>;
}
