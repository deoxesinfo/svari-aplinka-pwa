import { Link, useRouterState } from "@tanstack/react-router";
import {SessionNavigationProvider,SessionHistoryButtons} from "@/lib/session-navigation.tsx";
import { SA_LAST_ROUTE_KEY } from "@/lib/navigation-persistence";
import { useEffect, useState, type ReactNode } from "react";
import {
  LayoutDashboard, CalendarDays, ClipboardList, Building2, Images, ShieldCheck, Settings, Users, ChartNoAxesCombined,
  PanelLeftClose, PanelLeftOpen, Menu, Sparkles, X, History, UserCircle, ScrollText, HardDrive, MessageSquare, LogOut, Trash2, ChevronDown, Package, CarFront, Wrench, SprayCan, Fuel, Megaphone, Archive,
} from "lucide-react";
import { useWorkspace } from "@/lib/workspace";
import {staffReadPlan} from "@/lib/staff-scope.mjs";
import { canView,moduleForPath,useSAAccess,SA_MODULES,type SAPermissionMap,type SARole } from "@/lib/sa-access";
import { cn } from "@/lib/utils";
import {previewIndicator} from "@/lib/ux-contract.mjs";
import {SA_RELEASE_VERSION} from "@/lib/release-version";
import {readTextSize} from "@/lib/display-size.mjs";
import {pendingPhotos,updateHeld} from "@/lib/pwa-update-contract.mjs";
import {Confirm} from "./ui-bits";
import {ReleaseBell,useReleaseNotice} from "@/components/app/ReleaseBell";
import {useUnreadMessages,UnreadBadge} from "@/components/app/UnreadMessages";
import {NAV_GROUPS,isAdminNav} from "@/lib/navigation-groups.mjs";
import {effectiveRouteAccess} from "@/lib/route-permissions.mjs";
import {routeAudience} from "@/lib/staff-release-contract.mjs";

export const NAV = [
  { to: "/", label: "Apžvalga", icon: LayoutDashboard },
  { to: "/kalendorius", label: "Planavimas", icon: CalendarDays },
  { to: "/darbai", label: "Darbai", icon: ClipboardList },
  { to: "/adresai", label: "Adresai", icon: Building2 },
  { to: "/darbuotojai", label: "Darbuotojai", icon: Users },
  { to: "/tabelis", label: "Adresų tabelis", icon: CalendarDays },
  { to: "/darbuotoju-tabelis", label: "Darbuotojų tabelis", icon: CalendarDays },
  { to: "/skelbimai", label: "Skelbimai", icon: Megaphone },
  { to: "/paskyru-valdymas", label: "Paskyrų valdymas", icon: Users },
  { to: "/nustatymai/gpt", label: "GPT Control Center", icon: ShieldCheck },
  { to: "/archyvas", label: "Personalo archyvas", icon: Archive },
  { to: "/archyvas/adresai", label: "Adresų archyvas", icon: Archive },
  { to: "/pranesimai", label: "Pranešimai", icon: MessageSquare },
  { to: "/analitika", label: "Ataskaitos", icon: ChartNoAxesCombined },
  { to: "/nuotraukos", label: "Nuotraukos", icon: Images },
  { to: "/saugykla", label: "Saugykla", icon: HardDrive },
  { to: "/patikrinimai", label: "Patikrinimai", icon: ShieldCheck },
  { to: "/pakeitimai", label: "Pakeitimų istorija", icon: History },
  { to: "/istorija", label: "Veiksmų istorija", icon: ScrollText },
  { to: "/paskyra", label: "Mano paskyra", icon: UserCircle },
  { to: "/siuksliadeze", label: "Šiukšliadėžė", icon: Trash2 },
  { to: "/nustatymai", label: "Nustatymai", icon: Settings },
  { to: "/inventorius/automobiliai", label: "Automobiliai", icon: CarFront },
  { to: "/inventorius/irankiai", label: "Įrankiai", icon: Wrench },
  { to: "/inventorius/priemones", label: "Valymo priemonės", icon: SprayCan },
  { to: "/inventorius/kuras", label: "Kuro apskaita", icon: Fuel },
] as const;

