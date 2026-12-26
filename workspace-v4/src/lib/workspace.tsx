import {companyInventoryCanNotify} from "./inventory-permissions.mjs";
import {createContext,useContext,useEffect,useState,useRef,type ReactNode} from "react";
import {clearSAAccess,setSAAccess,type SAPermissionMap} from "@/lib/sa-access";
import {parseSession,workspaceAllowed} from "./session-contract.mjs";
import {createReadCadence,ACCESS_POLL_MS,READ_TRIGGER_DEDUP_MS} from "./d1-read-budget.mjs";
import {rebindExistingPush,disconnectLocalPush} from "./push-session";
import {LoadingIndicator} from "@/components/app/LoadingIndicator";
import {Button} from "@/components/ui/button";
import {ShieldAlert,LogOut} from "lucide-react";
import {confirmedLogout} from "./logout-recovery.mjs";
import {loginRedirectForNotification} from "./notification-navigation.mjs";
type Session=NonNullable<ReturnType<typeof parseSession>>&{director?:boolean;personId?:string};
const Ctx=createContext<{session:Session;logout:()=>Promise<void>}|null>(null);
export function useWorkspace(){const value=useContext(Ctx);if(!value)throw Error("WORKSPACE_SESSION_REQUIRED");return value;}
async function request(path:string,method="GET"){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),10000);
 try{return await fetch(path,{method,signal:controller.signal,cache:"no-store",credentials:"same-origin",redirect:"error",referrerPolicy:method==="POST"?"strict-origin":"no-referrer"});}finally{clearTimeout(timer);}
}
export async function getOverview(){const r=await request("/api/workspace/overview");if(!r.ok)throw Error("WORKSPACE_DATA_UNAVAILABLE");return r.json();}
export function WorkspaceGate({children}:{children:ReactNode}){
 const [session,setSession]=useState<Session|null>(null),[status,setStatus]=useState("loading"),[retry,setRetry]=useState(0);
 const [logoutDiagnostic,setLogoutDiagnostic]=useState("");
 const epoch=useRef(0);
 useEffect(()=>{
  let alive=true;const current=++epoch.current;clearSAAccess();setSession(null);setStatus("loading");
  void(async()=>{try{
   const r=await request("/api/auth/access");
   if(!alive||current!==epoch.current)return;
   if(r.status===401){location.replace(loginRedirectForNotification(location.hash));return;}
   if(!r.ok)throw Error("ACCESS_UNAVAILABLE");
   const value:Session|null=parseSession(await r.json());
   if(!alive||current!==epoch.current)return;
   if(!value)throw Error("ACCESS_INVALID");
   if(!workspaceAllowed(value)){
    if(!["worker","manager"].includes(value.role)){setStatus("Prieiga nesuteikta.");return;}
    const staff=await request("/api/workspace/staff-access");
    if(!alive||current!==epoch.current)return;
    if(staff.status===401){location.replace(loginRedirectForNotification(location.hash));return;}
    if(!staff.ok){setStatus("Darbuotojų panelė dar neaktyvuota arba prieiga nesuteikta.");return;}
    const eligibility=await staff.json();
    if(!alive||current!==epoch.current)return;
    if(eligibility?.ok!==true||eligibility.readOnly!==true||eligibility.role!==value.role)throw Error("STAFF_ACCESS_INVALID");
    value.director=value.role==="manager"&&eligibility.director===true;
     if(typeof eligibility.personId==="string"&&/^[A-Za-z0-9_-]{1,128}$/.test(eligibility.personId))value.personId=eligibility.personId;
   }
   setSAAccess(value.role,value.permissions as SAPermissionMap);setSession(value);
   void rebindExistingPush(value.role==="admin"||value.privateVehicles===true||companyInventoryCanNotify(value)||["view","edit"].includes(value.permissions.messages));
  }catch{if(alive&&current===epoch.current)setStatus("Sesijos patvirtinti nepavyko.");}})();
  return()=>{alive=false;clearSAAccess();};
 },[retry]);
 // Recheck the same signed-in staff identity and current server permissions on wake and while visible.
 // Backend guards remain authoritative on every read/write. Changes remount the protected workspace.
 useEffect(()=>{
  if(!session||session.role==="admin")return;
  let alive=true,busy=false;const current=epoch.current,cadence=createReadCadence(READ_TRIGGER_DEDUP_MS);cadence.start(Date.now());
  const check=async()=>{
   if(!alive||busy||document.visibilityState!=="visible"||!cadence.start(Date.now()))return;busy=true;
   try{
    // A single authenticated staff read returns the same live access snapshot only
    // after the existing independent session/person/role eligibility SQL succeeds.
    const staff=await request("/api/workspace/staff-access?session=1");
    if(!alive||current!==epoch.current)return;
    if(staff.status===401){clearSAAccess();setSession(null);location.replace(loginRedirectForNotification(location.hash));return;}
    if(!staff.ok)throw Error("STAFF_ACCESS_DENIED");
    const eligible=await staff.json(),value:Session|null=parseSession(eligible?.session);
    if(!alive||current!==epoch.current)return;
    if(!value||value.user.id!==session.user.id||value.organization.id!==session.organization.id||value.role!==session.role)throw Error("ACCESS_CHANGED");
    if(eligible?.ok!==true||eligible.role!==value.role||eligible.readOnly!==true)throw Error("STAFF_ACCESS_DENIED");
    value.director=value.role==="manager"&&eligible.director===true;
    if(typeof eligible.personId==="string"&&/^[A-Za-z0-9_-]{1,128}$/.test(eligible.personId))value.personId=eligible.personId;
    if(JSON.stringify(value.permissions)!==JSON.stringify(session.permissions)||JSON.stringify(value.routePermissions)!==JSON.stringify(session.routePermissions)||Boolean(value.privateVehicles)!==Boolean(session.privateVehicles)||Boolean(value.director)!==Boolean(session.director)||value.personId!==session.personId){setSAAccess(value.role,value.permissions as SAPermissionMap);setSession(value);}
   }catch{if(alive&&current===epoch.current){clearSAAccess();setSession(null);setStatus("Sesijos arba teisių patikra nepatvirtinta. Patikrinkite ryšį ir sesiją.");}}
   finally{busy=false;}
  };
  const timer=setInterval(()=>void check(),ACCESS_POLL_MS),wake=()=>void check();
  window.addEventListener("focus",wake);document.addEventListener("visibilitychange",wake);
  return()=>{alive=false;clearInterval(timer);window.removeEventListener("focus",wake);document.removeEventListener("visibilitychange",wake);};
 },[session]);
 async function logout(){
  ++epoch.current;clearSAAccess();setSession(null);setStatus("loading");setLogoutDiagnostic("");
  try{const result=await confirmedLogout(()=>request("/api/auth/logout","POST"),()=>request("/api/auth/access"));
   if(!result.ok)setLogoutDiagnostic(`POST HTTP ${result.postStatus??"—"} (${result.postCode}) · Sesija HTTP ${result.status??"—"} (${result.accessCode})`);
   if(!result.ok)throw Error("LOGOUT_UNCONFIRMED");
   try{await disconnectLocalPush();}catch{/* Session already confirmed inaccessible. */}
   location.replace("/");
  }catch{setStatus("logout-unconfirmed");}
 }
 if(!session&&status==="loading")return <main className="grid min-h-dvh place-items-center"><LoadingIndicator compact/></main>;
 if(!session&&status==="logout-unconfirmed")return <main className="grid min-h-dvh place-items-center bg-background p-5"><section className="card-surface w-full max-w-sm space-y-4 p-6 text-center"><div className="mx-auto grid size-14 place-items-center rounded-2xl bg-amber-100 text-amber-800"><ShieldAlert className="size-7"/></div><h1 className="text-xl font-semibold">Patikrinkite atsijungimą</h1><p role="status" className="text-sm text-muted-foreground">Serveris nepatvirtino sesijos užbaigimo. Programėlės duomenys paslėpti. Atsijungimas automatiškai nekartojamas.</p>{logoutDiagnostic&&<p className="text-xs text-muted-foreground break-words" role="status">{logoutDiagnostic}</p>}<Button className="w-full" onClick={()=>setRetry(n=>n+1)}>Patikrinti sesiją</Button><a className="inline-flex items-center gap-2 text-sm text-primary underline" href="/"><LogOut className="size-4"/>Grįžti į prisijungimą</a></section></main>;
 if(!session)return <main className="mx-auto max-w-xl p-6"><section className="card-surface space-y-4 p-6"><h1 className="text-xl font-semibold">Švari Aplinka</h1><p role="status">{status}</p><button className="text-primary underline" onClick={()=>setRetry(n=>n+1)}>Patikrinti sesiją</button><a className="ml-4 text-primary underline" href="/">Grįžti į prisijungimą</a></section></main>;
 return <Ctx.Provider key={session.user.id+":"+(session.personId??"")+":"+JSON.stringify(session.permissions)+":"+JSON.stringify(session.routePermissions??{})+":"+Boolean(session.privateVehicles)} value={{session,logout}}>{children}</Ctx.Provider>;
}
