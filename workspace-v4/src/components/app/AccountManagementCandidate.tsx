import {SmartSelect} from "@/components/ui/smart-select";
import {useWorkspace} from "@/lib/workspace";
import {coreSessionHeader} from "@/lib/core-session-fence.mjs";
import {StaffSharePermission} from "./StaffSharePermission";
import {NamedPermissionTemplates,type NamedPermissionTemplate} from "./NamedPermissionTemplates";
import {AccountMenuPreview} from "./AccountMenuPreview";
import {AccountPermissionHistory} from "./AccountPermissionHistory";
import {PrivateVehiclePermission} from "./PrivateVehiclePermission";
import {useAppConfirm} from "@/components/app/AppConfirmProvider";
import { useCallback, useEffect, useState, useRef, type FormEvent, type ComponentProps } from "react";
import { Check, ChevronDown, ChevronUp, MailPlus, RefreshCcw, ShieldCheck, UserRound, Lock, Unlock, Trash2, Copy, ExternalLink, Eye, EyeOff } from "lucide-react";
import {useRouteToast} from "@/lib/route-toast";
import {LoadingIndicator} from "@/components/app/LoadingIndicator";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {useCoreData} from "@/lib/core-data";
import {todayISO} from "@/lib/dates";
import { SA_MODULES, type SAAccess, type SAPermissionMap } from "@/lib/sa-access";
import { accountDeletionConfirmed } from "@/lib/account-lifecycle";
import {staffReadPlan} from "@/lib/staff-scope.mjs";
import {routeAudience} from "@/lib/staff-release-contract.mjs";
import {activationReadiness} from "@/lib/staff-release-contract.mjs";
import {holdUpdate} from "@/lib/pwa-update-contract.mjs";
import {defaultStaffPermissions,technicalStaffRole,isDirectorPosition,presetForPerson} from "@/lib/account-role-presets.mjs";
import {NAV} from "@/components/app/AppShell";
import {permissionTreeForNav,isAdminNav} from "@/lib/navigation-groups.mjs";


import type {RouteRights} from "./NamedPermissionTemplates";
import {inventoryModuleForPath,inventoryRights,INVENTORY_MODULES} from "@/lib/inventory-permissions.mjs";
type ManagedAccount = {
  userId:string;email:string;displayName:string;role:"admin"|"manager"|"worker";
  active:boolean;confirmed:boolean;createdAt:string;invitedAt:string|null;invitationExpiresAt?:string|null;suspendedAt?:string|null;awaitingPassword?:boolean;
  permissions:SAPermissionMap;routePermissions?:RouteRights;personId:string|null;revision:string;state:"pending"|"active"|"suspended"|"deleted";
};
type StaffRole="worker"|"manager";
type PresetRole=StaffRole|"director";
type Templates=Partial<Record<StaffRole,SAPermissionMap>>;
type ApiResponse = {routeReady?:boolean;namedReady?:boolean;namedTemplates?:NamedPermissionTemplate[];namedTemplate?:NamedPermissionTemplate;deletedId?:string;probe?:{algorithm:string;pass:boolean;elapsedMs:number;code:string};ok:boolean;code?:string;accounts?:ManagedAccount[];account?:ManagedAccount;deliveryEnabled?:boolean;manualLinksEnabled?:boolean;livePermissionsEnabled?:boolean;manualLink?:string;expiresAt?:string;templates?:Templates;template?:{role:StaffRole;permissions:SAPermissionMap}};
const LEVELS:{value:SAAccess;label:string}[]=[
  {value:"none",label:"Nėra prieigos"},
  {value:"view",label:"Tik peržiūra"},
  {value:"edit",label:"Redaguoti"}
];
const ROLE_LABEL:{[key:string]:string}={
  admin:"Administratorius",director:"Direktorė",manager:"Vadybininkas",worker:"Darbuotojas"
};

