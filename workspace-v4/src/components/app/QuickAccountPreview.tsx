import {useEffect,useState} from "react";
import {UsersRound} from "lucide-react";
import {Button} from "@/components/ui/button";
import {Dialog,DialogContent,DialogTitle,DialogDescription,DialogFooter} from "@/components/ui/dialog";
import {useWorkspace} from "@/lib/workspace";
import {quickPreviewAccounts} from "@/lib/quick-account-preview.mjs";
import {AccountNavigationPreview} from "./AccountMenuPreview";
import {AccountRecordPreview} from "./AccountRecordPreview";
import {pendingPhotos,updateHeld} from "@/lib/pwa-update-contract.mjs";
type Account=ReturnType<typeof quickPreviewAccounts>[number];
export function QuickAccountPreview({compact=false}:{compact?:boolean}){
 const {session}=useWorkspace();
 const [open,setOpen]=useState(false),[accounts,setAccounts]=useState<Account[]>([]),[selected,setSelected]=useState(""),[loading,setLoading]=useState(false),[error,setError]=useState(""),[privateGrant,setPrivateGrant]=useState<{id:string;allowed:boolean}|null>(null);
 const admin=session.role==="admin"&&session.permissions.account==="edit";
 useEffect(()=>{if(!open||!admin)return;let alive=true;const c=new AbortController();setAccounts([]);setSelected("");setPrivateGrant(null);setLoading(true);setError("");const timeout=setTimeout(()=>c.abort(),12000);
 void fetch("/api/workspace/accounts",{method:"GET",credentials:"same-origin",cache:"no-store",redirect:"error",referrerPolicy:"no-referrer",signal:c.signal}).then(async r=>{if(!r.ok)throw Error("ACCOUNT_LIST_UNCONFIRMED");return quickPreviewAccounts(await r.json())}).then(a=>{if(!c.signal.aborted)setAccounts(a)}).catch(()=>{if(alive)setError("Paskyrų sąrašo patvirtinti nepavyko.")}).finally(()=>{if(alive)setLoading(false);clearTimeout(timeout)});return()=>{alive=false;clearTimeout(timeout);c.abort()};},[open,admin,session.user.id,session.organization.id]);
 useEffect(()=>{if(!open||!admin||!selected)return;const c=new AbortController();setPrivateGrant(null);const timeout=setTimeout(()=>c.abort(),12000);
 void fetch("/api/workspace/private-vehicles?"+new URLSearchParams({userId:selected}),{method:"GET",credentials:"same-origin",cache:"no-store",redirect:"error",referrerPolicy:"no-referrer",signal:c.signal}).then(async r=>{const v=await r.json();if(!r.ok||v?.ok!==true||typeof v.allowed!=="boolean")throw Error("GRANT_UNCONFIRMED");if(!c.signal.aborted)setPrivateGrant({id:selected,allowed:v.allowed})}).catch(()=>{}).finally(()=>clearTimeout(timeout));return()=>{clearTimeout(timeout);c.abort()};},[open,admin,selected,session.user.id,session.organization.id]);
 if(!admin)return null;
 const account=accounts.find(a=>a.userId===selected),grant=privateGrant?.id===selected?privateGrant.allowed:null;
 return <><button type="button" aria-label="Peržiūrėti paskyros teises" title="Paskyrų peržiūra" className="inline-flex min-h-10 shrink-0 items-center gap-2 rounded-lg px-2 text-sm hover:bg-muted/50" onClick={()=>{if(!pendingPhotos()&&!updateHeld())setOpen(true)}}><UsersRound className="size-5"/>{!compact&&<span>Paskyros</span>}</button>
 <Dialog open={open} onOpenChange={v=>{setOpen(v);if(!v){setAccounts([]);setSelected("");setPrivateGrant(null);setError("");}}}><DialogContent className="max-w-md"><DialogTitle>Paskyrų peržiūra</DialogTitle><DialogDescription>Patikrinkite išsaugotą paskyros meniu ir modulių teises. Jūs liekate administratoriumi. Tai nėra prisijungimas kito asmens vardu.</DialogDescription>
 {loading?<p role="status" className="text-sm">Tikrinamos paskyros…</p>:error?<p role="alert" className="text-sm text-destructive">{error}</p>:accounts.length===0?<p className="text-sm text-muted-foreground">Aktyvių darbuotojų paskyrų nėra.</p>:<label className="space-y-1 text-sm font-medium"><span>Pasirinkite paskyrą</span><select className="w-full min-w-0 rounded-lg border bg-background p-2" value={selected} onChange={e=>setSelected(e.target.value)}><option value="">Pasirinkti</option>{accounts.map(a=><option key={a.userId} value={a.userId}>{a.name} · {a.role==="worker"?"Darbuotojas":"Vadybininko / direktorės rolė"}</option>)}</select></label>}
 {account&&<><p className="text-xs text-muted-foreground">Išsaugotos teisės · {account.name}</p>{grant===null&&<p className="text-xs text-muted-foreground">Privačių automobilių teisė nepatvirtinta; šios skiltys nerodomos.</p>}<AccountNavigationPreview role={account.role} permissions={account.permissions} routePermissions={account.routePermissions} privateVehicles={grant===true}/><AccountRecordPreview key={account.userId} target={account.userId} permissions={account.permissions}/></>}
 <DialogFooter><Button type="button" variant="outline" onClick={()=>{setOpen(false);setAccounts([]);setSelected("");setPrivateGrant(null);setError("")}}>Grįžti į administratoriaus peržiūrą</Button></DialogFooter></DialogContent></Dialog></>;
}