// Shared by the real sidebar and the non-impersonating permission preview.
export function visibleNavForSession(session:{role:SARole;permissions:SAPermissionMap;privateVehicles?:boolean;routePermissions?:import("./NamedPermissionTemplates").RouteRights},isAllowed?:(module:typeof SA_MODULES[number])=>boolean){
 return NAV.filter(n=>{if(routeAudience(session,n.to)==="denied")return false;const module=SA_MODULES.find(m=>m.path===n.to);return !module||!isAllowed||isAllowed(module);});
}

function useActive() {
  const path = useRouterState({ select: (r) => r.location.pathname });
  return (to: string) => (to === "/" ? path === "/" : path === to || path.startsWith(to + "/"));
}

function Brand({ compact }: { compact?: boolean }) {
  const {session}=useWorkspace();
  const email=session.user.email==="cloudflare-admin@sa.invalid" ? session.user.displayName : session.user.email;
  return (
    <div className="flex items-center gap-2.5">
      <div className="grid size-9 shrink-0 place-items-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">
        <Sparkles className="size-5" />
      </div>
      {!compact && (
        <div className="leading-tight">
          <div className="text-sm font-bold text-sidebar-accent-foreground">Švari Aplinka</div>
          <div className="text-xs text-sidebar-foreground/70">Darbų valdymas</div>
          {email&&<div className="mt-1 max-w-[186px] truncate text-[11px] text-sidebar-foreground/65" title={"Prisijungta: "+email} aria-label={"Prisijungta: "+email}>{email}</div>}
        </div>
      )}
    </div>
  );
}