// The UI edits only server-supported module rights; unsupported routes stay locked.
function PermissionControl({name,value,disabled,onChange,remember,rememberKey,masked=false}:{name:string;value:SAAccess;disabled:boolean;onChange:(level:SAAccess)=>void;remember:Map<string,SAAccess>;rememberKey:string;masked?:boolean}){
 useEffect(()=>{if(value!=="none")remember.set(rememberKey,value)},[value,remember,rememberKey]);
 const visible=!masked&&value!=="none";
 return <div className="flex shrink-0 items-center gap-1.5">
 <SmartSelect aria-label={name+" – prieigos lygis"} className="min-w-0 max-w-[10rem] rounded-lg border bg-background px-2 py-2 text-sm" disabled={disabled||masked} value={value} onChange={e=>{const level=e.target.value as SAAccess;if(level!=="none")remember.set(rememberKey,level);onChange(level)}}>
 {LEVELS.map(level=><option key={level.value} value={level.value}>{level.label}</option>)}</SmartSelect>
 <button type="button" disabled={disabled||masked} aria-label={name+(visible?" – paslėpti":" – rodyti")} title={masked?"Paslėpta pagrindinio meniu":visible?"Paslėpti":"Atkurti prieigą"} aria-pressed={visible} className={"grid size-10 shrink-0 place-items-center rounded-lg border "+(visible?"border-primary bg-primary/10 text-primary":"text-muted-foreground")} onClick={()=>{if(value!=="none")remember.set(rememberKey,value);onChange(value==="none"?remember.get(rememberKey)??"view":"none")}}>{visible?<Eye className="size-4"/>:<EyeOff className="size-4"/>}</button>
 </div>;
}
function PermissionMenu({rights,busy,supported,limitNote,onChange,routeReady,routeRights,onRouteChange,remember,scope}:{remember:Map<string,SAAccess>;scope:string;rights:SAPermissionMap;busy:boolean;supported:(key:string)=>boolean;limitNote:(key:string)=>string;onChange:(key:typeof SA_MODULES[number]["key"],level:SAAccess)=>void;routeReady:boolean;routeRights:RouteRights;onRouteChange:(key:keyof RouteRights,level:SAAccess)=>void}){
 const renderRow=(path:string)=>{const entry=NAV.find(n=>n.to===path),mod=SA_MODULES.find(m=>m.path===path);if(!entry)return null;const inventory=inventoryModuleForPath(path);if(inventory){const Icon=entry.icon,key=inventory.key as keyof RouteRights;return <div key={path} className="flex flex-wrap items-center justify-between gap-2 py-2"><div className="flex min-w-0 flex-1 items-start gap-2"><Icon className="mt-0.5 size-4 shrink-0"/><div><p className="text-sm font-medium">{entry.label}</p><p className="text-xs text-muted-foreground">Įmonės inventorius; privačių automobilių teisė atskira.</p></div></div><PermissionControl remember={remember} rememberKey={scope+":route:"+key} name={entry.label} value={routeRights[key]??"none"} disabled={busy||!routeReady} onChange={level=>onRouteChange(key,level)}/></div>;}if(path==="/darbuotoju-tabelis")return <div key={path} className="ml-5 flex flex-wrap items-center justify-between gap-2 border-l pl-3 py-2"><div className="min-w-0 flex-1"><p className="text-sm font-medium">{entry.label}</p><p className="text-xs text-muted-foreground">{!routeReady?"Saugykla dar neaktyvi":!["view","edit"].includes(rights.people??"none")?"Reikalinga Darbuotojų peržiūra; nustatymas išlieka":"Atskira lankomumo teisė; Darbų prieiga nereikalinga. Redaguoti reikia Darbuotojų redagavimo teisės."}</p></div><PermissionControl remember={remember} rememberKey={scope+":route:employeeTabelis"} name={entry.label} value={routeRights.employeeTabelis??"none"} disabled={busy||!routeReady} masked={!["view","edit"].includes(rights.people??"none")} onChange={level=>onRouteChange("employeeTabelis",level)}/></div>;if(path==="/tabelis")return <div key={path} className="ml-5 flex flex-wrap items-center justify-between gap-2 border-l pl-3 py-2"><div className="min-w-0 flex-1"><p className="text-sm font-medium">{entry.label}</p><p className="text-xs text-muted-foreground">{!routeReady?"Saugykla dar neaktyvi":rights.addresses==="none"||!rights.addresses?"Paslėpta kartu su Adresais; nustatymas išlieka":"Visos įmonės darbų apskaita"}</p></div><PermissionControl remember={remember} rememberKey={scope+":route:tabelis"} name={entry.label} value={routeRights.tabelis??"none"} disabled={busy||!routeReady} masked={!rights.addresses||rights.addresses==="none"} onChange={level=>onRouteChange("tabelis",level)}/></div>;const Icon=entry.icon,editable=!!mod&&mod.key!=="account"&&!isAdminNav(path)&&supported(mod.key),value=mod?(mod.key==="account"?"edit":rights[mod.key]??"none"):"none";return <div key={path} className="flex flex-wrap items-center justify-between gap-2 py-2"><div className="flex min-w-0 flex-1 items-start gap-2"><Icon className="mt-0.5 size-4 shrink-0"/><div className="min-w-0"><p className="break-words text-sm font-medium">{entry.label}</p><p className="text-xs text-muted-foreground">{editable&&mod?limitNote(mod.key):mod?.key==="account"?"Nuosava paskyra":"Atskira prieiga arba tik administratoriui"}</p></div></div>{editable&&mod?<PermissionControl remember={remember} rememberKey={scope+":"+mod.key} name={entry.label} value={value} disabled={busy} onChange={level=>onChange(mod.key,level)}/>:<Lock className="size-4 shrink-0 text-muted-foreground" aria-label="Valdoma atskirai"/>}</div>};
 return <div className="space-y-2"><p className="text-xs text-muted-foreground">Pasirinkite prieigos lygį. Akytė automatiškai atspindi leidimą; ją paspaudus prieiga išjungiama arba atkuriama. Užrakinti moduliai valdomi atskirai arba skirti administratoriui.</p>
 {permissionTreeForNav(NAV.map(n=>n.to)).map(group=><details key={group.label} open={group.label==="PAGRINDAS"||group.label==="KOMANDA"} className="min-w-0 rounded-lg border p-2"><summary className="cursor-pointer px-1 py-2 text-xs font-semibold">{group.label}</summary><div className="divide-y">{group.nodes.map(node=>node.children?<div key={node.path??node.label} className="py-1">{node.path&&renderRow(node.path)}<details open={node.path==="/adresai"} className="ml-3 min-w-0 border-l pl-2"><summary className="cursor-pointer py-2 text-sm font-medium">{node.path==="/adresai"?"Adresų submeniu":node.label}</summary><div className="divide-y">{node.children.map(child=>renderRow(child.path))}</div></details></div>:renderRow(node.path))}</div></details>)}</div>;
}

