import {createContext,useContext,useEffect,useState,useRef,type ReactNode} from "react";
import {clearSAAccess,setSAAccess,type SAPermissionMap} from "@/lib/sa-access";
import {parseSession,workspaceAllowed} from "./session-contract.mjs";
import {LoadingIndicator} from "@/components/app/LoadingIndicator";
type Session=NonNullable<ReturnType<typeof parseSession>>;
const Ctx=createContext<{session:Session;logout:()=>Promise<void>}|null>(null);
export function useWorkspace(){const value=useContext(Ctx);if(!value)throw Error("WORKSPACE_SESSION_REQUIRED");return value;}
async function request(path:string,method="GET"){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),10000);
 try{return await fetch(path,{method,signal:controller.signal,cache:"no-store",credentials:"same-origin",redirect:"error",referrerPolicy:"no-referrer"});}finally{clearTimeout(timer);}
}
export async function getOverview(){const r=await request("/api/workspace/overview");if(!r.ok)throw Error("WORKSPACE_DATA_UNAVAILABLE");return r.json();}
export function WorkspaceGate({children}:{children:ReactNode}){
 const [session,setSession]=useState<Session|null>(null),[status,setStatus]=useState("loading"),[retry,setRetry]=useState(0);
 const epoch=useRef(0);
 useEffect(()=>{
  let alive=true;const current=++epoch.current;clearSAAccess();setSession(null);setStatus("loading");
  void(async()=>{try{
   const r=await request("/api/auth/access");
   if(!alive||current!==epoch.current)return;
   if(r.status===401){location.replace("/");return;}
   if(!r.ok)throw Error("ACCESS_UNAVAILABLE");
   const value=parseSession(await r.json());
   if(!alive||current!==epoch.current)return;
   if(!value)throw Error("ACCESS_INVALID");
   if(!workspaceAllowed(value)){
    if(!["worker","manager"].includes(value.role)){setStatus("Prieiga nesuteikta.");return;}
    const staff=await request("/api/workspace/staff-access");
    if(!alive||current!==epoch.current)return;
    if(staff.status===401){location.replace("/");return;}
    if(!staff.ok){setStatus("Darbuotojų panelė dar neaktyvuota arba prieiga nesuteikta.");return;}
    const eligibility=await staff.json();
    if(!alive||current!==epoch.current)return;
    if(eligibility?.ok!==true||eligibility.readOnly!==true||eligibility.role!==value.role)throw Error("STAFF_ACCESS_INVALID");
   }
   setSAAccess(value.role,value.permissions as SAPermissionMap);setSession(value);
  }catch{if(alive&&current===epoch.current)setStatus("Sesijos patvirtinti nepavyko.");}})();
  return()=>{alive=false;clearSAAccess();};
 },[retry]);
 async function logout(){
  ++epoch.current;clearSAAccess();setSession(null);setStatus("loading");
  try{const r=await request("/api/auth/logout","POST");
   if(!r.ok||(await r.json()).ok!==true)throw Error("LOGOUT_UNCONFIRMED");
   const check=await request("/api/auth/access");if(check.status!==401)throw Error("LOGOUT_UNCONFIRMED");
   location.replace("/");
  }catch{setStatus("Atsijungimas nepatvirtintas. Patikrinkite sesiją dar kartą.");}
 }
 if(!session&&status==="loading")return <main className="grid min-h-dvh place-items-center"><LoadingIndicator compact/></main>;
 if(!session)return <main className="mx-auto max-w-xl p-6"><section className="card-surface space-y-4 p-6"><h1 className="text-xl font-semibold">Švari Aplinka</h1><p role="status">{status}</p><button className="text-primary underline" onClick={()=>setRetry(n=>n+1)}>Patikrinti sesiją</button><a className="ml-4 text-primary underline" href="/">Grįžti į prisijungimą</a></section></main>;
 return <Ctx.Provider value={{session,logout}}>{children}</Ctx.Provider>;
}
