import {inventoryModuleForPath,inventoryRouteAccess} from "@/lib/inventory-permissions.mjs";
import {useEffect,useState} from "react";
import {Button} from "@/components/ui/button";
import {Dialog,DialogContent,DialogDescription,DialogHeader,DialogTitle,DialogFooter} from "@/components/ui/dialog";
import {Eye} from "lucide-react";
import {visibleNavForSession} from "./AppShell";
import {employeeTabelisAccess} from "@/lib/employee-tabelis.mjs";
import {permissionTreeForNav} from "@/lib/navigation-groups.mjs";
import {effectiveRouteAccess} from "@/lib/route-permissions.mjs";
import {type RouteRights} from "./NamedPermissionTemplates";
import {type SAPermissionMap,SA_MODULES} from "@/lib/sa-access";
export function AccountMenuPreview({userId,name,role,saved,draft,savedRoutes,draftRoutes,disabled}:{userId:string;name:string;role:"worker"|"manager";saved:SAPermissionMap;draft:SAPermissionMap;savedRoutes:RouteRights;draftRoutes:RouteRights;disabled:boolean}){
 const [open,setOpen]=useState(false),[mode,setMode]=useState<"saved"|"draft">("draft"),[privateVehicles,setPrivateVehicles]=useState<boolean|null>(null);
 useEffect(()=>{if(!open)return;const c=new AbortController();setPrivateVehicles(null);void fetch("/api/workspace/private-vehicles?"+new URLSearchParams({userId}),{signal:c.signal,credentials:"same-origin",cache:"no-store",redirect:"error",referrerPolicy:"no-referrer"}).then(async r=>{const v=await r.json();if(!r.ok||v?.ok!==true||typeof v.allowed!=="boolean")throw Error("GRANT_UNCONFIRMED");if(!c.signal.aborted)setPrivateVehicles(v.allowed);}).catch(()=>{});return()=>c.abort()},[userId,open]);
 const permissions=mode==="draft"?draft:saved;
 const routePermissions=mode==="draft"?draftRoutes:savedRoutes;
 const visible=visibleNavForSession({role,permissions,routePermissions,privateVehicles:privateVehicles===true});
 const renderRow=(path:string)=>{const n=visible.find(item=>item.to===path);if(!n)return null;const Icon=n.icon,m=SA_MODULES.find(m=>m.path===n.to),inventory=inventoryModuleForPath(n.to);return <div key={n.to} className="flex min-h-10 items-center gap-2 rounded-lg px-2 py-1 text-sm"><Icon className="size-4 shrink-0"/><span className="flex-1">{n.label}</span><span className="text-xs opacity-70">{inventory?inventoryRouteAccess({role,routePermissions,privateVehicles},inventory.kind)==="edit"?"Redaguoti":"Peržiūrėti":n.to==="/darbuotoju-tabelis"?employeeTabelisAccess({role,permissions,routePermissions})==="edit"?"Redaguoti":"Peržiūrėti":n.to==="/tabelis"?effectiveRouteAccess({role,permissions,routePermissions},"tabelis")==="edit"?"Redaguoti":"Peržiūrėti":m?.key==="account"||m&&permissions[m.key]==="edit"?"Redaguoti":m?"Peržiūrėti":"Atskira prieiga"}</span></div>;};
 return <><Button type="button" variant="outline" disabled={disabled} onClick={()=>{setMode("draft");setOpen(true)}}><Eye className="size-4"/> Peržiūrėti paskyros meniu</Button>
 <Dialog open={open} onOpenChange={setOpen}><DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-md"><DialogHeader><DialogTitle>Peržiūra: {name}</DialogTitle><DialogDescription>Tik navigacijos peržiūra. Prisijungimo sesija nekeičiama, paskyros duomenys neatidaromi, veiksmai nevykdomi.</DialogDescription></DialogHeader>
 <div className="flex flex-wrap gap-2"><Button type="button" size="sm" variant={mode==="draft"?"default":"outline"} onClick={()=>setMode("draft")}>Juodraštis</Button><Button type="button" size="sm" variant={mode==="saved"?"default":"outline"} onClick={()=>setMode("saved")}>Išsaugotos teisės</Button></div>
 {privateVehicles===null&&<p className="text-xs text-muted-foreground">Privačių automobilių teisė dar nepatvirtinta; rodomos tik patvirtintos įmonės teisės.</p>}
 <div className="rounded-xl border border-sidebar-border bg-sidebar p-3 text-sidebar-foreground">{permissionTreeForNav(visible.map(n=>n.to)).map(group=>{const rows=group.nodes.map(node=>{const children=node.children?.filter(child=>visible.some(n=>n.to===child.path))??[];const own=node.path?renderRow(node.path):null;if(!own&&!children.length)return null;return node.children?<div key={node.path??node.label}><p className="px-2 py-1 text-xs font-semibold">{node.label}</p><div className="ml-3 border-l border-sidebar-border pl-2">{own}{children.map(child=>renderRow(child.path))}</div></div>:own;}).filter(Boolean);return rows.length?<section className="border-b border-sidebar-border py-2 last:border-b-0" key={group.label}><h3 className="px-2 text-[10px] font-semibold tracking-widest">{group.label}</h3>{rows}</section>:null;})}</div>
 <DialogFooter><Button type="button" variant="outline" onClick={()=>setOpen(false)}>Uždaryti</Button></DialogFooter></DialogContent></Dialog></>;
}