function NavList({ collapsed, onNavigate, unread }: { collapsed?: boolean; onNavigate?: () => void; unread: number|null }) {
  const isActive = useActive();
  useSAAccess();
  const {session}=useWorkspace();
  const visible=visibleNavForSession(session,m=>canView(m.key));
  const addressesActive=isActive("/adresai")||isActive("/tabelis");
  const [addressesOpen,setAddressesOpen]=useState(addressesActive);
  useEffect(()=>{if(addressesActive)setAddressesOpen(true)},[addressesActive]);
  const peopleActive=isActive("/darbuotojai")||isActive("/darbuotoju-tabelis");
  const [peopleOpen,setPeopleOpen]=useState(peopleActive);
  useEffect(()=>{if(peopleActive)setPeopleOpen(true)},[peopleActive]);
  const settingsActive=NAV_GROUPS.settings.some(isActive);
  const inventoryActive=NAV_GROUPS.inventory.some(isActive);
  const [inventoryOpen,setInventoryOpen]=useState(inventoryActive);
  useEffect(()=>{if(inventoryActive)setInventoryOpen(true);},[inventoryActive]);
  const [settingsOpen,setSettingsOpen]=useState(settingsActive);
  const archiveActive=NAV_GROUPS.archive.some(isActive);
  const [archiveOpen,setArchiveOpen]=useState(archiveActive);
  useEffect(()=>{if(archiveActive)setArchiveOpen(true)},[archiveActive]);
  useEffect(()=>{if(settingsActive)setSettingsOpen(true);},[settingsActive]);
  const link=(n:typeof NAV[number],nested=false)=><Link key={n.to} to={n.to}
    onClick={e=>{if(pendingPhotos()){e.preventDefault();return;}onNavigate?.();}}
    title={collapsed?n.label:undefined}
    className={cn("relative flex min-h-10 items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring",isActive(n.to)?"bg-sidebar-accent text-sidebar-accent-foreground":"text-sidebar-foreground hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground",collapsed&&"justify-center px-0",nested&&!collapsed&&"min-h-9 py-1.5")}>
    <n.icon className={cn("size-[18px] shrink-0",isActive(n.to)&&"text-sidebar-primary")}/>
    {!collapsed&&<span className="min-w-0 flex-1">{n.to==="/nustatymai"&&nested?"Sistemos nustatymai":n.to==="/adresai"&&nested?"Adresų sąrašas":n.to==="/darbuotojai"&&nested?"Darbuotojų sąrašas":n.label}</span>}
    {n.to==="/pranesimai"&&<UnreadBadge count={unread} overlay={collapsed}/>}
  </Link>;
  const entries=(paths:readonly string[])=>paths.flatMap(path=>visible.filter(n=>n.to===path));
  if(collapsed)return <nav className="flex flex-col gap-1" aria-label="Pagrindinė navigacija">{[...entries(NAV_GROUPS.main),...entries(NAV_GROUPS.team),...entries(NAV_GROUPS.inventory),...entries(NAV_GROUPS.management),...entries(NAV_GROUPS.administration),...entries(NAV_GROUPS.settings),...entries(NAV_GROUPS.archive),...entries(NAV_GROUPS.personal)].map(n=>link(n))}</nav>;
  const section=(title:string,paths:readonly string[])=>{const items=entries(paths);return items.length?<section className="space-y-0.5 border-b border-sidebar-border pb-2"><h2 className="px-3 pt-1 text-[10px] font-semibold tracking-widest text-sidebar-foreground/65">{title}</h2>{items.map(n=>link(n))}</section>:null;};
  const settings=entries(NAV_GROUPS.settings),archive=entries(NAV_GROUPS.archive),admin=entries(NAV_GROUPS.administration);
  return <nav className="flex flex-col gap-2" aria-label="Pagrindinė navigacija">
    {entries(NAV_GROUPS.main).length>0&&<section className="space-y-0.5 border-b border-sidebar-border pb-2"><h2 className="px-3 pt-1 text-[10px] font-semibold tracking-widest text-sidebar-foreground/65">PAGRINDAS</h2>{entries(NAV_GROUPS.main).filter(n=>n.to!=="/tabelis").map(n=>n.to==="/adresai"?<div key={n.to}><button type="button" aria-expanded={addressesOpen} onClick={()=>setAddressesOpen(v=>!v)} className={cn("flex min-h-10 w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-sidebar-foreground hover:bg-sidebar-accent/60",addressesActive&&"bg-sidebar-accent text-sidebar-accent-foreground")}><Building2 className="size-[18px]"/><span className="flex-1 text-left">Adresai</span><ChevronDown className={cn("size-4",addressesOpen&&"rotate-180")}/></button>{addressesOpen&&<div className="ml-5 space-y-0.5 border-l border-sidebar-border pl-2">{entries(["/adresai","/tabelis"]).map(n=>link(n,true))}</div>}</div>:link(n))}{!entries(["/adresai"]).length&&entries(["/tabelis"]).map(n=>link(n))}</section>}
    {entries(NAV_GROUPS.team).length>0&&<section className="space-y-0.5 border-b border-sidebar-border pb-2"><h2 className="px-3 pt-1 text-[10px] font-semibold tracking-widest text-sidebar-foreground/65">KOMANDA</h2>{entries(NAV_GROUPS.team).filter(n=>n.to!=="/darbuotoju-tabelis").map(n=>n.to==="/darbuotojai"&&entries(["/darbuotoju-tabelis"]).length?<div key={n.to}><button type="button" aria-expanded={peopleOpen} onClick={()=>setPeopleOpen(v=>!v)} className={cn("flex min-h-10 w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-sidebar-foreground hover:bg-sidebar-accent/60",peopleActive&&"bg-sidebar-accent text-sidebar-accent-foreground")}><Users className="size-[18px]"/><span className="flex-1 text-left">Darbuotojai</span><ChevronDown className={cn("size-4",peopleOpen&&"rotate-180")}/></button>{peopleOpen&&<div className="ml-5 space-y-0.5 border-l border-sidebar-border pl-2">{entries(["/darbuotojai","/darbuotoju-tabelis"]).map(n=>link(n,true))}</div>}</div>:link(n))}</section>}
    {(entries(NAV_GROUPS.inventory).length>0||entries(NAV_GROUPS.management).length>0)&&<section className="space-y-0.5 border-b border-sidebar-border pb-2"><h2 className="px-3 pt-1 text-[10px] font-semibold tracking-widest text-sidebar-foreground/65">VALDYMAS</h2>
    {entries(NAV_GROUPS.inventory).length>0&&<><button type="button" aria-expanded={inventoryOpen} onClick={()=>setInventoryOpen(v=>!v)} className={cn("flex min-h-10 w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-sidebar-foreground hover:bg-sidebar-accent/60",inventoryActive&&"bg-sidebar-accent text-sidebar-accent-foreground")}><Package className="size-[18px]"/><span className="flex-1 text-left">Inventorius</span><ChevronDown className={cn("size-4 transition-transform",inventoryOpen&&"rotate-180")}/></button>{inventoryOpen&&<div className="ml-5 space-y-0.5 border-l border-sidebar-border pl-2">{entries(NAV_GROUPS.inventory).map(n=>link(n,true))}</div>}</>}
    {entries(NAV_GROUPS.management).map(n=>link(n))}
    </section>}
    {(admin.length>0||settings.length>0||archive.length>0)&&<section className="space-y-1"><h2 className="px-3 text-[10px] font-semibold tracking-widest text-sidebar-foreground/65">ADMINISTRAVIMAS</h2>
      {admin.map(n=>link(n))}
      {settings.length>0&&<><button type="button" aria-expanded={settingsOpen} onClick={()=>setSettingsOpen(v=>!v)} className={cn("flex min-h-10 w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-sidebar-foreground hover:bg-sidebar-accent/60",settingsActive&&"bg-sidebar-accent text-sidebar-accent-foreground")}><Settings className="size-[18px]"/><span className="flex-1 text-left">Nustatymai</span><ChevronDown className={cn("size-4 transition-transform",settingsOpen&&"rotate-180")}/></button>
      {settingsOpen&&<div className="ml-5 space-y-0.5 border-l border-sidebar-border pl-2">{settings.map(n=>link(n,true))}</div>}
      </>}
      {archive.length>0&&<><button type="button" aria-expanded={archiveOpen} onClick={()=>setArchiveOpen(v=>!v)} className={cn("flex min-h-10 w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-sidebar-foreground hover:bg-sidebar-accent/60",archiveActive&&"bg-sidebar-accent text-sidebar-accent-foreground")}><Archive className="size-[18px]"/><span className="flex-1 text-left">Archyvas</span><ChevronDown className={cn("size-4 transition-transform",archiveOpen&&"rotate-180")}/></button>{archiveOpen&&<div className="ml-5 space-y-0.5 border-l border-sidebar-border pl-2">{archive.map(n=>link(n,true))}</div>}
    </>}
    </section>}
    <div className="border-t border-sidebar-border pt-2">{entries(NAV_GROUPS.personal).map(n=>link(n))}</div>
  </nav>;
}

