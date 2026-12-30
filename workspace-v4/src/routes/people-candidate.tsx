import {SmartSelect} from "@/components/ui/smart-select";
import {useSessionViewState} from "@/lib/session-navigation.tsx";
import {useWorkspace} from "@/lib/workspace";
import {applicationPersonnelAction,applicationScheduleEdit,applicationView} from "@/lib/application-access.mjs";
import {Link} from "@tanstack/react-router";
import {DriverDocumentsCard} from "@/components/app/DriverDocumentsCard";
import {LegacyArchivedRecords} from "@/components/app/RecordTrash";
import {RecordShare} from "@/components/app/RecordShare";
import { useCoreShell, CoreShellStatus, type CorePerson } from "@/lib/core-data";
import { useEffect,useMemo,useRef, useState, type FormEvent } from "react";
import { Archive, BriefcaseBusiness, CalendarDays, ExternalLink, Eye, History, House, Link2, Mail, Pencil, Phone, Plus, RotateCcw, Search, Trash2, Users } from "lucide-react";
import {AdReminderCards} from "@/components/app/AdReminderCards";
import {recruitmentCounts} from "@/lib/recruitment-status.mjs";
import {CompactSettingsCard} from "@/components/app/CompactSettingsCard";
import {useRouteToast} from "@/lib/route-toast";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { PageHeader, Field, Pill, Confirm, EmptyState, inputCls, textareaCls } from "@/components/app/ui-bits";
type PersonInput = Omit<Person,"id"|"createdAt"|"employmentPeriods"|"avatarPhotoId">;
import { todayISO } from "@/lib/dates";
import {holdUpdate} from "@/lib/pwa-update-contract.mjs";
import { PersonAvatar, PersonAvatarEditor,savePersonAvatar,type AvatarDraft } from "@/components/app/PersonAvatar";
import {PersonnelIdentity,PersonnelCard} from "@/components/app/SharedRecordPresentation";
import { PersonnelDateField } from "@/components/app/PersonnelDateField";
import {parsePeopleImport} from "@/lib/people-import.mjs";

import {employeeScheduleView,weekStart} from "@/lib/employee-schedule-view.mjs";
import { EmployeeAssignments } from "@/components/app/EmployeeAssignments";
import { PERSON_POSITION_LABEL, PERSON_ROLE_LABEL, personPositionLabel, personGroupLabel, type Person, type PersonRole, type PersonStatus, type PersonPosition } from "@/lib/types";

