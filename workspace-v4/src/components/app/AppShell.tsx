import { Link, useRouterState } from "@tanstack/react-router";
import { SA_LAST_ROUTE_KEY } from "@/lib/navigation-persistence";
import { useEffect, useState, type ReactNode } from "react";
import {
  LayoutDashboard, CalendarDays, ClipboardList, Building2, Images, ShieldCheck, Settings, Users, ChartNoAxesCombined,
  PanelLeftClose, PanelLeftOpen, Menu, Sparkles, X, History, UserCircle, ScrollText, HardDrive, MessageSquare, LogOut, Trash2,
} from "lucide-react";
import { useWorkspace } from "@/lib/workspace";
import {staffReadPlan} from "@/lib/staff-scope.mjs";
import { canView,moduleForPath,useSAAccess,SA_MODULES } from "@/lib/sa-access";
import { cn } from "@/lib/utils";
import {previewIndicator} from "@/lib/ux-contract.mjs";
import {SA_RELEASE_VERSION} from "@/lib/release-version";
import {readTextSize} from "@/lib/display-size.mjs";
import {pendingPhotos} from "@/lib/pwa-update-contract.mjs";
import {ReleaseBell,useReleaseNotice} from "@/components/app/ReleaseBell";

export const NAV = [
  { to: "/", label: "Apžvalga", icon: LayoutDashboard },
  { to: "/kalendorius", label: "Kalendorius", icon: CalendarDays },
  { to: "/darbai", label: "Darbai", icon: ClipboardList },
  { to: "/adresai", label: "Adresai", icon: Building2 },
  { to: "/darbuotojai", label: "Darbuotojai", icon: Users },
  { to: "/pranesimai", label: "Pranešimai", icon: MessageSquare },
  { to: "/analitika", label: "Analitika", icon: ChartNoAxesCombined },
  { to: "/nuotraukos", label: "Nuotraukos", icon: Images },
  { to: "/saugykla", label: "Saugykla", icon: HardDrive },
  { to: "/patikrinimai", label: "Patikrinimai", icon: ShieldCheck },
  { to: "/pakeitimai", label: "Pakeitimai", icon: History },
  { to: "/istorija", label: "Istorija", icon: ScrollText },
  { to: "/paskyra", label: "Paskyra", icon: UserCircle },
  { to: "/siuksliadeze", label: "Šiukšliadėžė", icon: Trash2 },
  { to: "/nustatymai", label: "Nustatymai", icon: Settings },
] as const;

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

function NavList({ collapsed, onNavigate }: { collapsed?: boolean; onNavigate?: () => void }) {
  const isActive = useActive();
  useSAAccess();
  const {session}=useWorkspace();
  const allowed=new Set(SA_MODULES.filter(m=>canView(m.key)&&(session.role==="admin"||m.key==="account"||m.key==="messages"||staffReadPlan(session,m.path))).map(m=>m.path));
  return (
    <nav className="flex flex-col gap-1" aria-label="Pagrindinė navigacija">
      {NAV.filter(n=>n.to!=="/istorija"&&(allowed.has(n.to)||n.to==="/siuksliadeze"&&session.role==="admin"&&canView("storage"))).map((n) => (
        <Link
          key={n.to}
          to={n.to}
          onClick={e=>{if(pendingPhotos()){e.preventDefault();return;}onNavigate?.();}}
          title={collapsed ? n.label : undefined}
          className={cn(
            "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring",
            isActive(n.to)
              ? "bg-sidebar-accent text-sidebar-accent-foreground"
              : "text-sidebar-foreground hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground",
            collapsed && "justify-center px-0",
          )}
        >
          <n.icon className={cn("size-[18px] shrink-0", isActive(n.to) && "text-sidebar-primary")} />
          {!collapsed && n.label}
        </Link>
      ))}
    </nav>
  );
}

