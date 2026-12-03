import { useCallback, useEffect, useState, useRef, type FormEvent } from "react";
import { Check, ChevronDown, ChevronUp, MailPlus, RefreshCcw, ShieldCheck, UserRound, Lock, Unlock, Trash2, Copy, ExternalLink } from "lucide-react";
import {useRouteToast} from "@/lib/route-toast";
import {LoadingIndicator} from "@/components/app/LoadingIndicator";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {useCoreData} from "@/lib/core-data";
import { SA_MODULES, type SAAccess, type SAPermissionMap } from "@/lib/sa-access";
import { accountDeletionConfirmed } from "@/lib/account-lifecycle";
import {staffReadPlan} from "@/lib/staff-scope.mjs";
import {activationReadiness} from "@/lib/staff-release-contract.mjs";


type ManagedAccount = {
  userId:string;email:string;displayName:string;role:"admin"|"manager"|"worker";
  active:boolean;confirmed:boolean;createdAt:string;invitedAt:string|null;suspendedAt?:string|null;awaitingPassword?:boolean;
  permissions:SAPermissionMap;personId:string|null;revision:string;state:"pending"|"active"|"suspended"|"deleted";
};
type ApiResponse = {ok:boolean;code?:string;accounts?:ManagedAccount[];account?:ManagedAccount;deliveryEnabled?:boolean;manualLinksEnabled?:boolean;livePermissionsEnabled?:boolean;manualLink?:string;expiresAt?:string};
const LEVELS:{value:SAAccess;label:string}[]=[
  {value:"none",label:"Nėra prieigos"},
  {value:"view",label:"Peržiūrėti"},
  {value:"edit",label:"Redaguoti"}
];
const ROLE_LABEL:{[key:string]:string}={
  admin:"Administratorius",manager:"Vadybininkas",worker:"Darbuotojas"
};