// Original account management card and permission layout, staged; no public route yet.
export function AccountManagementCandidate(){
 const {session}=useWorkspace(),scopeHeader=coreSessionHeader(session);
 const ask=useAppConfirm();
 const toast=useRouteToast();
  const {data:{people},mutate,refresh,busy:coreBusy}=useCoreData();
  const [loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState("");
  const [accounts,setAccounts]=useState<ManagedAccount[]>([]),[expanded,setExpanded]=useState("");
  const [email,setEmail]=useState(""),[personId,setPersonId]=useState("");
  const [mode,setMode]=useState<"existing"|"new">("existing"),[newName,setNewName]=useState(""),[newRole,setNewRole]=useState<PresetRole>("worker"),[startDate,setStartDate]=useState(todayISO()),[templates,setTemplates]=useState<Templates>({});
  const [initialRights,setInitialRights]=useState<SAPermissionMap>({}),[menuPreview,setMenuPreview]=useState(false),[manualEnabled,setManualEnabled]=useState(false),[livePermissions,setLivePermissions]=useState(false),[link,setLink]=useState<{url:string;expiresAt:string;account:ManagedAccount;reset:boolean}|null>(null);
  const [drafts,setDrafts]=useState<Record<string,SAPermissionMap>>({});
  const rememberedLevels=useRef(new Map<string,SAAccess>());
  const resetRemembered=(scope:string)=>{for(const key of rememberedLevels.current.keys())if(key.startsWith(scope+":"))rememberedLevels.current.delete(key);};
  const [routeReady,setRouteReady]=useState(false),[initialRoutes,setInitialRoutes]=useState<RouteRights>({}),[routeDrafts,setRouteDrafts]=useState<Record<string,RouteRights>>({});
  const [namedReady,setNamedReady]=useState(false),[namedTemplates,setNamedTemplates]=useState<NamedPermissionTemplate[]>([]);
  const [deleteTarget,setDeleteTarget]=useState<ManagedAccount|null>(null),[deleteConfirmation,setDeleteConfirmation]=useState("");
  const lock=useRef(false);
  const [probe,setProbe]=useState("");
  const runProbe=async(algorithm:"legacy"|"candidate")=>{if(lock.current)return;lock.current=true;setBusy(true);setProbe("Tikrinama Cloudflare vykdymo aplinka…");try{const r=await invoke({action:"runtime_kdf_probe",algorithm});setProbe(`${r.probe!.algorithm} · ${r.probe!.code} · ${r.probe!.elapsedMs} ms`);}catch(error){setProbe("Patikra nepatvirtinta: "+(error instanceof Error&&/^[A-Z_]+$/.test(error.message)?error.message:"RUNTIME_UNCONFIRMED"));}finally{lock.current=false;setBusy(false);}};
  const invoke=useCallback(async(command?:Record<string,unknown>):Promise<ApiResponse>=>{
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),20000),release=command?holdUpdate():()=>{};
    try{
     const response=await fetch("/api/workspace/accounts",{method:command?"POST":"GET",headers:{...(command?{"content-type":"application/json"}:{}),"x-sa-core-session":scopeHeader},...(command?{body:JSON.stringify(command)}:{}),signal:controller.signal,cache:"no-store",credentials:"same-origin",redirect:"error",referrerPolicy:"no-referrer"});
     if(response.status===401){location.replace("/");throw Error("LOGIN_REQUIRED");}
     const result=await response.json();
     if(!response.ok||result?.ok!==true||result.deliveryEnabled!==false)throw Error(typeof result?.code==="string"?result.code:"ACCOUNT_UNCONFIRMED");
     if(command?.action==="runtime_kdf_probe"?(!result.probe||typeof result.probe.pass!=="boolean"):command?.action==="save_template"?(result.template?.role!==command.role||!result.template?.permissions):command?.action==="save_named_template"?(!result.namedTemplate||result.namedTemplate.role!==command.role||command.id&&result.namedTemplate.id!==command.id||typeof result.namedTemplate.revision!=="string"):command?.action==="delete_named_template"?(result.deletedId!==command.id):command?(!result.account||typeof result.account.revision!=="string"||(command.userId&&result.account.userId!==command.userId)):!Array.isArray(result.accounts))throw Error("ACCOUNT_UNCONFIRMED");
     return result;
    }finally{clearTimeout(timer);release();}
  },[scopeHeader]);
  const reload=useCallback(async()=>{
    setLoading(true);setError("");
    try{const data=await invoke();const list=data.accounts!;setManualEnabled(data.manualLinksEnabled===true);setLivePermissions(data.livePermissionsEnabled===true);
      setAccounts(list);setRouteReady(data.routeReady===true);setRouteDrafts(Object.fromEntries(list.map(a=>[a.userId,{...a.routePermissions}])));setTemplates(data.templates??{});setNamedReady(data.namedReady===true&&Array.isArray(data.namedTemplates));setNamedTemplates(Array.isArray(data.namedTemplates)?data.namedTemplates:[]);setDrafts(Object.fromEntries(list.map(a=>[a.userId,{...a.permissions}])));
    }catch{setAccounts([]);setDrafts({});setRouteDrafts({});setError("Paskyrų duomenys nepatvirtinti. Atnaujinkite.");}
    finally{setLoading(false);}
  },[invoke]);
  useEffect(()=>{void reload()},[reload]);
  const run=async(command:Record<string,unknown>,success:string,after?:()=>void)=>{
    if(lock.current)return;
    lock.current=true;setBusy(true);
    try{await invoke(command);toast.success(success);after?.();}
    catch(error){toast.error(command.action==="restore"&&error instanceof Error&&error.message==="ACCOUNT_CONFLICT"?"Pirmiausia atkurkite darbuotojo aktyvų personalo įrašą arba atnaujinkite paskyrų sąrašą.":"Veiksmo rezultatas nepatvirtintas. Patikrinkite paskyrų sąrašą prieš kartodami.");}
    finally{await reload();lock.current=false;setBusy(false);}
  };
  const saveNamed=async(command:Parameters<ComponentProps<typeof NamedPermissionTemplates>["onSave"]>[0])=>{
    if(lock.current||!namedReady)return undefined;lock.current=true;setBusy(true);
    try{const result=await invoke(command);const t=result.namedTemplate!;setNamedTemplates(old=>[...old.filter(x=>x.id!==t.id),t].sort((a,b)=>a.name.localeCompare(b.name,"lt")));toast.success("Šablonas išsaugotas");return t;}catch{toast.error("Šablono išsaugojimas nepatvirtintas. Patikrinkite pavadinimą ir atnaujinkite paskyrų sąrašą.");return undefined;}finally{lock.current=false;setBusy(false);}
  };
  const deleteNamed=async(command:Parameters<ComponentProps<typeof NamedPermissionTemplates>["onDelete"]>[0])=>{
    if(lock.current||!namedReady)return false;lock.current=true;setBusy(true);
    try{await invoke(command);setNamedTemplates(old=>old.filter(x=>x.id!==command.id));toast.success("Šablonas pašalintas");return true;}catch{toast.error("Šablono pašalinimas nepatvirtintas. Atnaujinkite paskyrų sąrašą.");return false;}finally{lock.current=false;setBusy(false);}
  };
  const prepare=async(e:FormEvent)=>{
    e.preventDefault();if(!email.trim()||selectedAccount||mode==="existing"&&!personId||mode==="new"&&(!newName.trim()||!startDate))return;
    if(lock.current||coreBusy)return;lock.current=true;setBusy(true);setLink(null);
    let account:ManagedAccount|undefined,createdPerson=false;
    try{
      let target=personId;
      if(mode==="new"){
       const name=newName.trim();
       if(!name||people.some(p=>p.name.trim().toLocaleLowerCase("lt")===name.toLocaleLowerCase("lt"))){toast.error("Toks asmuo jau yra. Pasirinkite esamą personalo įrašą.");return;}
       if(accounts.some(a=>a.email.trim().toLowerCase()===email.trim().toLowerCase())){toast.error("Šis el. paštas jau susietas su paskyra.");return;}
       const saved=await mutate("people",{action:"create",data:{name,role:newRole!=="worker"?"vadybininkas":"darbuotojas",showPersonnelGroup:true,position:newRole!=="worker"?"vadybininkas":"",status:"aktyvus",startedAt:startDate,notes:"",phone:"",employeeCode:"",positionTitle:newRole==="director"?"Direktorė":""}});
       if(typeof saved.person?.id!=="string")throw Error("PERSON_UNCONFIRMED");
       target=saved.person.id;createdPerson=true;setPersonId(target);setMode("existing");setNewName("");
      }
      const permissions=Object.fromEntries(SA_MODULES.filter(m=>m.key!=="account").map(m=>[m.key,initialRights[m.key]??"none"]));
      account=(await invoke({action:"prepare",personId:target,email:email.trim(),staffRole:mode==="new"?newRole:presetForPerson(people.find(p=>p.id===target)),permissions,...(routeReady?{routePermissions:initialRoutes}:{})})).account!;
      setPersonId("");setEmail("");setInitialRights({});setInitialRoutes({});setExpanded(account.userId);
      if(manualEnabled){const result=await invoke({action:"invite",userId:account.userId,revision:account.revision});showLink(result);}
      else toast.success("Paskyra parengta; kvietimo nuorodų funkcija dar neaktyvi.");
    }catch{toast.error(account?"Paskyra sukurta. Kvietimas nepatvirtintas; generuokite jį paskyros kortelėje.":createdPerson?"Personalo įrašas sukurtas. Paskyros parengimas nepatvirtintas; patikrinkite sąrašą ir tęskite su tuo pačiu įrašu.":"Paskyros sukūrimas nepatvirtintas. Patikrinkite sąrašą.");}
    finally{await reload();lock.current=false;setBusy(false);}
  };
  function showLink(result:ApiResponse){
    if(typeof result.manualLink!=="string"||typeof result.expiresAt!=="string")throw Error("LINK_UNCONFIRMED");
    const u=new URL(result.manualLink);
    if(u.origin!==location.origin||!["/account/activate","/account/reset"].includes(u.pathname)||!/^#token=[A-Za-z0-9_-]{43}$/.test(u.hash)||u.search||!Number.isFinite(Date.parse(result.expiresAt)))throw Error("LINK_UNCONFIRMED");
    if(!result.account||!result.account.email)throw Error("LINK_UNCONFIRMED");
    setLink({url:u.href,expiresAt:result.expiresAt,account:result.account,reset:u.pathname==="/account/reset"});toast.success("Vienkartinė nuoroda sukurta");
  }
  async function generate(a:ManagedAccount){
    if(lock.current||!manualEnabled)return;
    if(!(await ask({title:"Sukurti naują vienkartinę nuorodą?",text:"Ankstesnė šios paskirties nuoroda nebegalios.",confirmLabel:"Sukurti nuorodą"}))||lock.current)return;
    lock.current=true;setBusy(true);setLink(null);
    try{showLink(await invoke({action:a.state==="pending"?"invite":"reset_password",userId:a.userId,revision:a.revision}));}
    catch{toast.error("Nuorodos sukūrimas nepatvirtintas. Patikrinkite paskyrą.");}
    finally{await reload();lock.current=false;setBusy(false);}

  };
  const save=async(a:ManagedAccount)=>{
    const permissions=Object.fromEntries(SA_MODULES.filter(m=>m.key!=="account").map(m=>[m.key,drafts[a.userId]?.[m.key]??"none"]));
    await run({action:"permissions",userId:a.userId,revision:a.revision,permissions,...(routeReady?{routePermissions:routeDrafts[a.userId]??a.routePermissions??{}}:{})},livePermissions?"Paskyros teisės išsaugotos; atsinaujins naudotojo įrenginyje.":"Paskyros teisės išsaugotos. Ankstesnės sesijos atšauktos.");
  };
  const changeAccountRole=async(a:ManagedAccount,staffRole:PresetRole)=>{
    const person=people.find(p=>p.id===a.personId);
    if(!person||a.role==="admin"||lock.current)return;
    if(!(await ask({title:"Pakeisti paskyros rolę?",text:"Paskyra ir individualios prieigos išliks. Esant nesuderintiems aktyviems darbams veiksmas bus sustabdytas. Pasikeitus techninei rolei reikės prisijungti iš naujo.",confirmLabel:"Pakeisti rolę"})))return;
    await run({action:"role_change",userId:a.userId,revision:a.revision,staffRole,personRevision:person.updatedAt},"Rolė atnaujinta. Individualios teisės išsaugotos.",refresh);
  };
  const toggle=async(a:ManagedAccount)=>{
    if(a.state==="deleted"||a.role==="admin")return;
    const restore=a.state==="suspended";
    if(!(await ask({title:restore?"Atblokuoti paskyrą?":"Sustabdyti paskyrą?",text:restore?"Ankstesnės teisės išliks, bet reikės aktyvuoti paskyrą, jei dar nėra slaptažodžio.":"Visos jos sesijos bus atšauktos.",confirmLabel:restore?"Atblokuoti":"Sustabdyti",confirmVariant:restore?"default":"destructive"})))return;
    await run({action:restore?"restore":"suspend",userId:a.userId,revision:a.revision},restore?"Paskyros blokavimas panaikintas":"Paskyra sustabdyta");
  };
  const deleteAccount=async()=>{
    const a=deleteTarget;if(!a||!accountDeletionConfirmed(a.email,deleteConfirmation))return;
    await run({action:"delete",userId:a.userId,revision:a.revision,confirmation:deleteConfirmation},"Paskyra pašalinta, el. paštas atlaisvintas. Istorija ir personalo įrašas išsaugoti.",()=>{setDeleteTarget(null);setDeleteConfirmation("");setExpanded("");setLink(null);setPersonId("");setEmail("");setInitialRights({});setInitialRoutes({});});
  };
  const visibleAccounts=accounts.filter(a=>a.state!=="deleted");
  const legacyReserved=accounts.filter(a=>a.state==="deleted"&&Boolean(a.email));
  const selectable=people.filter(p=>["darbuotojas","vadybininkas"].includes(p.role)&&["aktyvus","atostogos"].includes(p.status));
  const selectedAccount=mode==="existing"?visibleAccounts.find(a=>a.personId===personId||"account:"+a.userId===personId):undefined;
  const selectedPerson=people.find(p=>p.id===personId);
  const presetRole:PresetRole=mode==="new"?newRole:presetForPerson(selectedPerson) as PresetRole;
  const personRole=technicalStaffRole(presetRole) as StaffRole;
  const roleLabel=(a:ManagedAccount)=>a.role==="manager"&&isDirectorPosition(people.find(p=>p.id===a.personId)?.positionTitle)?"Direktorė":ROLE_LABEL[a.role];
  const hasTarget=mode==="new"||Boolean(personId);
  const switchMode=(next:"existing"|"new")=>{setInitialRoutes({});setMode(next);setPersonId("");setEmail("");setInitialRights(next==="new"?defaultStaffPermissions(newRole,templates):{});setMenuPreview(false);};
  const choosePerson=(id:string)=>{resetRemembered("new:"+mode+":"+personId+":"+newRole);setInitialRoutes({});setPersonId(id);const account=visibleAccounts.find(a=>a.personId===id||"account:"+a.userId===id),person=people.find(p=>p.id===id);const preset=presetForPerson(person) as PresetRole;setEmail(account?.email??"");setInitialRights(account?{...account.permissions}:id?defaultStaffPermissions(preset,templates):{});};
  const applyTemplate=(role:PresetRole)=>{if(!selectedAccount&&hasTarget&&role===presetRole){resetRemembered("new:"+mode+":"+personId+":"+newRole);setInitialRights(defaultStaffPermissions(role,templates));setInitialRoutes({});}};
  const saveTemplate=async()=>{if(lock.current||selectedAccount||!hasTarget||presetRole==="director")return;lock.current=true;setBusy(true);
   try{const rights=Object.fromEntries(SA_MODULES.filter(m=>m.key!=="account").map(m=>[m.key,supported(m.key)?initialRights[m.key]??"none":"none"]));const result=await invoke({action:"save_template",role:personRole,permissions:rights});setTemplates(old=>({...old,[personRole]:result.template!.permissions}));toast.success("Prieigos šablonas išsaugotas");}
   catch{toast.error("Šablono išsaugojimas nepatvirtintas. Atnaujinkite paskyrų sąrašą.");}finally{lock.current=false;setBusy(false);}
  };
  const menuAllowed=(m:typeof SA_MODULES[number])=>routeAudience({role:personRole,permissions:initialRights},m.path)!=="denied";
  const supported=(k:string)=>["overview","calendar","jobs","addresses","people","messages","photos","inspections","settings","history","changes","analytics","storage"].includes(k);
  const limitNote=(k:string)=>({overview:"Įmonės darbų suvestinė",calendar:"Įmonės darbų grafikas; vadybininkui redagavimas leidžia valdyti darbus ir be Darbų puslapio prieigos",jobs:"Įmonės darbai; instrukcijos, atlikimas arba vadybininko patikra",addresses:"Įmonės objektai; instrukcijų redagavimas",people:"Visi įmonės darbuotojai; telefono numerio redagavimas",messages:"Peržiūra ir atsakymai; redagavimas – kurti ir siųsti",photos:"Visos įmonės aktyvių darbų nuotraukos; įkėlimas pagal darbo teises",inspections:"Įmonės darbai; patikra pagal suteiktas darbų ir patikrinimų teises",settings:"Programėlės versija ir nuosavos paskyros nustatymai; be įmonės eksporto",history:"Tik leidžiamų darbų, adresų ir personalo veiksmų peržiūra",changes:"Programėlės atnaujinimų istorija",analytics:"Įmonės veiklos suvestinės, be privačių kontaktų ar prieigos kodų",storage:"Saugyklos statistikos peržiūra; neleidžia atkurti ar trinti failų"} as Record<string,string>)[k]??"Rezervuota administratoriui";
  useEffect(()=>{
   if(loading||busy||expanded||link||deleteTarget||personId||email||newName||Object.keys(initialRights).length)return;
   const wake=()=>{if(document.visibilityState==="visible"&&!lock.current&&!document.querySelector('[role="dialog"],[aria-modal="true"]')&&!document.activeElement?.matches("input,textarea,select"))void reload();};
   window.addEventListener("focus",wake);document.addEventListener("visibilitychange",wake);
   return()=>{window.removeEventListener("focus",wake);document.removeEventListener("visibilitychange",wake);};
  },[loading,busy,expanded,link,deleteTarget,personId,email,newName,initialRights,reload]);
  const stateLabel={pending:"Laukia aktyvavimo",active:"Aktyvi",suspended:"Sustabdyta",deleted:"Pašalinta"};
  const sameRights=(a:Record<string,unknown>,b:Record<string,unknown>)=>[...new Set([...Object.keys(a),...Object.keys(b)])].every(k=>(a[k]??"none")===(b[k]??"none"));
  const unsavedRights=accounts.some(a=>!sameRights(drafts[a.userId]??a.permissions,a.permissions)||!sameRights(routeDrafts[a.userId]??a.routePermissions??{},a.routePermissions??{}));
  return <div className="space-y-5" data-sa-editing={busy||unsavedRights||Boolean(email&&!selectedAccount||newName||personId&&!selectedAccount)}>
    {location.hostname==="feat-sa-v4-photo-ui.svari-aplinka-pwa.pages.dev"&&<section className="card-surface space-y-2 p-4"><h2 className="font-semibold">Preview · slaptažodžio KDF runtime patikra</h2><p className="text-xs text-muted-foreground">Tik fiksuotas sintetinis žinomo atsakymo testas; tikrų paskyrų duomenų nekeičia.</p><div className="flex flex-wrap gap-2"><Button variant="outline" disabled={busy} onClick={()=>void runProbe("legacy")}>PBKDF2 600k</Button><Button variant="outline" disabled={busy} onClick={()=>void runProbe("candidate")}>scrypt</Button></div>{probe&&<p role="status" className="text-sm break-all">{probe}</p>}</section>}

    <section className="card-surface space-y-4 p-5">
      <h2 className="flex items-center gap-2 text-lg font-semibold"><MailPlus className="size-5"/> Parengti naudotojo paskyrą</h2>
      <p className="text-sm text-muted-foreground">Registracija nevieša. Pasirinkite esamą personalą arba naują kvietimą. Naujam žmogui pirmiausia sukuriamas personalo įrašas, tuomet susiejama paskyra. Nepasirinkti moduliai paslėpti.</p>
      <div className="grid grid-cols-2 gap-2"><Button type="button" variant={mode==="existing"?"default":"outline"} disabled={busy} onClick={()=>switchMode("existing")}>Esamas personalas</Button><Button type="button" variant={mode==="new"?"default":"outline"} disabled={busy} onClick={()=>switchMode("new")}>Naujas kvietimas</Button></div>
      <form onSubmit={prepare} className="grid gap-3 sm:grid-cols-2">
        {mode==="existing"?<label className="space-y-1 text-sm font-medium">Personalo įrašas
          <SmartSelect required disabled={busy||loading||Boolean(error)} value={personId} onChange={e=>choosePerson(e.target.value)} className="w-full rounded-lg border bg-background p-3">
            <option value="">Pasirinkite personalo įrašą</option>
            {selectable.map(p=><option key={p.id} value={p.id}>{p.name} · {p.role==="vadybininkas"?(isDirectorPosition(p.positionTitle)?"Direktorė":"Vadybininkas"):"Darbuotojas"}{visibleAccounts.some(a=>a.personId===p.id)?" · Paskyra sukurta":""}</option>)}
            {visibleAccounts.filter(a=>!selectable.some(p=>p.id===a.personId)).map(a=><option key={a.userId} value={"account:"+a.userId}>{a.displayName||a.email||ROLE_LABEL[a.role]} · {ROLE_LABEL[a.role]}</option>)}
          </SmartSelect>
        </label>:<><label className="space-y-1 text-sm font-medium">Vardas ir pavardė<input required maxLength={150} disabled={busy} value={newName} onChange={e=>setNewName(e.target.value)} className="w-full rounded-lg border bg-background p-3"/></label><label className="space-y-1 text-sm font-medium">Personalo rolė<SmartSelect value={newRole} disabled={busy} onChange={e=>{const role=e.target.value as PresetRole;setNewRole(role);setInitialRoutes({});setInitialRights(defaultStaffPermissions(role,templates));}} className="w-full rounded-lg border bg-background p-3"><option value="director">Direktorė</option><option value="manager">Vadybininkas</option><option value="worker">Darbuotojas</option></SmartSelect></label><label className="space-y-1 text-sm font-medium">Darbo pradžia<input type="date" required value={startDate} disabled={busy} onChange={e=>setStartDate(e.target.value)} className="block w-full min-w-0 rounded-lg border bg-background p-3"/></label></>}
        <label className="space-y-1 text-sm font-medium">El. paštas (prisijungimo vardas)
          <input type="email" inputMode="email" autoCapitalize="none" autoCorrect="off" spellCheck={false} required={!selectedAccount} disabled={busy||!!selectedAccount} className="w-full rounded-lg border bg-background p-3" value={email} onChange={e=>setEmail(e.target.value)} autoComplete="off" placeholder="darbuotojas@example.com"/>
        </label>
        {selectedAccount?<div className="sm:col-span-2 rounded-lg border bg-muted/40 p-3"><p className="font-semibold">Esamos teisės · {roleLabel(selectedAccount)}</p><div className="mt-2 grid gap-1 sm:grid-cols-2">{SA_MODULES.map(m=><div key={m.key} className="flex justify-between gap-2 text-sm"><span>{m.name}</span><span>{LEVELS.find(l=>l.value===(selectedAccount.permissions[m.key]??"none"))?.label}</span></div>)}</div><Button className="mt-3" type="button" variant="outline" onClick={()=>{setExpanded(selectedAccount.userId);requestAnimationFrame(()=>document.getElementById("sa-account-"+selectedAccount.userId)?.scrollIntoView({block:"center",behavior:"smooth"}));}}>Atidaryti paskyrą</Button></div>:<>
        <div className="sm:col-span-2 space-y-2">
          <p className="text-sm font-semibold">Prieigos šablonas · {ROLE_LABEL[presetRole]}</p><Button type="button" variant="outline" size="sm" disabled={busy||!hasTarget} onClick={()=>applyTemplate(presetRole)}>Atkurti numatytus</Button>
          <p className="text-xs text-muted-foreground">Numatytieji leidimai pritaikomi naujai paskyrai. Juos galima keisti individualiai. Direktorė naudoja esamą vadybininko prieigos mechanizmą. Esamų paskyrų teisės automatiškai nekeičiamos.</p>
          {presetRole!=="director"&&<Button type="button" variant="outline" size="sm" disabled={busy||loading||!hasTarget||Boolean(error)} onClick={()=>void saveTemplate()}>Išsaugoti kaip šabloną</Button>}
          <NamedPermissionTemplates key={personRole+":"+personId} role={personRole} rights={initialRights} routeRights={initialRoutes} templates={namedTemplates} ready={namedReady} disabled={busy||!hasTarget||loading||Boolean(error)} supported={supported} onApply={(rights,routes)=>{resetRemembered("new:"+mode+":"+personId+":"+newRole);setInitialRights(rights);setInitialRoutes(routes)}} onSave={saveNamed} onDelete={deleteNamed}/>
          {personRole==="worker"&&initialRights.jobs==="edit"&&initialRights.photos!=="edit"&&<p role="status" className="text-xs text-amber-700">Be nuotraukų redagavimo teisės darbo užbaigimo funkcija neprieinama.</p>}
          <div className="flex flex-wrap gap-2"><Button type="button" variant={menuPreview?"outline":"default"} onClick={()=>setMenuPreview(false)}>Prieigos teisės</Button><Button type="button" variant={menuPreview?"default":"outline"} onClick={()=>setMenuPreview(true)}>Meniu peržiūra</Button></div>
          {menuPreview?<div className="rounded-lg border p-3">{SA_MODULES.filter(menuAllowed).map(m=><p key={m.key} className="py-1">{m.name}</p>)}{INVENTORY_MODULES.filter(m=>routeAudience({role:personRole,permissions:initialRights,routePermissions:initialRoutes},m.path)!=="denied").map(m=><p key={m.key} className="py-1">{m.label}</p>)}{routeReady&&initialRights.addresses&&initialRights.addresses!=="none"&&initialRoutes.tabelis&&initialRoutes.tabelis!=="none"&&<p className="pl-4 py-1">Adresų tabelis</p>}{routeReady&&["view","edit"].includes(initialRights.people??"none")&&["view","edit"].includes(initialRoutes.employeeTabelis??"none")&&<p className="pl-4 py-1">Darbuotojų tabelis</p>}</div>:<PermissionMenu key={"new:"+mode+":"+personId+":"+newRole} remember={rememberedLevels.current} scope={"new:"+mode+":"+personId+":"+newRole} routeReady={routeReady} routeRights={initialRoutes} onRouteChange={(key,level)=>setInitialRoutes(d=>({...d,[key]:level}))} rights={initialRights} busy={busy} supported={supported} limitNote={limitNote} onChange={(key,level)=>setInitialRights(d=>({...d,[key]:level}))}/>}
        </div>
        <Button className="sm:col-span-2" disabled={busy||coreBusy||loading||Boolean(error)||!hasTarget||!email.trim()||mode==="new"&&(!newName.trim()||!startDate)} type="submit"><MailPlus className="size-4"/> {manualEnabled?"Sukurti kvietimo nuorodą":"Parengti neaktyvuotą paskyrą"}</Button></>}
      </form>
      <p className="text-xs text-muted-foreground">Nuorodą persiųskite tik konkrečiam gavėjui. Laiškas automatiškai nesiunčiamas. Susietos paskyros pakartotinai kurti negalima.</p>
    </section>

    <section className="card-surface space-y-3 p-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">Paskyros ir funkcijų teisės</h2>
        {error&&<Button disabled={loading||busy} variant="outline" size="sm" onClick={()=>void reload()}>
          <RefreshCcw className="size-4"/> Bandyti dar kartą
        </Button>}
      </div>
      <p className="text-sm text-muted-foreground">Leidimus galite bet kada papildyti arba sumažinti. „Nėra prieigos“ visiškai paslepia funkciją. Paskyrą galima laikinai sustabdyti arba pažymėti pašalinta, išsaugant istoriją. Darbų archyvavimas ir trynimas lieka administratoriui.</p>
      {loading?<LoadingIndicator compact/>:error?<p role="alert" className="text-destructive">{error}</p>:visibleAccounts.length===0?
        <p className="text-muted-foreground">Paskyrų nerasta.</p>:
        <div className="space-y-3">{visibleAccounts.map(a=><div id={"sa-account-"+a.userId} key={a.userId} className="rounded-lg border">
          <button type="button" onClick={()=>setExpanded(v=>v===a.userId?"":a.userId)}
            aria-expanded={expanded===a.userId} className="flex w-full items-center justify-between gap-2 p-3 text-left">
            <span className="flex min-w-0 items-center gap-3">
              {a.role==="admin"?<ShieldCheck className="size-6 shrink-0 text-primary"/>:<UserRound className="size-6 shrink-0"/>}
              <span className="min-w-0">
                <span className="block truncate font-semibold">{a.displayName||a.email}</span>
                {a.displayName&&<span className="block truncate text-xs text-muted-foreground">{a.email}</span>}
                <span className="block text-xs text-muted-foreground">{roleLabel(a)} · {a.state==="pending"&&a.invitationExpiresAt&&Date.parse(a.invitationExpiresAt)<=Date.now()?"Kvietimas pasibaigęs":stateLabel[a.state]}</span>
              </span>
            </span>
            {expanded===a.userId?<ChevronUp className="size-5 shrink-0"/>:<ChevronDown className="size-5 shrink-0"/>}
          </button>
          {expanded===a.userId&&<div className="space-y-3 border-t p-3">
            {a.state!=="deleted"&&a.role!=="admin"&&<PrivateVehiclePermission key={a.userId} userId={a.userId} disabled={busy}/>}
            {a.role==="admin"?<p className="text-sm">Administratoriaus teisės pilnos, įskaitant savo privačių automobilių valdymą. Kitų paskyrų privatūs automobiliai nematomi.</p>:a.state==="deleted"?<div className="space-y-2"><p className="text-sm">{a.email?"Sena pašalinta paskyra dar rezervuoja el. paštą.":"Prisijungimas pašalintas, el. paštas atlaisvintas. Istorija išsaugota."}</p>{a.email&&<Button variant="destructive" disabled={busy} onClick={()=>{setDeleteTarget(a);setDeleteConfirmation("");}}><Trash2 className="size-4"/> Atlaisvinti el. paštą</Button>}</div>:<>
              {a.state==="pending"&&<p className="text-xs text-muted-foreground">{activationReadiness(a,people.find(p=>p.id===a.personId)).eligible?"Paskyra tinkama vienkartiniam kvietimui.":"Aktyvavimui trūksta tinkamo personalo ryšio."}</p>}
              <div className="space-y-2 rounded-lg border p-3">
                {a.personId&&people.some(p=>p.id===a.personId)&&<><label className="block text-sm font-medium">Paskyros rolė<SmartSelect aria-label="Paskyros rolė" value="" disabled={busy} onChange={e=>{const role=e.target.value as PresetRole;if(["director","manager","worker"].includes(role))void changeAccountRole(a,role);}} className="mt-1 w-full rounded-lg border bg-background p-2"><option value="">Pakeisti rolę · {roleLabel(a)}</option><option value="director">Direktorė / direktorius</option><option value="manager">Vadybininkas</option><option value="worker">Darbuotojas</option></SmartSelect></label>{technicalStaffRole(presetForPerson(people.find(p=>p.id===a.personId)))!==a.role&&<p role="status" className="text-sm text-amber-700">Personalo pareigos ir paskyros rolė nesutampa. Pasirinkite teisingą rolę; esamos teisės nebus pakeistos.</p>}</>}
                <label className="block text-sm font-medium">Pritaikyti prieigos šabloną<SmartSelect aria-label="Paskyros prieigos šablonas" className="mt-1 w-full min-w-0 rounded-lg border bg-background p-2" value="" disabled={busy} onChange={e=>{const preset=e.target.value as PresetRole;if(!["worker","manager","director"].includes(preset)||technicalStaffRole(preset)!==a.role)return;resetRemembered(a.userId);const next=defaultStaffPermissions(preset,templates);setDrafts(d=>({...d,[a.userId]:{...(d[a.userId]||a.permissions),...next}}));setRouteDrafts(d=>({...d,[a.userId]:{...(d[a.userId]??a.routePermissions??{}),tabelis:"none"}}));}}><option value="">Pasirinkti šabloną</option>{a.role==="manager"?<><option value="manager">Vadybininkas</option><option value="director">Direktorė</option></>:<option value="worker">Darbuotojas</option>}</SmartSelect></label>
                <p className="text-xs text-muted-foreground">Šablonas pakeičia tik redaguojamą juodraštį. Individualiai koreguokite ir paspauskite „Išsaugoti teises“.</p>
                <NamedPermissionTemplates key={a.userId} role={a.role} rights={drafts[a.userId]||a.permissions} routeRights={routeDrafts[a.userId]??a.routePermissions??{}} templates={namedTemplates} ready={namedReady} disabled={busy} supported={supported} onApply={(rights,routes)=>{resetRemembered(a.userId);setDrafts(d=>({...d,[a.userId]:rights}));setRouteDrafts(d=>({...d,[a.userId]:{...(d[a.userId]??a.routePermissions??{}),tabelis:routes.tabelis??"none",...inventoryRights(routes)}}))}} onSave={saveNamed} onDelete={deleteNamed}/>
                <label className="block text-sm">Kopijuoti esamos paskyros modulio teises<SmartSelect className="mt-1 w-full min-w-0 rounded-lg border bg-background p-2 text-sm" aria-label="Kopijuoti paskyros teises" value="" disabled={busy} onChange={e=>{const source=visibleAccounts.find(x=>x.userId===e.target.value&&x.userId!==a.userId&&x.role===a.role&&x.state!=="deleted");if(source){resetRemembered(a.userId);setDrafts(d=>({...d,[a.userId]:{...source.permissions}}));setRouteDrafts(d=>({...d,[a.userId]:{...(d[a.userId]??a.routePermissions??{}),tabelis:source.routePermissions?.tabelis??"none",...inventoryRights(source.routePermissions)}}));}}}><option value="">Pasirinkti paskyrą</option>{visibleAccounts.filter(x=>x.userId!==a.userId&&x.role===a.role&&x.state!=="deleted").map(x=><option key={x.userId} value={x.userId}>{x.displayName||x.email}</option>)}</SmartSelect></label>
                <div className="flex flex-wrap gap-2"><AccountMenuPreview userId={a.userId} name={a.displayName||a.email} role={a.role} saved={a.permissions} draft={drafts[a.userId]||a.permissions} savedRoutes={a.routePermissions??{}} draftRoutes={routeDrafts[a.userId]??a.routePermissions??{}} disabled={busy}/><AccountPermissionHistory userId={a.userId} name={a.displayName||a.email} disabled={busy} onRestore={(rights,routes)=>{resetRemembered(a.userId);setDrafts(d=>({...d,[a.userId]:rights}));if(routes)setRouteDrafts(d=>({...d,[a.userId]:{...(d[a.userId]??a.routePermissions??{}),...routes}}))}}/></div>
                <PermissionMenu remember={rememberedLevels.current} scope={a.userId} routeReady={routeReady} routeRights={routeDrafts[a.userId]??a.routePermissions??{}} onRouteChange={(key,level)=>setRouteDrafts(d=>({...d,[a.userId]:{...(d[a.userId]??a.routePermissions??{}),[key]:level}}))} rights={drafts[a.userId]||a.permissions} busy={busy} supported={supported} limitNote={limitNote} onChange={(key,level)=>setDrafts(d=>({...d,[a.userId]:{...(d[a.userId]||a.permissions),[key]:level}}))}/>
              </div>
              <StaffSharePermission key={a.userId} userId={a.userId} disabled={busy}/>
              <div className="flex flex-wrap items-center gap-2">
                {manualEnabled&&["pending","active"].includes(a.state)&&<Button variant="outline" disabled={busy} onClick={()=>void generate(a)}><Copy className="size-4"/>{a.state==="pending"?(a.invitationExpiresAt?"Sukurti naują kvietimą":"Sukurti kvietimo nuorodą"):"Atkurti slaptažodį"}</Button>}
                <Button onClick={()=>void save(a)} disabled={busy}><Check className="size-4"/> Išsaugoti teises</Button>
                <Button variant="outline" disabled={busy} onClick={()=>void toggle(a)}>
                  {a.active?<Lock className="size-4"/>:<Unlock className="size-4"/>}
                  {a.active?"Sustabdyti paskyrą":"Atblokuoti paskyrą"}
                </Button>
                <Button variant="destructive" disabled={busy} onClick={()=>{setDeleteTarget(a);setDeleteConfirmation("");}}>
                  <Trash2 className="size-4"/> Ištrinti paskyrą
                </Button>
              </div>
            </>}
          </div>}
        </div>)}</div>}
    </section>

    {!loading&&!error&&legacyReserved.length>0&&<details className="card-surface space-y-2 p-4"><summary className="cursor-pointer text-sm font-semibold">Senos pašalintos paskyros, kurių el. paštas dar rezervuotas ({legacyReserved.length})</summary>{legacyReserved.map(a=><div key={a.userId} className="flex flex-wrap items-center justify-between gap-2 border-t py-2 text-sm"><span>{a.displayName} · {a.email}</span><Button size="sm" variant="outline" disabled={busy} onClick={()=>{setDeleteTarget(a);setDeleteConfirmation("");}}>Atlaisvinti el. paštą</Button></div>)}</details>}
    <Dialog open={Boolean(link)} onOpenChange={open=>{if(!open)setLink(null)}}><DialogContent><DialogHeader><DialogTitle>{link?.reset?"Slaptažodžio atkūrimo nuoroda":"Kvietimas sukurtas"}</DialogTitle><DialogDescription>Galioja iki {link?new Date(link.expiresAt).toLocaleString("lt-LT",{timeZone:"Europe/Vilnius"}):""} (Lietuvos laiku). Siųskite tik numatytam gavėjui.</DialogDescription></DialogHeader>
      {link&&<div className="space-y-2 text-sm"><p><strong>{link.account.displayName}</strong> · {roleLabel(link.account)}</p><label className="block">Prisijungimo vardas (el. paštas)<input readOnly value={link.account.email} onFocus={e=>e.target.select()} className="mt-1 w-full rounded border p-2"/></label></div>}
      <input aria-label="Kvietimo nuoroda" readOnly value={link?.url??""} onFocus={e=>e.target.select()} className="min-w-0 w-full rounded border p-2 text-sm"/>
      <Button onClick={async()=>{if(!link)return;const heading=link.reset?"Slaptažodžio atkūrimas – Švari aplinka":"Kvietimas prisijungti prie Švari aplinka sistemos";const message=[heading,"","Sveiki, "+link.account.displayName+",","","Prisijungimo vardas: "+link.account.email,"",link.reset?"Nustatykite naują slaptažodį:":"Aktyvuokite paskyrą ir susikurkite slaptažodį:",link.url,"","Nuoroda galioja iki "+new Date(link.expiresAt).toLocaleString("lt-LT",{timeZone:"Europe/Vilnius"})+" (Lietuvos laiku).","Pagarbiai, Švari aplinka administracija"].join("\n");try{await navigator.clipboard.writeText(message);toast.success("Visas kvietimas nukopijuotas");}catch{toast.error("Kopijuoti nepavyko. Nukopijuokite nuorodą rankiniu būdu.");}}}><Copy className="size-4"/> Kopijuoti visą kvietimą</Button>
      <Button variant="outline" onClick={async()=>{if(!link)return;try{await navigator.clipboard.writeText(link.url);toast.success("Nuoroda nukopijuota");}catch{toast.error("Pažymėkite nuorodą ir nukopijuokite rankiniu būdu.");}}}><Copy className="size-4"/> Kopijuoti tik nuorodą</Button>
      <p className="text-xs text-muted-foreground">Naudotojas slaptažodį susikurs savarankiškai.</p>
    </DialogContent></Dialog>
    <Dialog open={Boolean(deleteTarget)} onOpenChange={open=>{if(!open&&!busy){setDeleteTarget(null);setDeleteConfirmation("");}}}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-destructive">Pašalinti prisijungimo paskyrą?</DialogTitle>
          <DialogDescription>
            Prisijungimas išjungiamas, sesijos ir aktyvavimo žetonai atšaukiami. Paskyra pažymima pašalinta; istorija išlieka. Šiame etape paskyros atkurti negalima.
            Istoriniai darbo, adreso ir nuotraukų įrašai nebus ištrinti.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          <p className="text-sm">Norėdami patvirtinti, įveskite visą el. pašto adresą: <strong>{deleteTarget?.email}</strong></p>
          <input type="email" inputMode="email" autoCapitalize="none" autoCorrect="off" spellCheck={false} autoComplete="off" aria-label="Patvirtinti ištrinimą el. paštu"
            value={deleteConfirmation} onChange={e=>setDeleteConfirmation(e.target.value)}
            className="w-full rounded-lg border border-input bg-background p-3" placeholder="Įveskite el. paštą"/>
          <p className="text-xs text-muted-foreground">Jeigu žmogui tik laikinai nereikia prieigos, rinkitės „Sustabdyti paskyrą“.</p>
        </div>
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={()=>{setDeleteTarget(null);setDeleteConfirmation("");}} disabled={busy}>Atšaukti</Button>
          <Button variant="destructive" disabled={busy||!deleteTarget||!accountDeletionConfirmed(deleteTarget.email,deleteConfirmation)}
            onClick={()=>void deleteAccount()}>
            <Trash2 className="size-4"/> Pašalinti paskyrą
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  </div>;
}