export function AppShell({children}:{children:ReactNode}){
 const {session}=useWorkspace();
 return <AccountShell key={session.organization.id+":"+session.user.id}>{children}</AccountShell>;
}
function AccountShell({ children }: { children: ReactNode }) {
  const {logout,session}=useWorkspace();
  const releaseNotice=useReleaseNotice();
  useEffect(()=>{document.documentElement.dataset.saTextSize=String(readTextSize(session.user.id,window.localStorage));return()=>{delete document.documentElement.dataset.saTextSize;};},[session.user.id]);
  const [collapsed, setCollapsed] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const isActive = useActive();
  const path = useRouterState({ select: (r) => r.location.pathname });
  useSAAccess();
  const module=moduleForPath(path);
  const blocked=Boolean(module && !canView(module));
  const firstAllowed=SA_MODULES.find(m=>canView(m.key)&&(session.role==="admin"||m.key==="account"||m.key==="messages"||staffReadPlan(session,m.path)));
  useEffect(() => setDrawer(false), [path]);
  useEffect(()=>{
    try{
      const routed=window.location.hash.startsWith("#/")?window.location.hash.slice(1):path;
      sessionStorage.setItem(SA_LAST_ROUTE_KEY,routed);
    }catch{/* Non-essential navigation memory */}
  },[path]);

  return (
    <div className="flex min-h-screen w-full">
      {/* Desktop sidebar */}
      <aside
        className={cn(
          "sticky top-0 hidden h-dvh shrink-0 flex-col overflow-hidden border-r border-sidebar-border bg-sidebar p-3 transition-[width] lg:flex",
          collapsed ? "w-[72px]" : "w-64",
        )}
      >
        <div className={cn("mb-3 shrink-0 flex items-center px-1 pt-1", collapsed ? "justify-center" : "justify-between")}>
          <Brand compact={collapsed} />
        </div>
        <div className="mb-2 flex shrink-0 items-center justify-start"><ReleaseBell state={releaseNotice}/></div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-3">
          <NavList collapsed={collapsed} />
        </div>
        <button
          onClick={() => setCollapsed((c) => !c)}
          className="mt-2 shrink-0 flex items-center justify-center gap-2 rounded-lg border-t border-sidebar-border px-3 py-3 text-xs text-sidebar-foreground/80 hover:bg-sidebar-accent/60"
          aria-label={collapsed ? "Išskleisti meniu" : "Suskleisti meniu"}
        >
          {collapsed ? <PanelLeftOpen className="size-4" /> : <><PanelLeftClose className="size-4" /> Suskleisti</>}
        </button>
        <button type="button" onClick={()=>{if(!pendingPhotos())void logout();}} className="mt-1 flex shrink-0 items-center justify-center gap-2 rounded-lg px-3 py-3 text-sm text-sidebar-foreground hover:bg-sidebar-accent/60" aria-label={"Atsijungti · "+SA_RELEASE_VERSION}><LogOut className="size-4"/>{!collapsed&&"Atsijungti"}</button>
        {<p className="mt-1 shrink-0 text-center text-[10px] text-sidebar-foreground/50" title="Publikuotos PWA versijos identifikatorius">
          {!collapsed?"Versija ":""}{SA_RELEASE_VERSION}{previewIndicator(location.hostname)?" · TEST":""}
        </p>}
      </aside>

      {/* Mobile drawer */}
      {drawer && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Meniu">
          <div className="absolute inset-0 bg-foreground/40" onClick={() => setDrawer(false)} />
          <div className="absolute inset-y-0 left-0 flex h-dvh w-72 flex-col overflow-hidden bg-sidebar p-4 shadow-xl">
            <div className="mb-6 flex items-center justify-between">
              <Brand />
              <button onClick={() => setDrawer(false)} className="rounded-md p-2 text-sidebar-foreground" aria-label="Uždaryti meniu">
                <X className="size-5" />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-6"><NavList onNavigate={() => setDrawer(false)} /></div>
            <button type="button" onClick={()=>{if(!pendingPhotos())void logout();}} className="mb-[env(safe-area-inset-bottom)] flex shrink-0 items-center gap-3 border-t border-sidebar-border px-3 py-4 text-sm font-medium text-sidebar-foreground"><LogOut className="size-5"/> Atsijungti</button>
            <p className="shrink-0 pb-[max(.5rem,env(safe-area-inset-bottom))] text-center text-xs text-sidebar-foreground/60">Švari Aplinka · {SA_RELEASE_VERSION}{previewIndicator(location.hostname)?" · TEST":""}</p>
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">

        <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b bg-card/90 px-4 backdrop-blur lg:hidden">
          <button onClick={() => setDrawer(true)} className="-ml-2 rounded-md p-2" aria-label="Atidaryti meniu">
            <Menu className="size-5" />
          </button>
          <span className="text-sm font-bold">Švari Aplinka</span>
          <span className="hidden text-sm text-muted-foreground sm:inline">· Darbų valdymas</span>{previewIndicator(location.hostname)&&<span className="text-xs font-bold text-primary">TEST</span>}<div className="ml-auto"><ReleaseBell state={releaseNotice}/></div>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-28 pt-5 sm:px-6 lg:pb-10 lg:pt-8">
          {blocked ? <section className="card-surface mx-auto max-w-xl space-y-3 p-6" role="alert">
            <h1 className="text-xl font-semibold">Šiai funkcijai prieiga nesuteikta</h1>
            <p className="text-sm text-muted-foreground">Administratorius gali pakeisti tavo paskyros leidimus. Šis puslapis ir jo duomenys nepasiekiami.</p>
            {firstAllowed&&<Link className="text-primary underline" to={firstAllowed.path}>Atidaryti leidžiamą skiltį</Link>}
          </section> : (
            children
          )}
        </main>
        {/* Mobile bottom nav */}
        <nav className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t bg-card/95 backdrop-blur lg:hidden" aria-label="Apatinė navigacija">
          <div className="grid grid-cols-5">
            {NAV.filter(n => ["/","/kalendorius","/darbai","/adresai","/nuotraukos"].includes(n.to) && canView(moduleForPath(n.to) || "overview") && (session.role==="admin"||staffReadPlan(session,n.to))).map((n) => (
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