import {useEffect,useState} from "react";
import {Button} from "@/components/ui/button";
import {Dialog,DialogContent,DialogDescription,DialogHeader,DialogTitle,DialogFooter} from "@/components/ui/dialog";
import {Eye} from "lucide-react";
import {visibleNavForSession} from "./AppShell";
import {NAV_GROUPS} from "@/lib/navigation-groups.mjs";
import {effectiveRouteAccess} from "@/lib/route-permissions.mjs";
import {type RouteRights} from "./NamedPermissionTemplates";
import {type SAPermissionMap,SA_MODULES} from "@/lib/sa-access";
export function AccountMenuPreview({userId,name,role,saved,draft,savedRoutes,draftRoutes,disabled}:{userId:string;name:string;role:"worker"|"manager";saved:SAPermissionMap;draft:SAPermissionMap;savedRoutes:RouteRights;draftRoutes:RouteRights;disabled:boolean}){
 const [open,setOpen]=useState(false),[mode,setMode]=useState<"saved"|"draft">("draft"),[privateVehicles,setPrivateVehicles]=useState<boolean|null>(null);
 useEffect(()=>{if(!open)return;const c=new AbortController();setPrivateVehicles(null);void fetch("/api/workspace/private-vehicles?"+new URLSearchParams({userId}),{signal:c.signal,credentials:"same-origin",cache:"no-store",redirect:"error",referrerPolicy:"no-referrer"}).then(async r=>{const v=await r.json();if(!r.ok||v?.ok!==true||typeof v.allowed!=="boolean")throw Error("GRANT_UNCONFIRMED");if(!c.signal.aborted)setPrivateVehicles(v.allowed);}).catch(()=>{});return()=>c.abort()},[userId,open]);
 const permissions=mode==="draft"?draft:saved;
 const routePermissions=mode==="draft"?draftRoutes:savedRoutes;
 const visible=visibleNavForSession({role,permissions,routePermissions,privateVehicles:privateVehicles===true});
 const groups=[["PAGRINDAS",NAV_GROUPS.main],["KOMANDA",NAV_GROUPS.team],["INVENTORIUS",NAV_GROUPS.inventory],["VALDYMAS",NAV_GROUPS.management],["ADMINISTRAVIMAS",NAV_GROUPS.administration],["NUSTATYMAI",NAV_GROUPS.settings],["ARCHYVAS",NAV_GROUPS.archive],["MANO PASKYRA",NAV_GROUPS.personal]] as const;
 return <><Button type="button" variant="outline" disabled={disabled} onClick={()=>{setMode("draft");setOpen(true)}}><Eye className="size-4"/> Peržiūrėti paskyros meniu</Button>
 <Dialog open={open} onOpenChange={setOpen}><DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-md"><DialogHeader><DialogTitle>Peržiūra: {name}</DialogTitle><DialogDescription>Tik navigacijos peržiūra. Prisijungimo sesija nekeičiama, paskyros duomenys neatidaromi, veiksmai nevykdomi.</DialogDescription></DialogHeader>
 <div className="flex flex-wrap gap-2"><Button type="button" size="sm" variant={mode==="draft"?"default":"outline"} onClick={()=>setMode("draft")}>Juodraštis</Button><Button type="button" size="sm" variant={mode==="saved"?"default":"outline"} onClick={()=>setMode("saved")}>Išsaugotos teisės</Button></div>
 {privateVehicles===null&&<p className="text-xs text-muted-foreground">Privačių automobilių teisė dar nepatvirtinta; šios skiltys nerodomos.</p>}
 <div className="rounded-xl border border-sidebar-border bg-sidebar p-3 text-sidebar-foreground">{groups.map(([label,paths])=>{const items=paths.flatMap((path:string)=>visible.filter(n=>n.to===path));return items.length?<section className="border-b border-sidebar-border py-2 last:border-b-0" key={label}><h3 className="px-2 text-[10px] font-semibold tracking-widest">{label}</h3>{items.map(n=>{const Icon=n.icon,m=SA_MODULES.find(m=>m.path===n.to);return <div key={n.to} className="flex min-h-10 items-center gap-2 rounded-lg px-2 py-1 text-sm"><Icon className="size-4 shrink-0"/><span className="flex-1">{n.label}</span><span className="text-xs opacity-70">{n.to==="/tabelis"?effectiveRouteAccess({role,permissions,routePermissions},"tabelis")==="edit"?"Redaguoti":"Peržiūrėti":m?.key==="account"||m&&permissions[m.key]==="edit"?"Redaguoti":m?"Peržiūrėti":"Atskira prieiga"}</span></div>})}</section>:null})}</div>
 <DialogFooter><Button type="button" variant="outline" onClick={()=>setOpen(false)}>Uždaryti</Button></DialogFooter></DialogContent></Dialog></>;
}