// Original personnel UI, staged on the V4 branch. Registered in isolated V4.1 Preview candidate.
export function PeopleCandidate(){return <PeoplePage/>;}
export function AnnouncementsCandidate(){return <PeoplePage key="announcements" fixedTab="skelbimai"/>;}
export function PersonnelArchiveCandidate(){return <PeoplePage key="archive" fixedTab="archyvas"/>;}
const ROLES = PERSON_ROLE_LABEL;
const STATUSES: Record<PersonStatus,string>={
  aktyvus:"Aktyvus", atostogos:"Atostogauja", nebedirba:"Nebedirba", kandidatas:"Kandidatas"
};
type Tab = "personalas" | "archyvas" | "skelbimai";
const newPerson=():PersonInput=>({
  name:"",role:"darbuotojas",showPersonnelGroup:true,position:"valytojas",status:"aktyvus",
  startedAt:undefined,endedAt:undefined,notes:"",phone:"",employeeCode:"",positionTitle:"",homeAddress:"",homeCity:"",homeCityOther:""
});
function PeoplePage({fixedTab}:{fixedTab?:Tab}={}){
 const toast=useRouteToast(),{session}=useWorkspace();const privateAdmin=session.role==="admin",canEdit=applicationPersonnelAction(session,"update"),canCreate=applicationPersonnelAction(session,"create"),canArchive=applicationPersonnelAction(session,"archive"),canAssign=applicationScheduleEdit(session);
 const calendarPlanningHome=applicationView(session,"calendar")&&applicationView(session,"people")&&applicationView(session,"addresses");
  const {data:{people,jobs,addresses,recruitmentLinks,schedules:workAssignments},busy,foregroundBusy,mutate,ready,recordPending,recordHidden}=useCoreShell();
  // This page is behind the admin-only CoreDataGate; the account API independently checks admin access.
  const [accountEmails,setAccountEmails]=useState<Record<string,string>|null>(null),[accountInfo,setAccountInfo]=useState<Record<string,{role:string;state:string;active:boolean}>|null>(null),[emailError,setEmailError]=useState(false);
  useEffect(()=>{if(!privateAdmin){setAccountEmails({});setAccountInfo({});return;}if(!ready)return;const c=new AbortController();let live=true;const load=async()=>{try{const r=await fetch("/api/workspace/accounts",{signal:c.signal,credentials:"same-origin",cache:"no-store",redirect:"error",referrerPolicy:"no-referrer"});const v=await r.json();if(!r.ok||v?.ok!==true||!Array.isArray(v.accounts))throw Error("ACCOUNT_EMAIL_UNCONFIRMED");if(live){setAccountEmails(Object.fromEntries(v.accounts.filter((a:any)=>a?.state!=="deleted"&&typeof a.personId==="string"&&typeof a.email==="string"&&a.email).map((a:any)=>[a.personId,a.email])));setAccountInfo(Object.fromEntries(v.accounts.filter((a:any)=>a?.state!=="deleted"&&typeof a.personId==="string"&&["admin","manager","worker"].includes(a.role)&&["active","pending","suspended"].includes(a.state)&&typeof a.active==="boolean").map((a:any)=>[a.personId,{role:a.role,state:a.state,active:a.active}])));setEmailError(false);}}catch{if(live){setAccountEmails(null);setAccountInfo(null);setEmailError(true);}}};void load();return()=>{live=false;c.abort();};},[ready]);
  const accountState=(p:CorePerson)=>{if(!privateAdmin)return "Prieiga nesuteikta";const a=accountInfo?.[p.id];return p.role==="kandidatas"?"Netaikoma":a?({active:"Aktyvi",pending:"Laukia aktyvavimo",suspended:"Sustabdyta"} as Record<string,string>)[a.state]:emailError?"Patikra nepasiekiama":accountInfo===null?"Tikrinama…":"Paskyra nesukurta";};
  const accountRole=(p:CorePerson)=>{const a=accountInfo?.[p.id];return a?({admin:"Administratorius",manager:"Vadybininkas / direktorė",worker:"Darbuotojas"} as Record<string,string>)[a.role]:"—";};
  const registeredEmail=(p:CorePerson)=>accountEmails?.[p.id]??(emailError?"El. pašto patikra nepasiekiama":accountEmails===null?"Tikrinama…":"Paskyra nesukurta");
  const [tab,setTab]=useState<Tab>(()=>fixedTab??(privateAdmin&&location.hash.includes("skelbimai=1")?"skelbimai":"personalas"));
  useEffect(()=>{if(fixedTab)return;const wake=()=>{const legacyAds=privateAdmin&&location.hash.includes("skelbimai=1");setTab(previous=>legacyAds?"skelbimai":previous==="skelbimai"?"personalas":previous)};window.addEventListener("hashchange",wake);window.addEventListener("sa-notification-open",wake);return()=>{window.removeEventListener("hashchange",wake);window.removeEventListener("sa-notification-open",wake)}},[fixedTab]);
  const [search,setSearch]=useSessionViewState("people.search","");
  const [importOpen,setImportOpen]=useState(false),[importText,setImportText]=useState(""),[importError,setImportError]=useState(""),[importing,setImporting]=useState(false);
  const importPreview=useMemo(()=>{try{return {rows:parsePeopleImport(importText),error:""}}catch(e){return {rows:[],error:importText.trim()?(e instanceof Error?e.message:"Netinkamas sąrašas"):""}}},[importText]);
  const importDuplicates=importPreview.rows.filter(row=>people.some(p=>p.name.trim().normalize("NFC").toLocaleLowerCase("lt")===row.name.toLocaleLowerCase("lt")));
  async function importPeople(){if(busy||submitLock.current||!importPreview.rows.length||importPreview.error||importDuplicates.length)return;submitLock.current=true;setImporting(true);setImportError("");const release=holdUpdate();try{const saved=await mutate("people",{action:"createBatch",rows:importPreview.rows});toast.success("Įtraukta darbuotojų: "+saved.people.length);setImportText("");setImportOpen(false);}catch(e){setImportError(relationMessage(e,"Importas nepatvirtintas. Patikrinkite darbuotojų sąrašą prieš kartodami."));}finally{release();submitLock.current=false;setImporting(false);}}
  const [filter,setFilter]=useSessionViewState("people.filter","visi");
  const [shareIds,setShareIds]=useState<string[]>([]);
  const [viewPersonId,setViewPersonId]=useState<string|null>(null);
  const viewedPerson=people.find(p=>p.id===viewPersonId);
  useEffect(()=>setShareIds([]),[tab,filter,search]);
  const [editing,setEditing]=useState<CorePerson|null>(null);
  const [driverBusy,setDriverBusy]=useState(false),[driverComplete,setDriverComplete]=useState<string[]>([]),driverSaveRef=useRef<(()=>Promise<boolean>)|null>(null);
  useEffect(()=>{setDriverComplete([]);if(!privateAdmin||!ready)return;const c=new AbortController();let sequence=0;
   const load=async()=>{const n=++sequence;try{const r=await fetch("/api/workspace/driver-document?summary=1",{credentials:"same-origin",cache:"no-store",redirect:"error",referrerPolicy:"no-referrer",signal:c.signal});const v=await r.json();if(!r.ok||v?.ok!==true||v.organizationId!==session.organization.id||!Array.isArray(v.completePersonIds))throw Error("DRIVER_SUMMARY_UNCONFIRMED");if(!c.signal.aborted&&n===sequence)setDriverComplete(v.completePersonIds.filter((x:unknown)=>typeof x==="string"));}catch{if(!c.signal.aborted&&n===sequence)setDriverComplete([]);}};
   void load();window.addEventListener("sa-driver-document-changed",load);return()=>{c.abort();window.removeEventListener("sa-driver-document-changed",load);};
  },[privateAdmin,ready,session.organization.id,session.user.id]);
  const [opened,setOpened]=useState(false);
  const [avatarDraft,setAvatarDraft]=useState<AvatarDraft>(null),[avatarPreparing,setAvatarPreparing]=useState(false),[avatarSaving,setAvatarSaving]=useState(false),[avatarRevision,setAvatarRevision]=useState<Record<string,number>>({});
  const submitLock=useRef(false);
  const relationMessage=(error:unknown,fallback:string)=>{
    const code=error instanceof Error?error.message:"";
    const messages:Record<string,string>={PERSON_LINKED_ADDRESSES:"Darbuotojas turi susietų adresų ar objektų. Panaikinkite arba perkelkite priskyrimus.",PERSON_LINKED_JOBS:"Darbuotojas turi susietų darbų. Patikrinkite darbų istoriją ir priskyrimus.",PERSON_LINKED_SCHEDULES:"Darbuotojas turi susietų darbo grafikų.",PERSON_LINKED_RULES:"Darbuotojas turi nuolatinių grafikų priskyrimų.",PERSON_LINKED_MANAGER_JOBS:"Vadybininkas turi susietų darbų.",PERSON_LINKED_ACCOUNT_ADDRESSES:"Paskyrai priskirti objektai. Patikrinkite objektų prieigos priskyrimus.",PERSON_LINKED_ACCOUNT_JOBS:"Paskyrai priskirti darbai. Patikrinkite darbo priskyrimus.",PERSON_LINKED_ACCOUNT:"Pakeitimas nesuderinamas su esamos paskyros tapatybe.",PERSON_ACCOUNT_LINK_INVALID:"Netinkamas paskyros ryšys. Patikrinkite paskyrų valdymą.",PERSON_CONFLICT:"Įrašas pasikeitė arba dubliuojasi. Atnaujinkite."};
    return messages[code]||fallback;
  };
  const [archiving,setArchiving]=useState<CorePerson|null>(null);
  const [purging,setPurging]=useState<CorePerson|null>(null);
  const [archiveDate,setArchiveDate]=useState(todayISO());
  const [draft,setDraft]=useState<PersonInput>(newPerson);
  const [adFilter,setAdFilter]=useSessionViewState<"all"|"active"|"inactive">("people.adFilter","all");
  const adCounts=recruitmentCounts(recruitmentLinks);
  const [adTitle,setAdTitle]=useState("");
  const [adUrl,setAdUrl]=useState("");
  const [adNotes,setAdNotes]=useState("");
  const [removeLinkId,setRemoveLinkId]=useState<string|null>(null);

  const filtered=useMemo(()=>people.filter(p=>{
    const inTab=tab==="archyvas" ? p.status==="nebedirba" : p.status!=="nebedirba";
    return inTab && (filter==="visi"||p.role===filter) &&
      (p.name+" "+(p.employeeCode||"")+" "+p.notes+" "+personPositionLabel(p)).toLocaleLowerCase("lt").includes(search.toLocaleLowerCase("lt"));
  }),[people,search,filter,tab]);
  const archived=people.filter(p=>p.status==="nebedirba").length;
  const active=people.filter(p=>p.status==="aktyvus").length;
  const totalHires=people.reduce((sum,p)=>sum+(p.employmentPeriods?.length ?? (p.startedAt?1:0)),0);
  const openForm=(p?:CorePerson)=>{
    if(p?!canEdit:!canCreate)return;
    setEditing(p||null);setAvatarDraft(null);setAvatarPreparing(false);
    setDraft(p?{
      name:p.name,role:p.role,showPersonnelGroup:p.showPersonnelGroup!==false,position:p.position??(p.role==="vadybininkas"?"vadybininkas":"kita"),
      status:p.status,notes:p.notes,phone:p.phone||"",employeeCode:p.employeeCode||"",positionTitle:p.positionTitle||"",homeAddress:p.homeAddress||"",homeCity:p.homeCity||"",homeCityOther:p.homeCityOther||"",startedAt:p.startedAt,endedAt:p.endedAt,
    }:newPerson());
    setOpened(true);
  };
  const changeRole=(role:PersonRole)=>{
    setDraft(d=>({
      ...d,role,showPersonnelGroup:true,
      position:role==="vadybininkas"?"vadybininkas":d.position==="vadybininkas"?"valytojas":d.position,
      status:role==="kandidatas"?"kandidatas":d.status==="kandidatas"?"aktyvus":d.status,
      startedAt:role==="kandidatas"?undefined:d.startedAt,endedAt:role==="kandidatas"?undefined:d.endedAt
    }));
  };
  const changeStatus=(status:PersonStatus)=>{
    setDraft(d=>({
      ...d,status,
      startedAt:(status==="aktyvus"||status==="atostogos") && editing?.status==="nebedirba" ? todayISO() : d.startedAt,
      endedAt:(status==="aktyvus"||status==="atostogos")&&editing?.status==="nebedirba"?undefined:d.endedAt,
    }));
  };
  const submit=async(event:FormEvent)=>{
    event.preventDefault();
    if(editing?!canEdit:!canCreate)return;
    const name=draft.name.trim();
    if(!name){toast.error("Įrašykite vardą");return}
    if(people.some(p=>p.id!==editing?.id&&p.name.toLocaleLowerCase("lt")===name.toLocaleLowerCase("lt"))){
      toast.error("Toks asmuo jau yra – atidarykite jo ankstesnį profilį ir pasirinkite „Grįžo“.");
      return;
    }
    const working=draft.status==="aktyvus"||draft.status==="atostogos";
    if(working && !draft.startedAt&&(editing?.startedAt||editing?.status==="nebedirba")){toast.error("Esamo ar naujo darbo laikotarpio pradžia būtina");return}
    if(draft.startedAt&&draft.endedAt&&draft.endedAt<draft.startedAt){
      toast.error("Darbo pabaiga negali būti ankstesnė už pradžią");return;
    }
    if(editing?.status==="nebedirba" && working && editing.endedAt && draft.startedAt && draft.startedAt <= editing.endedAt){
      toast.error("Naujas darbo laikotarpis turi prasidėti po ankstesnio pabaigos");return;
    }
    const employeeCode=(draft.employeeCode||"").trim();
    if(employeeCode && !/^[0-9]{1,12}$/.test(employeeCode)){
      toast.error("Darbuotojo kodas turi būti iki 12 skaitmenų");return;
    }
    if(employeeCode && people.some(p=>p.id!==editing?.id && p.employeeCode===employeeCode)){
      toast.error("Šis darbuotojo kodas jau naudojamas");return;
    }
    const positionTitle=(draft.positionTitle||"").trim();
    if(positionTitle.length>100){toast.error("Pareigų pavadinimas per ilgas");return;}
    const phone=(draft.phone||"").trim();
    if(phone && (!/^[+()0-9 .-]{6,22}$/.test(phone) || phone.replace(/\D/g,"").length<6)){
      toast.error("Įveskite tinkamą telefono numerį arba palikite lauką tuščią");return;
    }
    if(draft.homeCity==="Kitas"&&!draft.homeCityOther?.trim()){toast.error("Įrašykite miestą arba gyvenvietę");return;}
    const input={...draft,name,phone,employeeCode,positionTitle};
    if(busy||avatarPreparing||driverBusy||submitLock.current)return;
    submitLock.current=true;setAvatarSaving(true);const release=holdUpdate();
    try{const saved=await mutate("people",editing?{action:"update",id:editing.id,expectedUpdatedAt:editing.updatedAt,data:input}:{action:"create",data:input});
      if(privateAdmin&&avatarDraft!==null){try{await savePersonAvatar(saved.person.id,avatarDraft);setAvatarRevision(v=>({...v,[saved.person.id]:(v[saved.person.id]||0)+1}));}catch{setAvatarRevision(v=>({...v,[saved.person.id]:(v[saved.person.id]||0)+1}));toast.error("Profilis išsaugotas, bet nuotraukos išsaugojimas nepatvirtintas. Atidarykite profilį ir patikrinkite nuotrauką.");setAvatarDraft(null);setOpened(false);return;}}
      if(privateAdmin&&editing&&driverSaveRef.current&&!await driverSaveRef.current()){toast.error("Profilis išsaugotas, bet pažymėjimas nepatvirtintas. Patikrinkite dokumentą redagavimo lange.");setAvatarDraft(null);setOpened(false);return;}
      toast.success(editing?"Darbuotojo istorija išsaugota":"Asmuo įtrauktas į registrą");setAvatarDraft(null);setOpened(false);
    }catch(error){toast.error(relationMessage(error,"Išsaugojimas nepatvirtintas. Patikrinkite duomenis."));}finally{release();submitLock.current=false;setAvatarSaving(false);}
  };
  const addAd=async(event:FormEvent)=>{
    event.preventDefault();
    let url:URL;
    try{url=new URL(adUrl.trim())}catch{toast.error("Įveskite pilną HTTPS nuorodą");return}
    if(url.protocol!=="https:"){toast.error("Naudokite tik HTTPS nuorodas");return}
    if(!adTitle.trim()){toast.error("Įveskite skelbimo pavadinimą");return}
    if(busy)return;
    try{await mutate("recruitmentLinks",{action:"create",data:{title:adTitle.trim(),url:url.href,notes:adNotes.trim()}});
      setAdTitle("");setAdUrl("");setAdNotes("");toast.success("Skelbimo nuoroda išsaugota");
    }catch{toast.error("Nuorodos išsaugojimas nepatvirtintas.");}
  };
  const startRehire=(p:CorePerson)=>{
    setTab("archyvas");setEditing(p);
    setDraft({
      name:p.name,role:p.role,showPersonnelGroup:p.showPersonnelGroup!==false,position:p.position??(p.role==="vadybininkas"?"vadybininkas":"valytojas"),
      status:"aktyvus",notes:p.notes,phone:p.phone||"",employeeCode:p.employeeCode||"",positionTitle:p.positionTitle||"",homeAddress:p.homeAddress||"",homeCity:p.homeCity||"",homeCityOther:p.homeCityOther||"",startedAt:todayISO(),endedAt:undefined
    });
    setOpened(true);
  };

  if(!ready)return <div><PageHeader title={tab==="skelbimai"?"Skelbimai":fixedTab==="archyvas"?"Personalo archyvas":"Darbuotojai"} subtitle="Personalas, priskirti objektai ir darbo laikotarpių istorija"/>{tab!=="skelbimai"&&<input className={inputCls} placeholder="Ieškoti darbuotojo…" aria-label="Ieškoti darbuotojo" value={search} onChange={e=>setSearch(e.target.value)}/>}<CoreShellStatus/></div>;
  return <div>
    {tab==="skelbimai"?<PageHeader title="Skelbimai" subtitle="Darbo skelbimų nuorodos ir priminimai"/>:<><PageHeader title={fixedTab==="archyvas"?"Personalo archyvas":"Darbuotojai"} subtitle="Personalas, priskirti objektai ir darbo laikotarpių istorija"
      actions={!fixedTab&&canCreate?<div className="flex flex-wrap gap-2"><Button variant="outline" disabled={busy} onClick={()=>{setImportError("");setImportOpen(true)}}>Importuoti</Button><Button disabled={busy} onClick={()=>openForm()}><Plus/> Pridėti asmenį</Button></div>:undefined}/>
    <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
      {[
        ["Dirbantys",active],["Archyve",archived],["Vadybininkai",people.filter(p=>p.role==="vadybininkas"&&p.status!=="nebedirba").length],["Darbo laikotarpiai",totalHires]
      ].map(([label,value])=><div className="card-surface p-3" key={label}>
        <div className="text-xs text-muted-foreground">{label}</div>
        <div className="mt-1 text-2xl font-bold tabular-nums">{value}</div>
      </div>)}
    </div>
</>}
    {tab==="skelbimai"?<>
      <div className="mb-3 grid grid-cols-3 gap-2">{([["all","Visi"],["active","Aktyvūs"],["inactive","Neaktyvūs"]] as const).map(([v,label])=><button key={v} type="button" aria-pressed={adFilter===v} onClick={()=>setAdFilter(v)} className={"card-surface min-w-0 rounded-lg border p-3 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary "+(adFilter===v?"border-primary bg-primary/10":"border-transparent")}><span className="block text-xs text-muted-foreground">{label}</span><strong className={"mt-1 block text-2xl tabular-nums "+(adFilter===v?"text-primary":"")}>{adCounts[v]}</strong></button>)}</div>
      <CompactSettingsCard className="mb-3" title="Darbo skelbimų nuorodos" subtitle="Pridėti naują skelbimą" icon={Link2}>
        <p className="mb-4 text-sm text-muted-foreground">Įrašykite jau turimą skelbimo nuorodą. Mygtukas „Atidaryti“ vienu paspaudimu nukreips į skelbimo redagavimo ar paskelbimo puslapį. Skelbimai automatiškai nebus talpinami.</p>
        <form onSubmit={addAd} className="grid gap-3">
          <Field label="Skelbimo pavadinimas"><input className={inputCls} value={adTitle} onChange={e=>setAdTitle(e.target.value)} placeholder="Pvz., Ieškome valytojo (-os)"/></Field>
          <Field label="Skelbimo HTTPS nuoroda"><input type="url" className={inputCls} value={adUrl} onChange={e=>setAdUrl(e.target.value)} placeholder="https://..." /></Field>
          <Field label="Pastabos / prisijungimo svetainė"><textarea className={textareaCls} rows={2} value={adNotes} onChange={e=>setAdNotes(e.target.value)} placeholder="Pastabos apie platformą ar paskelbimo datą (be slaptažodžių)"/></Field>
          <div><Button type="submit" disabled={busy}><Plus/> Pridėti nuorodą</Button></div>
        </form>
      </CompactSettingsCard>
      <AdReminderCards links={recruitmentLinks} showWebJobs={privateAdmin} filter={adFilter} onShowAll={()=>setAdFilter("all")} coreBusy={busy} onRemove={setRemoveLinkId} onRename={async(id,title,expectedTitle)=>{try{await mutate("recruitmentLinks",{action:"rename",id,title,expectedTitle});toast.success("Pavadinimas išsaugotas");return true;}catch{toast.error("Pavadinimas nepatvirtintas. Patikrinkite duomenis.");return false;}}} onStatus={async(id,active)=>{try{await mutate("recruitmentLinks",{action:active?"activate":"deactivate",id});toast.success(active?"Skelbimas aktyvuotas":"Skelbimas deaktyvuotas");return true;}catch{toast.error("Skelbimo būsena nepatvirtinta. Patikrinkite duomenis.");return false;}}}/>
    </>:<>
      <div className="mb-4 grid gap-2 sm:grid-cols-[2fr_1fr]">
        <div className="relative"><Search className="absolute left-3 top-3 size-4 text-muted-foreground"/>
          <input className={inputCls+" pl-10"} placeholder="Ieškoti darbuotojo…" aria-label="Ieškoti darbuotojo" value={search} onChange={e=>setSearch(e.target.value)}/></div>
        <SmartSelect className={inputCls} aria-label="Personalo grupė" value={filter} onChange={e=>setFilter(e.target.value)}>
          <option value="visi">Visas personalas</option>
          <option value="darbuotojas">Darbuotojai</option>
          <option value="vadybininkas">Vadybininkai</option>
          <option value="kandidatas">Kandidatai</option>
        </SmartSelect>
      </div>
      {tab==="archyvas"&&<p className="mb-3 rounded-lg border bg-muted/40 p-3 text-sm text-muted-foreground">
        Išėję darbuotojai saugomi archyve su darbo laikotarpiais. Sugrįžus spaudžiama „Grįžo“ – neprarandama ankstesnė istorija.
      </p>}
      <RecordShare records={filtered.filter(p=>shareIds.includes(p.id)).map(p=>({id:p.id,title:p.name,...(p.avatarPhotoId?{photo:{url:"/api/workspace/person-avatar?personId="+encodeURIComponent(p.id),name:"SA-profilis-"+p.id}}:{}),fields:{"Pareigos":personPositionLabel(p)||personGroupLabel(p)||"","Būsena":STATUSES[p.status],"Telefonas":p.phone||"","Darbuotojo kodas":p.employeeCode||"","Darbo pradžia":p.startedAt||"Nežinoma","Gyvenamosios vietos adresas":[p.homeAddress,p.homeCity==="Kitas"?p.homeCityOther:p.homeCity].filter(Boolean).join(", "),"Pastabos":p.notes||""}}))} fields={["Pareigos","Būsena","Telefonas","Darbuotojo kodas","Darbo pradžia","Gyvenamosios vietos adresas","Pastabos"]} defaults={["Pareigos","Būsena"]} disabled={busy} onClear={()=>setShareIds([])}/>
      <div className="space-y-2">{filtered.length?filtered.filter(p=>!recordHidden("people",p.id)).map(p=>{
        const workerJobs=jobs.filter(j=>!j.archivedAt&&!j.deletedAt&&p.role==="darbuotojas"&&j.assignedPersonId===p.id);
        const managerJobs=jobs.filter(j=>!j.archivedAt&&!j.deletedAt&&p.role==="vadybininkas"&&j.managerId===p.id);
        const assigned=p.role==="darbuotojas"?workerJobs:managerJobs;
        const today=todayISO(),summary=employeeScheduleView(workAssignments,addresses,jobs,p.id,weekStart(today),today);
        const buildingCount=p.role==="darbuotojas"?summary.objectCount:new Set(assigned.map(j=>j.addressId).filter(id=>addresses.some(a=>a.id===id&&!a.archivedAt&&!a.deletedAt))).size;
        const periods=p.employmentPeriods||[];
        const permanent=workAssignments.filter(x=>x.person_id===p.id);
        return <PersonnelCard key={p.id} toolbar={<><label className="flex items-center gap-2 text-xs"><input type="checkbox" className="size-5 accent-primary" aria-label={"Pažymėti darbuotoją "+p.name} checked={shareIds.includes(p.id)} disabled={busy} onChange={()=>setShareIds(v=>v.includes(p.id)?v.filter(x=>x!==p.id):[...v,p.id])}/> Pažymėti kortelę</label><div className="ml-auto flex shrink-0 items-center gap-2"><Button type="button" variant="outline" size="icon" className="size-10" aria-label={"Peržiūrėti "+p.name} title="Peržiūrėti" onClick={()=>setViewPersonId(p.id)}><Eye className="size-4"/></Button>{canEdit&&<Button type="button" variant="outline" size="icon" className="size-10" aria-label={"Redaguoti "+p.name} title="Redaguoti" disabled={recordPending("people",p.id)} onClick={()=>openForm(p)}><Pencil className="size-4"/></Button>}</div></>} identity={<PersonnelIdentity person={p} driverLicense={privateAdmin&&driverComplete.includes(p.id)} avatar={<PersonAvatar key={p.id} person={p} revision={avatarRevision[p.id]||0}/>}>
              <div className="mt-1 grid grid-cols-3 gap-1.5 text-center">{[{value:p.role==="darbuotojas"?assigned.filter(j=>j.scheduleId).length:assigned.length,label:p.role==="darbuotojas"?"Darbai pagal grafikus":"Visi darbai"},{value:buildingCount,label:"Objektai"},{value:p.role==="darbuotojas"?summary.ruleCount:permanent.filter(r=>r.active).length,label:"Aktyvūs grafikai"}].map(stat=><div key={stat.label} className="min-w-0 rounded-lg bg-muted/50 px-1 py-2"><strong className="block text-base font-semibold tabular-nums">{stat.value}</strong><span className="block text-[11px] leading-tight text-muted-foreground">{stat.label}</span></div>)}</div>
              {p.phone&&<a href={"tel:"+p.phone.replace(/[^+\d]/g,"")} className="inline-flex items-center gap-1 text-sm font-semibold text-primary underline"><Phone className="size-4"/> {p.phone}</a>}{p.temporaryWorker&&p.contactEmail&&<p className="break-all text-xs text-muted-foreground">{p.contactEmail}</p>}
              {p.role!=="kandidatas"&&<div className="flex items-center gap-1 min-w-0 text-sm text-muted-foreground"><Mail className="size-4 shrink-0"/><span className="break-all">{registeredEmail(p)}</span></div>}
              {(p.homeAddress||p.homeCity)&&<p className="flex items-start gap-1 text-sm text-muted-foreground"><House className="mt-0.5 size-4 shrink-0"/><span className="break-words min-w-0">{[p.homeAddress,p.homeCity==="Kitas"?p.homeCityOther:p.homeCity].filter(Boolean).join(", ")}</span></p>}
              <p className="text-xs leading-relaxed text-muted-foreground">Dirba nuo: {p.startedAt||"Nežinoma"}{p.endedAt&&p.status==="nebedirba"?" · Baigė: "+p.endedAt:""}</p>
            </PersonnelIdentity>} actions={<>{recordPending("people",p.id)&&<span role="status" className="text-xs text-muted-foreground">Vykdomas veiksmas…</span>}{canArchive&&!recordPending("people",p.id)&&(tab==="archyvas"?<Button variant="outline" size="sm" className="min-h-10 w-full gap-1.5 sm:w-auto" onClick={()=>startRehire(p)}><RotateCcw className="size-4"/> Grįžo</Button>
                :<Button variant="outline" size="sm" className="min-h-10 w-full gap-1.5 sm:w-auto" onClick={()=>{setArchiving(p);setArchiveDate(todayISO())}}><Archive className="size-4"/> Į archyvą</Button>)}
              {privateAdmin&&tab==="archyvas"&&<Button variant="destructive" size="sm" disabled={busy||recordPending("people",p.id)} onClick={()=>setPurging(p)}><Trash2 className="size-4"/> Pašalinti</Button>}
              
            </>}>
          {p.role==="darbuotojas"&&(calendarPlanningHome?<Link to="/kalendorius" search={{personId:p.id}} className="mt-2 inline-flex items-center gap-2 text-sm font-semibold text-primary underline"><CalendarDays className="size-4"/> Darbuotojo grafikas – Planavimas</Link>:<EmployeeAssignments person={p} rules={workAssignments} addresses={addresses} jobs={jobs} canEdit={canAssign&&p.status==="aktyvus"&&tab!=="archyvas"}/>)}
          {p.notes&&<p className="mt-2 whitespace-pre-wrap text-sm text-muted-foreground">{p.notes}</p>}
          <details className="mt-3 rounded-lg border p-3">
            <summary className="cursor-pointer text-sm font-semibold"><History className="mr-2 inline size-4"/>Darbo laikotarpių istorija ({periods.length})</summary>
            <div className="mt-2 space-y-1 text-sm">
              {periods.length?periods.map((item,i)=><p key={i} className="flex items-center gap-2"><CalendarDays className="size-4 text-muted-foreground"/>{item.startedAt||"Pradžia nežinoma"} → {item.endedAt||(p.status==="nebedirba"||i<periods.length-1?"Pabaigos data nenurodyta":"Dirba dabar")}</p>)
                :<p className="text-muted-foreground">Istorinio įdarbinimo pradžios duomenų nėra – įveskite rankiniu būdu, kad jie nebūtų išgalvoti.</p>}
            </div>
          </details>
        </PersonnelCard>;
      }):<EmptyState icon={<Users className="size-8"/>} title={tab==="archyvas"?"Archyvas tuščias":"Asmenų nerasta"} text="Pabandykite pakeisti paiešką ar filtrą."/>}</div>
    </>}
    <Dialog open={Boolean(viewedPerson)} onOpenChange={o=>{if(!o)setViewPersonId(null)}}>
      <DialogContent className="sa-person-dialog sm:max-w-lg">
        <DialogHeader><DialogTitle>Darbuotojo kortelė – peržiūra</DialogTitle><DialogDescription>Tik peržiūra. Duomenų pakeisti negalima.</DialogDescription></DialogHeader>
        {viewedPerson&&<div className="sa-person-body space-y-3">
          <PersonnelIdentity person={viewedPerson} avatar={<PersonAvatar person={viewedPerson} revision={avatarRevision[viewedPerson.id]||0}/>}/>
          <dl className="divide-y rounded-lg border px-3 text-sm">{[["Telefonas",viewedPerson.phone],["Kontaktinis el. paštas",viewedPerson.contactEmail],["Paskyra / el. paštas",viewedPerson.role==="kandidatas"?"Netaikoma":registeredEmail(viewedPerson)],["Paskyros būsena",accountState(viewedPerson)],["Paskyros rolė",accountRole(viewedPerson)],["Personalo grupė",personGroupLabel(viewedPerson)],["Pareigos",personPositionLabel(viewedPerson)],["Įrašo sukūrimo data",viewedPerson.createdAt?.slice(0,10)],["Gyvenamoji vieta",[viewedPerson.homeAddress,viewedPerson.homeCity==="Kitas"?viewedPerson.homeCityOther:viewedPerson.homeCity].filter(Boolean).join(", ")],["Darbo pradžia",viewedPerson.startedAt],["Darbo pabaiga",viewedPerson.endedAt],["Laikinas darbuotojas",viewedPerson.temporaryWorker?"Taip":"Ne"]].map(([label,value])=><div key={label} className="grid gap-1 py-2 sm:grid-cols-2"><dt className="text-muted-foreground">{label}</dt><dd className="break-words font-medium">{value||"Neįvesta"}</dd></div>)}</dl>
          {privateAdmin&&viewedPerson.role!=="kandidatas"&&<DriverDocumentsCard key={viewedPerson.id} personId={viewedPerson.id} name={viewedPerson.name} readOnly/>}
          {viewedPerson.role==="darbuotojas"&&(calendarPlanningHome?<Link to="/kalendorius" search={{personId:viewedPerson.id}} className="inline-flex items-center gap-2 text-sm font-semibold text-primary underline" onClick={()=>setViewPersonId(null)}><CalendarDays className="size-4"/> Darbuotojo grafikas – Planavimas</Link>:<EmployeeAssignments person={viewedPerson} rules={workAssignments} addresses={addresses} jobs={jobs} canEdit={false}/>)}
          <details className="rounded-lg border p-3"><summary className="cursor-pointer font-semibold text-sm">Darbų statistika</summary>{(()=>{const items=jobs.filter(j=>!j.archivedAt&&!j.deletedAt&&(viewedPerson.role==="vadybininkas"?j.managerId===viewedPerson.id:j.assignedPersonId===viewedPerson.id));return <div className="mt-2 text-sm space-y-1"><p>Visi darbai: {items.length}</p><p>Atlikta: {items.filter(j=>j.status==="atlikta").length}</p><p>Laukia atlikimo: {items.filter(j=>j.status==="laukia").length}</p></div>})()}</details>
          <details className="rounded-lg border p-3"><summary className="cursor-pointer font-semibold text-sm">Darbo laikotarpių istorija ({viewedPerson.employmentPeriods?.length||0})</summary><div className="mt-2 space-y-1 text-sm">{(viewedPerson.employmentPeriods||[]).map((period,i)=><p key={i}>{period.startedAt||"Pradžia nežinoma"} → {period.endedAt||"Pabaiga nenurodyta"}</p>)}{!viewedPerson.employmentPeriods?.length&&<p className="text-muted-foreground">Istorijos nėra.</p>}</div></details>
          <details className="rounded-lg border p-3"><summary className="cursor-pointer font-semibold text-sm">Pastabos</summary><p className="mt-2 whitespace-pre-wrap break-words text-sm">{viewedPerson.notes||"Pastabų nėra."}</p></details>
        </div>}
        <DialogFooter><Button type="button" variant="outline" onClick={()=>setViewPersonId(null)}>Uždaryti</Button></DialogFooter>
      </DialogContent>
    </Dialog>
    <Dialog open={importOpen} onOpenChange={o=>{if(!importing){setImportOpen(o);if(!o){setImportText("");setImportError("");}}}}><DialogContent className="sa-person-dialog sm:max-w-lg"><DialogHeader><DialogTitle>Importuoti darbuotojus</DialogTitle><DialogDescription>Įklijuokite vardą ir pavardę bei pareigas iš dviejų Excel stulpelių arba atskirkite kabliataškiu. Darbo pradžia paliekama nežinoma, prisijungimo paskyros nekuriamos.</DialogDescription></DialogHeader><div className="sa-person-body"><Field label="Darbuotojų sąrašas"><textarea rows={7} className={textareaCls} value={importText} disabled={importing} onChange={e=>{setImportText(e.target.value);setImportError("")}} placeholder={"Vardas Pavardė; Pareigos"}/></Field>{(importPreview.error||importError)&&<p role="alert" className="text-sm text-destructive">{importPreview.error||importError}</p>}{importDuplicates.length>0&&<p role="alert" className="text-sm text-destructive">Jau yra: {importDuplicates.map(p=>p.name).join(", ")}. Pašalinkite dublikatus iš importo sąrašo.</p>}{importPreview.rows.length>0&&<div className="space-y-2"><p className="font-semibold">Paruošta: {importPreview.rows.length}</p><div className="max-h-48 overflow-auto rounded-lg border p-2">{importPreview.rows.map(p=><div key={p.name} className="border-b py-1 text-sm last:border-0">{p.name} · {p.positionTitle}</div>)}</div></div>}</div><DialogFooter><Button variant="outline" disabled={importing} onClick={()=>{setImportOpen(false);setImportText("")}}>Atšaukti</Button><Button disabled={busy||importing||!!importPreview.error||!!importDuplicates.length||!importPreview.rows.length} onClick={()=>void importPeople()}>{importing?"Importuojama…":"Patvirtinti importą"}</Button></DialogFooter></DialogContent></Dialog>
    <Dialog open={opened} onOpenChange={o=>{if(!avatarSaving&&!avatarPreparing&&!driverBusy){if(!o)setAvatarDraft(null);setOpened(o);}}}>
      <DialogContent className="sa-person-dialog sm:max-w-lg">
        <DialogHeader><DialogTitle>{editing?"Redaguoti personalo profilį":"Naujas personalo profilis"}</DialogTitle>
          <DialogDescription>Personalo įrašas nėra prisijungimo paskyra.</DialogDescription></DialogHeader>
        <div className="sa-person-body"><form id="sa-person-profile-form" onSubmit={submit} className="space-y-4">
          {privateAdmin&&<PersonAvatarEditor key={editing?.id||"new"} personId={editing?.id||""} draft={avatarDraft} onChange={setAvatarDraft} busy={busy||avatarSaving} onPreparing={setAvatarPreparing} revision={editing?avatarRevision[editing.id]||0:0}/>}
          <Field label="Vardas ir pavardė"><input className={inputCls} value={draft.name} onChange={e=>setDraft(d=>({...d,name:e.target.value}))} placeholder="Vardas Pavardė"/></Field>
          <Field label="Darbuotojo kodas (neprivaloma)"><input className={inputCls} type="text" inputMode="numeric" maxLength={12} value={draft.employeeCode||""} onChange={e=>setDraft(d=>({...d,employeeCode:e.target.value}))} placeholder="Pvz., 005"/></Field>
          <Field label="Telefono numeris (neprivaloma)"><input type="tel" autoComplete="tel" inputMode="tel" maxLength={22} className={inputCls} value={draft.phone||""} onChange={e=>setDraft(d=>({...d,phone:e.target.value}))} placeholder="+370 6XX XXXXX"/></Field>
          <details open className="space-y-3 rounded-lg border p-3"><summary className="cursor-pointer font-semibold">Darbo informacija</summary><div className="grid gap-3 sm:grid-cols-2">
            <Field label="Personalo grupė"><SmartSelect disabled={!privateAdmin&&!!editing} aria-label="Personalo grupė" className={inputCls} value={draft.showPersonnelGroup===false?"":draft.role}
              onChange={e=>e.target.value===""?setDraft(d=>({...d,showPersonnelGroup:false})):changeRole(e.target.value as PersonRole)}>
              <option value="">Nepasirinkta</option>
              {Object.entries(ROLES).map(([value,label])=><option key={value} value={value}>{label}</option>)}
            </SmartSelect></Field>
            <Field label="Pareigos"><SmartSelect aria-label="Pareigos" className={inputCls} value={draft.position??""} onChange={e=>setDraft(d=>({...d,position:e.target.value as PersonPosition}))}>
              <option value="">Nepasirinkta</option>
              {Object.entries(PERSON_POSITION_LABEL).map(([value,label])=><option key={value} value={value}>{label}</option>)}
            </SmartSelect></Field>
          </div>
          <Field label="Tikslus pareigų pavadinimas (neprivaloma)"><input className={inputCls} maxLength={100} value={draft.positionTitle||""} onChange={e=>setDraft(d=>({...d,positionTitle:e.target.value}))} placeholder="Pvz., Teritorijos tvarkytojas"/></Field>
          <Field label="Būsena"><SmartSelect disabled={!privateAdmin&&!!editing} className={inputCls} value={draft.status} onChange={e=>changeStatus(e.target.value as PersonStatus)}>
            {Object.entries(STATUSES).map(([value,label])=><option key={value} value={value}>{label}</option>)}
          </SmartSelect></Field>
          <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
            <PersonnelDateField
              label={editing?.status==="nebedirba"&&draft.status==="aktyvus"?"Naujo darbo laikotarpio pradžia":"Dirba nuo (data)"}
              value={draft.startedAt} onChange={date=>setDraft(d=>({...d,startedAt:date}))} clearable/>
            <PersonnelDateField label="Darbo pabaigos data"
              value={draft.endedAt}
              onChange={date=>setDraft(d=>({...d,endedAt:date}))} clearable/>
          </div>
          </details>
          {privateAdmin&&editing&&editing.role!=="kandidatas"&&<DriverDocumentsCard key={editing.id} personId={editing.id} name={editing.name} editOpen onBusyChange={setDriverBusy} saveRef={driverSaveRef}/>}
          {privateAdmin&&editing&&editing.role!=="kandidatas"&&<Field label="Registruotas el. paštas"><input readOnly className={inputCls} value={registeredEmail(editing)}/><p className="text-xs text-muted-foreground">El. pašto adresas valdomas paskyrų valdymo skiltyje.</p></Field>}
          {editing&&<p className="text-xs text-muted-foreground">Profilis sukurtas: {editing.createdAt.slice(0,10)}. Šios datos keisti negalima. Ankstesni darbo laikotarpiai lieka istorijoje.</p>}
          {privateAdmin&&<details className="space-y-3 rounded-lg border p-3">
            <summary className="cursor-pointer font-semibold"><House className="mr-2 inline size-5 text-primary"/> Gyvenamoji vieta</summary>
            <Field label="Adresas (neprivaloma)"><input className={inputCls} maxLength={240} autoComplete="off" value={draft.homeAddress||""} onChange={e=>setDraft(d=>({...d,homeAddress:e.target.value}))} placeholder="Gatvė, namo ir buto numeris"/></Field>
            <Field label="Miestas / rajonas"><SmartSelect className={inputCls} value={draft.homeCity||""} onChange={e=>setDraft(d=>({...d,homeCity:e.target.value,homeCityOther:e.target.value==="Kitas"?d.homeCityOther:""}))}>{["","Kaunas","Vilnius","Kauno rajonas","Kitas"].map(city=><option key={city} value={city}>{city||"Pasirinkti"}</option>)}</SmartSelect></Field>
            {draft.homeCity==="Kitas"&&<Field label="Miestas / gyvenvietė"><input className={inputCls} maxLength={100} value={draft.homeCityOther||""} onChange={e=>setDraft(d=>({...d,homeCityOther:e.target.value}))} placeholder="Įrašykite gyvenvietę"/></Field>}
          </details>}
          {privateAdmin&&<Field label="Pastabos"><textarea className={textareaCls} rows={3} value={draft.notes} onChange={e=>setDraft(d=>({...d,notes:e.target.value}))} placeholder="Personalo pastabos (be slaptažodžių)"/></Field>}
        </form></div>
          <DialogFooter><Button type="button" variant="outline" disabled={avatarSaving||avatarPreparing||driverBusy} onClick={()=>{setAvatarDraft(null);setOpened(false)}}>Atšaukti</Button><Button type="submit" form="sa-person-profile-form" disabled={busy||avatarSaving||avatarPreparing||driverBusy}>{avatarSaving?"Saugoma…":"Išsaugoti"}</Button></DialogFooter>
      </DialogContent>
    </Dialog>
    {tab==="skelbimai"&&<LegacyArchivedRecords kind="links"/>}
    <Confirm open={!!archiving} onOpenChange={o=>!foregroundBusy&&!o&&setArchiving(null)} title="Perkelti darbuotoją į archyvą?"
      text="Profilis nebus ištrintas. Išliks darbo laikotarpiai ir ankstesni darbai. Pabaigos data bus šiandienos. Susietos paskyros prisijungimas bus sustabdytas."
      confirmLabel="Archyvuoti" busy={busy} closeBusy={foregroundBusy} onConfirm={async()=>{
        if(!archiving||busy)return;
        const date=archiving.startedAt&&archiveDate<archiving.startedAt?archiving.startedAt:archiveDate;
        try{await mutate("people",{action:"archive",id:archiving.id,expectedUpdatedAt:archiving.updatedAt,endedAt:date},undefined,()=>setArchiving(null));toast.success("Perkelta į archyvą");}catch(error){toast.error(relationMessage(error,"Archyvavimas nepatvirtintas. Patikrinkite duomenis."));}
      }}/>
    <Confirm open={!!purging} onOpenChange={o=>!foregroundBusy&&!o&&setPurging(null)} title="Ištrinti darbuotoją visam laikui?"
      text="Profilis ir nuotrauka bus galutinai pašalinti, jeigu nėra saugomų susijusių darbo įrašų. Veiksmo atšaukti negalima."
      confirmLabel="Ištrinti visam laikui" busy={busy} closeBusy={foregroundBusy} onConfirm={async()=>{if(!purging||busy)return;try{await mutate("people",{action:"purge",id:purging.id,expectedUpdatedAt:purging.updatedAt,confirmation:"PAŠALINTI"},undefined,()=>setPurging(null));toast.success("Darbuotojas ištrintas.");}catch{toast.error("Pašalinimas nepatvirtintas. Patikrinkite duomenis.");}}}/>
    <Confirm open={!!removeLinkId} onOpenChange={o=>!foregroundBusy&&!o&&setRemoveLinkId(null)} title="Pašalinti skelbimo nuorodą?"
      text="Nuoroda ir jos priminimai bus ištrinti iš programėlės. Skelbimo svetainėje niekas nebus ištrinta."
      busy={busy} closeBusy={foregroundBusy} onConfirm={async()=>{if(!removeLinkId||busy)return;try{await mutate("recruitmentLinks",{action:"deletePermanent",id:removeLinkId,confirmed:true},undefined,()=>setRemoveLinkId(null));toast.success("Nuoroda pašalinta");}catch{toast.error("Pašalinimas nepatvirtintas.");}}}/>
  </div>;
}
