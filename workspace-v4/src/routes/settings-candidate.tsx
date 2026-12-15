import {CoreDataGate,CoreReadGate,useCoreData,useSessionRouteMemory,type CoreAddress,type CorePerson,type CoreJob} from "@/lib/core-data";
import {SA_RELEASE_VERSION} from "@/lib/release-version";
import {useVersionState,checkPwaNow,reloadPwaNow,deferPwaUpdate,PWA_BUILD_ID,type PwaVersionState} from "@/components/app/PwaUpdate";
import {useWorkspace} from "@/lib/workspace";
import {applicationView} from "@/lib/application-access.mjs";
import {PageHeader,Confirm} from "@/components/app/ui-bits";
import {Button} from "@/components/ui/button";
import {PhotoStorageSummary} from "@/components/app/JobPhotoGallery";
import {DcControlScopeCard} from "@/components/app/DcControlScopeCard";
import {DcPersonnelGrantCard} from "@/components/app/DcPersonnelGrantCard";
import {Link} from "@tanstack/react-router";
import {Database,ShieldCheck,Download,Info,RefreshCw} from "lucide-react";
import {useEffect,useRef,useState} from "react";
import {useRouteToast} from "@/lib/route-toast";
function statusText(s:PwaVersionState){return s.phase==="checking"?"Tikrinama…":s.phase==="current"?"Naudojate naujausią versiją":s.phase==="error"?"Nepavyko patikrinti. Patikrinkite interneto ryšį.":s.phase==="wait"?"Pirma užbaikite išsaugojimą ir uždarykite redagavimo langus.":s.phase==="confirm"?"Neišsaugoti pakeitimai gali būti prarasti. Atnaujinkite tik baigę darbą.":s.phase==="available"?"Yra naujas programėlės leidimas.":"Versija dar nepatikrinta.";}
function ReloadActions({s}:{s:PwaVersionState}){return <div data-sa-update-control="true" className="flex flex-wrap gap-2">{s.phase==="confirm"?<><Button type="button" onClick={()=>reloadPwaNow(true)}>Atnaujinti programėlę</Button><Button type="button" variant="outline" onClick={()=>deferPwaUpdate()}>Vėliau</Button></>:<Button type="button" variant="outline" disabled={s.phase==="checking"} onClick={()=>reloadPwaNow()}>Atnaujinti dabar</Button>}</div>;}
export function PwaUpdateCard(){const s=useVersionState();return <section className="card-surface space-y-3 p-5" data-sa-update-control="true"><h2 className="flex items-center gap-2 font-semibold"><RefreshCw className="size-5 text-primary"/> Programėlės atnaujinimai</h2><dl className="grid gap-2 text-sm"><div className="flex justify-between gap-2"><dt>Įdiegta versija</dt><dd className="font-semibold">{SA_RELEASE_VERSION}</dd></div><div className="flex justify-between gap-2"><dt>Naujausia patikrinta versija</dt><dd className="font-semibold">{s.remoteVersion??"Nepatikrinta"}</dd></div><div className="flex justify-between gap-2"><dt>Automatiniai atnaujinimai</dt><dd>Įjungti</dd></div></dl><Button type="button" variant="outline" disabled={s.phase==="checking"} onClick={()=>checkPwaNow()}><RefreshCw className={s.phase==="checking"?"size-4 animate-spin":"size-4"}/> Tikrinti atnaujinimus</Button><p role="status" className="text-sm text-muted-foreground">{statusText(s)}</p>{s.checkedAt&&<p className="text-xs text-muted-foreground">Tikrinta {new Date(s.checkedAt).toLocaleTimeString("lt-LT")}</p>}{s.remote&&s.remote!==PWA_BUILD_ID&&<ReloadActions s={s}/>}</section>;}