export function AppShell({children}:{children:ReactNode}){
 const {session}=useWorkspace();
 return <AccountShell key={session.organization.id+":"+session.user.id}>{children}</AccountShell>;
}
function AccountShell({ children }: { children: ReactNode }) {
  const {logout,session}=useWorkspace();
  const releaseNotice=useReleaseNotice();
  const unreadCounts=useUnreadMessages(session.organization.id,canView("messages"));const unread=unreadCounts?.total??null;
  useEffect(()=>{document.documentElement.dataset.saTextSize=String(readTextSize(session.user.id,window.localStorage));return()=>{delete document.documentElement.dataset.saTextSize;};},[session.user.id]);
  const [collapsed, setCollapsed] = useState(false);
  const [drawer, setDrawer] = useState(false),[logoutOpen,setLogoutOpen]=useState(false);
  const askLogout=()=>{if(pendingPhotos()||updateHeld())return;setDrawer(false);setLogoutOpen(true);};
  const isActive = useActive();
  const path = useRouterState({ select: (r) => r.location.pathname });
  useSAAccess();
  const module=moduleForPath(path);
  const blocked=routeAudience(session,path)==="denied"||Boolean(module && !canView(module));
  const bottomItems=visibleNavForSession(session).filter(n=>["/","/kalendorius","/darbai","/adresai","/nuotraukos"].includes(n.to));
  const mobileItems=bottomItems.length?bottomItems:NAV.filter(n=>n.to==="/paskyra");
  const firstAllowed=SA_MODULES.find(m=>routeAudience(session,m.path)!=="denied");
  useEffect(() => setDrawer(false), [path]);
  useEffect(()=>{
    try{
      const routed=window.location.hash.startsWith("#/")?window.location.hash.slice(1):path;
      sessionStorage.setItem(SA_LAST_ROUTE_KEY,routed);
    }catch{/* Non-essential navigation memory */}
  },[path]);

  return (
    <div className="flex min-h-screen w-full min-w-0 max-w-full">
      <Confirm open={logoutOpen} onOpenChange={setLogoutOpen} title="Atsijungti nuo paskyros?" text="Norėdami vėl naudotis programėle, turėsite prisijungti. Išsaugoti darbai nebus pakeisti." confirmLabel="Atsijungti" confirmVariant="default" onConfirm={()=>{if(pendingPhotos()||updateHeld())return;setLogoutOpen(false);void logout();}}/>
      {/* Reserve the desktop sidebar width independently of modal/body scroll locks. */}
      <div className={cn("hidden shrink-0 lg:block",collapsed?"w-[72px]":"w-64")} aria-hidden="true"/>
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-30 hidden h-dvh shrink-0 flex-col overflow-hidden border-r border-sidebar-border bg-sidebar p-3 lg:flex",
          collapsed ? "w-[72px]" : "w-64",
        )}
      >
        <div className={cn("mb-3 shrink-0 flex items-center px-1 pt-1", collapsed ? "justify-center" : "justify-between")}>
          <Brand compact={collapsed} />
        </div>
        <div className="mb-2 flex shrink-0 items-center justify-start"><ReleaseBell state={releaseNotice} unreadMessages={unread} unreadCounts={unreadCounts}/></div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-3">
          <NavList collapsed={collapsed} unread={unread} />
        </div>
        <button
          onClick={() => setCollapsed((c) => !c)}
          className="mt-2 shrink-0 flex items-center justify-center gap-2 rounded-lg border-t border-sidebar-border px-3 py-3 text-xs text-sidebar-foreground/80 hover:bg-sidebar-accent/60"
          aria-label={collapsed ? "Išskleisti meniu" : "Suskleisti meniu"}
        >
          {collapsed ? <PanelLeftOpen className="size-4" /> : <><PanelLeftClose className="size-4" /> Suskleisti</>}
        </button>
        <button type="button" onClick={askLogout} className="mt-1 flex shrink-0 items-center justify-center gap-2 rounded-lg px-3 py-3 text-sm text-sidebar-foreground hover:bg-sidebar-accent/60" aria-label={"Atsijungti · "+SA_RELEASE_VERSION}><LogOut className="size-4"/>{!collapsed&&"Atsijungti"}</button>
        {<p className="mt-1 shrink-0 text-center text-[10px] text-sidebar-foreground/50" title="Publikuotos PWA versijos identifikatorius">
          {!collapsed?"Versija ":""}{SA_RELEASE_VERSION}{previewIndicator(location.hostname)?" · TEST":""}
        </p>}
      </aside>

      {/* Mobile drawer */}
      {drawer && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Meniu" data-sa-custom-modal="true">
          <div className="absolute inset-0 bg-foreground/40" onClick={() => setDrawer(false)} />
          <div data-sa-modal-panel="true" className="absolute inset-y-0 left-0 flex h-dvh w-72 max-w-full flex-col overflow-hidden bg-sidebar p-4 shadow-xl">
            <div className="mb-6 flex items-center justify-between">
              <Brand />
              <button onClick={() => setDrawer(false)} className="rounded-md p-2 text-sidebar-foreground" aria-label="Uždaryti meniu">
                <X className="size-5" />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-6"><NavList unread={unread} onNavigate={() => setDrawer(false)} /></div>
            <button type="button" onClick={askLogout} className="mb-[env(safe-area-inset-bottom)] flex shrink-0 items-center gap-3 border-t border-sidebar-border px-3 py-4 text-sm font-medium text-sidebar-foreground"><LogOut className="size-5"/> Atsijungti</button>
            <p className="shrink-0 pb-[max(.5rem,env(safe-area-inset-bottom))] text-center text-xs text-sidebar-foreground/60">Švari Aplinka · {SA_RELEASE_VERSION}{previewIndicator(location.hostname)?" · TEST":""}</p>
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col max-w-full">

        <header className="sticky top-0 z-30 flex w-full min-w-0 h-14 items-center gap-3 border-b bg-card/90 px-4 backdrop-blur lg:hidden">
          <button onClick={() => setDrawer(true)} className="relative -ml-2 rounded-md p-2" aria-label={unread?"Atidaryti meniu · "+unread+" neperskaitytų pranešimų":"Atidaryti meniu"}>
            <Menu className="size-5" /><UnreadBadge count={unread} overlay/>
          </button>
          <span className="text-sm font-bold">Švari Aplinka</span>
          <span className="hidden text-sm text-muted-foreground sm:inline">· Darbų valdymas</span>{previewIndicator(location.hostname)&&<span className="text-xs font-bold text-primary">TEST</span>}<div className="ml-auto"><ReleaseBell state={releaseNotice} unreadMessages={unread} unreadCounts={unreadCounts}/></div>
        </header>
        <SessionNavigationProvider key={session.organization.id+":"+session.user.id}><main className={cn("relative mx-auto w-full min-w-0 flex-1 px-4 pb-28 pt-5 sm:px-6 lg:pb-10 lg:pt-8",["/tabelis","/darbuotoju-tabelis"].includes(path)?"max-w-none lg:px-4 lg:pt-4":"max-w-6xl")}>
          {blocked ? <section className="card-surface mx-auto max-w-xl space-y-3 p-6" role="alert">
            <div className="flex items-start justify-between gap-2"><h1 className="text-xl font-semibold">Šiai funkcijai prieiga nesuteikta</h1><SessionHistoryButtons/></div>
            <p className="text-sm text-muted-foreground">Administratorius gali pakeisti tavo paskyros leidimus. Šis puslapis ir jo duomenys nepasiekiami.</p>
            {firstAllowed&&<Link className="text-primary underline" to={firstAllowed.path}>Atidaryti leidžiamą skiltį</Link>}
          </section> : (
            children
          )}
        </main></SessionNavigationProvider>
        {/* Mobile bottom nav */}
        <nav className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t bg-card/95 backdrop-blur lg:hidden" aria-label="Apatinė navigacija">
          <div className="grid" style={{gridTemplateColumns:`repeat(${mobileItems.length}, minmax(0, 1fr))`}}>
            {mobileItems.map((n) => (
              <Link
                key={n.to}
                to={n.to}
                onClick={e=>{if(pendingPhotos())e.preventDefault();}}
                className={cn(
                  "flex flex-col items-center gap-1 py-2 text-[11px] font-medium",
                  isActive(n.to) ? "text-primary" : "text-muted-foreground",
                )}
              >
                <n.icon className="size-5" />
                {n.label}
              </Link>
            ))}
          </div>
        </nav>
      </div>
    </div>
  );
}