// Original account management card and permission layout, staged; no public route yet.
export function AccountManagementCandidate(){
 const toast=useRouteToast();
  const {data:{people}}=useCoreData();
  const [loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState("");
  const [accounts,setAccounts]=useState<ManagedAccount[]>([]),[expanded,setExpanded]=useState("");
  const [email,setEmail]=useState(""),[personId,setPersonId]=useState("");
  const [initialRights,setInitialRights]=useState<SAPermissionMap>({}),[menuPreview,setMenuPreview]=useState(false),[manualEnabled,setManualEnabled]=useState(false),[livePermissions,setLivePermissions]=useState(false),[link,setLink]=useState<{url:string;expiresAt:string}|null>(null);
  const [drafts,setDrafts]=useState<Record<string,SAPermissionMap>>({});
  const [deleteTarget,setDeleteTarget]=useState<ManagedAccount|null>(null),[deleteConfirmation,setDeleteConfirmation]=useState("");
  const lock=useRef(false);
  const invoke=useCallback(async(command?:Record<string,unknown>):Promise<ApiResponse>=>{
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),20000);
    try{
     const response=await fetch("/api/workspace/accounts",{method:command?"POST":"GET",...(command?{headers:{"content-type":"application/json"},body:JSON.stringify(command)}:{}),signal:controller.signal,cache:"no-store",credentials:"same-origin",redirect:"error",referrerPolicy:"no-referrer"});
     if(response.status===401){location.replace("/");throw Error("LOGIN_REQUIRED");}
     const result=await response.json();
     if(!response.ok||result?.ok!==true||result.deliveryEnabled!==false)throw Error(typeof result?.code==="string"?result.code:"ACCOUNT_UNCONFIRMED");
     if(command?(!result.account||typeof result.account.revision!=="string"||(command.userId&&result.account.userId!==command.userId)):!Array.isArray(result.accounts))throw Error("ACCOUNT_UNCONFIRMED");
     return result;
    }finally{clearTimeout(timer);}
  },[]);
  const reload=useCallback(async()=>{
    setLoading(true);setError("");setAccounts([]);setDrafts({});
    try{const data=await invoke();const list=data.accounts!;setManualEnabled(data.manualLinksEnabled===true);setLivePermissions(data.livePermissionsEnabled===true);
      setAccounts(list);setDrafts(Object.fromEntries(list.map(a=>[a.userId,{...a.permissions}])));
    }catch{setError("Paskyrų duomenys nepatvirtinti. Atnaujinkite.");}
    finally{setLoading(false);}
  },[invoke]);
  useEffect(()=>{void reload()},[reload]);
  const run=async(command:Record<string,unknown>,success:string,after?:()=>void)=>{
    if(lock.current)return;
    lock.current=true;setBusy(true);
    try{await invoke(command);toast.success(success);after?.();}
    catch{toast.error("Veiksmo rezultatas nepatvirtintas. Patikrinkite paskyrų sąrašą prieš kartodami.");}
    finally{await reload();lock.current=false;setBusy(false);}
  };
  const prepare=async(e:FormEvent)=>{
    e.preventDefault();if(!personId||!email.trim())return;
    if(lock.current)return;lock.current=true;setBusy(true);setLink(null);
    let account:ManagedAccount|undefined;
    try{
      const permissions=Object.fromEntries(SA_MODULES.filter(m=>m.key!=="account").map(m=>[m.key,initialRights[m.key]??"none"]));
      account=(await invoke({action:"prepare",personId,email:email.trim(),permissions})).account!;
      setPersonId("");setEmail("");setInitialRights({});setExpanded(account.userId);
      if(manualEnabled){const result=await invoke({action:"invite",userId:account.userId,revision:account.revision});showLink(result);}
      else toast.success("Paskyra parengta; kvietimo nuorodų funkcija dar neaktyvi.");
    }catch{toast.error(account?"Paskyra sukurta. Kvietimas nepatvirtintas; generuokite jį paskyros kortelėje.":"Paskyros sukūrimas nepatvirtintas. Patikrinkite sąrašą.");}
    finally{await reload();lock.current=false;setBusy(false);}
  };
  function showLink(result:ApiResponse){
    if(typeof result.manualLink!=="string"||typeof result.expiresAt!=="string")throw Error("LINK_UNCONFIRMED");
    const u=new URL(result.manualLink);
    if(u.origin!==location.origin||!["/account/activate","/account/reset"].includes(u.pathname)||!/^#token=[A-Za-z0-9_-]{43}$/.test(u.hash)||u.search||!Number.isFinite(Date.parse(result.expiresAt)))throw Error("LINK_UNCONFIRMED");
    setLink({url:u.href,expiresAt:result.expiresAt});toast.success("Vienkartinė nuoroda sukurta");
  }
  async function generate(a:ManagedAccount){
    if(lock.current||!manualEnabled)return;
    if(!window.confirm("Sukurti naują vienkartinę nuorodą? Ankstesnė šios paskirties nuoroda nebegalios."))return;
    lock.current=true;setBusy(true);setLink(null);
    try{showLink(await invoke({action:a.state==="pending"?"invite":"reset_password",userId:a.userId,revision:a.revision}));}
    catch{toast.error("Nuorodos sukūrimas nepatvirtintas. Patikrinkite paskyrą.");}
    finally{await reload();lock.current=false;setBusy(false);}

  };
  const save=async(a:ManagedAccount)=>{
    const permissions=Object.fromEntries(SA_MODULES.filter(m=>m.key!=="account").map(m=>[m.key,drafts[a.userId]?.[m.key]??"none"]));
    await run({action:"permissions",userId:a.userId,revision:a.revision,permissions},livePermissions?"Paskyros teisės išsaugotos; atsinaujins naudotojo įrenginyje.":"Paskyros teisės išsaugotos. Ankstesnės sesijos atšauktos.");
  };
  const toggle=async(a:ManagedAccount)=>{
    if(a.state==="deleted"||a.role==="admin")return;
    const restore=a.state==="suspended";
    if(!window.confirm(restore?"Atblokuoti paskyrą? Ankstesnės teisės išliks, bet reikės aktyvuoti paskyrą, jei dar nėra slaptažodžio.":"Sustabdyti paskyrą ir atšaukti visas jos sesijas?"))return;
    await run({action:restore?"restore":"suspend",userId:a.userId,revision:a.revision},restore?"Paskyros blokavimas panaikintas":"Paskyra sustabdyta");
  };
  const deleteAccount=async()=>{
    const a=deleteTarget;if(!a||!accountDeletionConfirmed(a.email,deleteConfirmation))return;
    await run({action:"delete",userId:a.userId,revision:a.revision,confirmation:deleteConfirmation},"Prisijungimas išjungtas. Istorija ir personalo įrašas išsaugoti.",()=>{setDeleteTarget(null);setDeleteConfirmation("");setExpanded("");});
  };
  const selectable=people.filter(p=>["darbuotojas","vadybininkas"].includes(p.role)&&["aktyvus","atostogos"].includes(p.status)&&!accounts.some(a=>a.personId===p.id));
  const personRole=people.find(p=>p.id===personId)?.role==="vadybininkas"?"manager":"worker";
  const menuAllowed=(m:typeof SA_MODULES[number])=>m.key==="account"||initialRights[m.key]!=="none"&&Boolean(initialRights[m.key])&&(m.key==="messages"||Boolean(staffReadPlan({role:personRole,permissions:initialRights},m.path)));
  const supported=(k:string)=>["overview","calendar","jobs","addresses","people","messages","photos","inspections"].includes(k);
  const stateLabel={pending:"Laukia aktyvavimo",active:"Aktyvi",suspended:"Sustabdyta",deleted:"Pašalinta"};
  return <div className="space-y-5">
    <section className="card-surface space-y-4 p-5">
      <h2 className="flex items-center gap-2 text-lg font-semibold"><MailPlus className="size-5"/> Parengti naudotojo paskyrą</h2>
      <p className="text-sm text-muted-foreground">Registracija nevieša. Paskyra susiejama su esamu personalo įrašu, rolė nustatoma pagal personalo rolę. Teises pasirinkite prieš sukurdami kvietimą. Nepasirinkti moduliai paslėpti.</p>
      <form onSubmit={prepare} className="grid gap-3 sm:grid-cols-2">
        <label className="space-y-1 text-sm font-medium">Darbuotojas arba vadybininkas
          <select required disabled={busy||loading||Boolean(error)} value={personId} onChange={e=>setPersonId(e.target.value)} className="w-full rounded-lg border bg-background p-3">
            <option value="">Pasirinkite personalo įrašą</option>
            {selectable.map(p=><option key={p.id} value={p.id}>{p.name} · {p.role==="vadybininkas"?"Vadybininkas":"Darbuotojas"}</option>)}
          </select>
        </label>
        <label className="space-y-1 text-sm font-medium">El. paštas
          <input type="email" required disabled={busy} className="w-full rounded-lg border bg-background p-3" value={email} onChange={e=>setEmail(e.target.value)} autoComplete="off" placeholder="darbuotojas@example.com"/>
        </label>
        <div className="sm:col-span-2 space-y-2">
          <div className="flex flex-wrap gap-2"><Button type="button" variant={menuPreview?"outline":"default"} onClick={()=>setMenuPreview(false)}>Prieigos teisės</Button><Button type="button" variant={menuPreview?"default":"outline"} onClick={()=>setMenuPreview(true)}>Meniu peržiūra</Button></div>
          {menuPreview?<div className="rounded-lg border p-3">{SA_MODULES.filter(menuAllowed).map(m=><p key={m.key} className="py-1">{m.name}</p>)}</div>:SA_MODULES.filter(m=>!["account","history"].includes(m.key)).map(m=><label key={m.key} className="grid grid-cols-[minmax(0,1fr)_minmax(0,10rem)] items-center gap-2 border-b py-2 text-sm"><span>{m.name}{!supported(m.key)&&<small className="block text-muted-foreground">Dar neprieinama personalui</small>}</span><select className="min-w-0 rounded-lg border bg-background p-2" value={initialRights[m.key]??"none"} disabled={busy||!supported(m.key)} onChange={e=>setInitialRights(d=>({...d,[m.key]:e.target.value as SAAccess}))}>{LEVELS.map(p=><option key={p.value} value={p.value}>{p.label}</option>)}</select></label>)}
        </div>
        <Button className="sm:col-span-2" disabled={busy||loading||Boolean(error)||!personId||!email.trim()} type="submit"><MailPlus className="size-4"/> {manualEnabled?"Sukurti kvietimo nuorodą":"Parengti neaktyvuotą paskyrą"}</Button>
      </form>
      <p className="text-xs text-muted-foreground">Nuorodą persiųskite tik konkrečiam gavėjui. Laiškas automatiškai nesiunčiamas. Susietos paskyros pakartotinai kurti negalima.</p>
    </section>

    <section className="card-surface space-y-3 p-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">Paskyros ir funkcijų teisės</h2>
        <Button disabled={loading||busy} variant="outline" size="sm" onClick={()=>void reload()}>
          <RefreshCcw className="size-4"/> Atnaujinti
        </Button>
      </div>
      <p className="text-sm text-muted-foreground">Leidimus galite bet kada papildyti arba sumažinti. „Nėra prieigos“ visiškai paslepia funkciją. Paskyrą galima laikinai sustabdyti arba pažymėti pašalinta, išsaugant istoriją. Darbų archyvavimas ir trynimas lieka administratoriui.</p>
      {loading?<LoadingIndicator compact/>:error?<p role="alert" className="text-destructive">{error}</p>:accounts.length===0?
        <p className="text-muted-foreground">Paskyrų nerasta.</p>:
        <div className="space-y-3">{accounts.map(a=><div key={a.userId} className="rounded-lg border">
          <button type="button" onClick={()=>setExpanded(v=>v===a.userId?"":a.userId)}
            aria-expanded={expanded===a.userId} className="flex w-full items-center justify-between gap-2 p-3 text-left">
            <span className="flex min-w-0 items-center gap-3">
              {a.role==="admin"?<ShieldCheck className="size-6 shrink-0 text-primary"/>:<UserRound className="size-6 shrink-0"/>}
              <span className="min-w-0">
                <span className="block truncate font-semibold">{a.displayName||a.email}</span>
                {a.displayName&&<span className="block truncate text-xs text-muted-foreground">{a.email}</span>}
                <span className="block text-xs text-muted-foreground">{ROLE_LABEL[a.role]} · {stateLabel[a.state]}</span>
              </span>
            </span>
            {expanded===a.userId?<ChevronUp className="size-5 shrink-0"/>:<ChevronDown className="size-5 shrink-0"/>}
          </button>
          {expanded===a.userId&&<div className="space-y-3 border-t p-3">
            {a.role==="admin"?<p className="text-sm">Administratoriaus teisės pilnos ir čia nekeičiamos.</p>:a.state==="deleted"?<p className="text-sm">Prisijungimas pašalintas, istoriniai ryšiai išsaugoti. Šiame etape paskyros atkurti negalima.</p>:<>
              {a.state==="pending"&&<p className="text-xs text-muted-foreground">{activationReadiness(a,people.find(p=>p.id===a.personId)).eligible?"Paskyra tinkama vienkartiniam kvietimui.":"Aktyvavimui trūksta tinkamo personalo ryšio."}</p>}
              <div className="space-y-2">
                {SA_MODULES.filter(m=>m.key!=="account").map(m=><div key={m.key} className="grid grid-cols-[1fr_minmax(130px,180px)] items-center gap-3 rounded-md border-b py-2">
                  <label htmlFor={a.userId+"-"+m.key} className="text-sm font-medium">{m.name}{!supported(m.key)&&<small className="block text-muted-foreground">Dar neprieinama personalui</small>}</label>
                  <select id={a.userId+"-"+m.key} value={drafts[a.userId]?.[m.key]||"none"}
                    onChange={e=>setDrafts(d=>({...d,[a.userId]:{...(d[a.userId]||{}),[m.key]:e.target.value as SAAccess}}))}
                    className="min-w-0 rounded-lg border bg-background px-2 py-2 text-sm" disabled={busy||!supported(m.key)}>
                    {LEVELS.map(p=><option key={p.value} value={p.value}>{p.label}</option>)}
                  </select>
                </div>)}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {manualEnabled&&["pending","active"].includes(a.state)&&<Button variant="outline" disabled={busy} onClick={()=>void generate(a)}><Copy className="size-4"/>{a.state==="pending"?"Sukurti kvietimo nuorodą":"Atkurti slaptažodį"}</Button>}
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

    <Dialog open={Boolean(link)} onOpenChange={open=>{if(!open)setLink(null)}}><DialogContent><DialogHeader><DialogTitle>Vienkartinė nuoroda</DialogTitle><DialogDescription>Galioja iki {link?new Date(link.expiresAt).toLocaleString("lt-LT"):""}. Siųskite tik numatytam gavėjui.</DialogDescription></DialogHeader><input aria-label="Kvietimo nuoroda" readOnly value={link?.url??""} onFocus={e=>e.target.select()} className="min-w-0 w-full rounded border p-2 text-sm"/><Button onClick={async()=>{if(!link)return;try{await navigator.clipboard.writeText(link.url);toast.success("Nuoroda nukopijuota");}catch{toast.error("Pažymėkite nuorodą ir nukopijuokite rankiniu būdu.");}}}><Copy className="size-4"/> Kopijuoti nuorodą</Button></DialogContent></Dialog>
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
          <input type="email" autoComplete="off" aria-label="Patvirtinti ištrinimą el. paštu"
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