export function SettingsCandidate(){return <SettingsPage/>;}
function SettingsPage(){
 const {session}=useWorkspace();const privateAdmin=session.role==="admin";
 return <div className="space-y-4"><PageHeader title="Nustatymai" subtitle="Programėlės ir paskyros nustatymai"/>
 <div className="grid gap-4 lg:grid-cols-2">
 <CoreReadGate embedded required={["addresses","jobs","people"]}>{data=><CompanyDataSummary data={data}/>}</CoreReadGate>
 <PwaUpdateCard/>
 {privateAdmin&&<SessionPerformanceCard/>}
 {applicationView(session,"storage")&&<PhotoStorageSummary resourceMonitor={privateAdmin}/>}
 {privateAdmin&&<section className="card-surface space-y-2 p-5"><h2 className="font-semibold">GPT Control Center</h2><p className="text-sm text-muted-foreground">DC personalo autorizacija ir individualios modulių teisės.</p><Link to="/nustatymai/gpt" className="text-sm font-medium text-primary underline">Atidaryti GPT Control Center</Link></section>}
 <AccountSecuritySummary/>

 {privateAdmin&&<CoreDataGate embedded><AdminDataExport/></CoreDataGate>}
 {applicationView(session,"history")&&<section className="card-surface space-y-2 p-5"><h2 className="font-semibold">Veiksmų istorija</h2><p className="text-sm text-muted-foreground">Peržiūrimi pagal suteiktas prieigas leidžiami veiksmai.</p><Link to="/istorija" className="text-sm font-medium text-primary underline">Atidaryti veiksmų istoriją</Link></section>}
 <AboutApplication/>

 </div></div>;
}
function CompanyDataSummary({data}:{data:{addresses:CoreAddress[];jobs:CoreJob[];people:CorePerson[]}}){
 const {session}=useWorkspace();return <section className="card-surface space-y-3 p-5"><h2 className="flex items-center gap-2 font-semibold"><Database className="size-5 text-primary"/> Įmonės duomenys</h2><p className="text-sm text-muted-foreground">Bendri duomenys atnaujinami automatiškai atidarius skyrių ir grįžus į programėlę.</p><div className="grid grid-cols-3 gap-2 text-center">{[[applicationView(session,"addresses")?data.addresses.filter(x=>!x.deletedAt).length:"—","Adresai"],[applicationView(session,"jobs")?data.jobs.filter(x=>!x.deletedAt).length:"—","Darbai"],[applicationView(session,"people")?data.people.filter(x=>!x.deletedAt).length:"—","Darbuotojai"]].map(([n,label])=><div key={label} className="rounded-lg bg-muted p-3"><strong className="text-xl">{n}</strong><p className="text-xs text-muted-foreground">{label}</p></div>)}</div></section>;
}
function AdminDataExport(){
 const {session}=useWorkspace(),{data,busy}=useCoreData(),toast=useRouteToast(),[confirm,setConfirm]=useState(false),[exporting,setExporting]=useState(false);
 const url=useRef<string|null>(null);
 useEffect(()=>()=>{if(url.current)URL.revokeObjectURL(url.current)},[]);
 const privateAdmin=session.role==="admin";
 function download(){
  if(!privateAdmin||exporting||busy)return;
  setExporting(true);
  try{
   if(url.current)URL.revokeObjectURL(url.current);
   url.current=URL.createObjectURL(new Blob([JSON.stringify({format:"sa-workspace-export-v1",exportedAt:new Date().toISOString(),addresses:data.addresses,jobs:data.jobs,people:data.people},null,2)],{type:"application/json"}));
   const a=document.createElement("a");a.href=url.current;a.download="svari-aplinka-"+new Date().toISOString().slice(0,10)+".json";document.body.appendChild(a);a.click();a.remove();
   toast.success("Duomenų eksportas paruoštas");
  }catch{toast.error("Nepavyko paruošti eksporto");}finally{setExporting(false);setConfirm(false);}
 }

 if(!privateAdmin)return null;
 return <><section className="card-surface space-y-3 p-5"><h2 className="flex items-center gap-2 font-semibold"><Download className="size-5 text-primary"/> Eksportuoti duomenis</h2><p className="text-sm text-muted-foreground">Adresų, darbų ir darbuotojų JSON kopija. Joje gali būti konfidencialių duomenų. Nuotraukos neįtraukiamos. Tai nėra visas atsarginės kopijos ar atkūrimo sprendimas.</p><Button variant="outline" disabled={busy||exporting} onClick={()=>setConfirm(true)}><Download/> Atsisiųsti JSON</Button></section><Confirm open={confirm} onOpenChange={setConfirm} title="Eksportuoti įmonės duomenis?" text="Faile gali būti asmens duomenų ir objektų prieigos informacijos. Laikykite jį saugiai." confirmLabel="Atsisiųsti" busy={exporting} onConfirm={download}/></>;
}

export function GptSettingsCandidate(){const {session}=useWorkspace();return session.role==="admin"?<div className="space-y-4"><PageHeader title="GPT Control Center"/><Link to="/nustatymai" className="text-sm text-primary underline">Sistemos nustatymai</Link><DcPersonnelGrantCard/><DcControlScopeCard/></div>:<p role="alert">Prieiga nesuteikta.</p>;}

function AccountSecuritySummary(){const {session}=useWorkspace();return <section className="card-surface space-y-3 p-5"><h2 className="flex items-center gap-2 font-semibold"><ShieldCheck className="size-5 text-primary"/> Paskyra ir saugumas</h2><p className="text-sm text-muted-foreground">Prisijungta: {session.user.displayName||"Naudotojas"}. Darbuotojų prieigos valdomos pagal paskyroms suteiktas teises.</p><Link to="/paskyra" className="text-sm font-medium text-primary underline">Mano paskyra</Link>{session.role==="admin"&&<p><Link to="/paskyru-valdymas" className="text-sm font-medium text-primary underline">Darbuotojų prieigos</Link></p>}</section>;}
function AboutApplication(){return <section className="card-surface space-y-2 p-5"><h2 className="flex items-center gap-2 font-semibold"><Info className="size-5 text-primary"/> Apie programėlę</h2><p className="text-sm">Švari Aplinka · {SA_RELEASE_VERSION}</p></section>;}

function SessionPerformanceCard(){const memory=useSessionRouteMemory(),[rows,setRows]=useState(()=>memory.measurements());return <section className="card-surface space-y-3 p-5"><h2 className="font-semibold">Programėlės greičio diagnostika</h2><p className="text-sm text-muted-foreground">Tik šios sesijos matavimai, be asmens duomenų. Užklausos ir pirmo duomenų atvaizdavimo etapai skaičiuojami atskirai. Kadro intervalas nėra viso puslapio renderinimo trukmė.</p><Button variant="outline" size="sm" onClick={()=>setRows(memory.measurements())}>Atnaujinti rodmenis</Button>{rows.length===0?<p className="text-sm">Matavimų dar nėra.</p>:<div className="max-h-60 overflow-auto"><table className="w-full text-left text-xs"><thead><tr><th>Modulis</th><th>Etapas</th><th className="text-right">ms</th></tr></thead><tbody>{rows.slice(-20).reverse().map((r,i)=><tr className="border-t" key={i}><td className="py-1">{r.module}</td><td>{({network:"Užklausa",memory:"Atmintis",deduplicated:"Bendra užklausa","data-ready":"Duomenys paruošti",frame:"Kadro intervalas","core-read":"Bendri duomenys",error:"Klaida"} as Record<string,string>)[r.kind]??r.kind}</td><td className="text-right tabular-nums">{r.ms}</td></tr>)}</tbody></table></div>}</section>;}
