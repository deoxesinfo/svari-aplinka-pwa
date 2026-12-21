// One application: presentation is chosen by route, not by account role.
export const SHARED_CORE_ROUTES=Object.freeze(["/","/kalendorius","/darbai","/adresai","/darbuotojai","/nuotraukos","/patikrinimai"]);
export function applicationPermission(session,module){if(!session||!["admin","worker","manager"].includes(session.role))return "none";if(session.role==="admin")return "edit";return ["view","edit"].includes(session.permissions?.[module])?session.permissions[module]:"none";}
export const applicationView=(s,m)=>applicationPermission(s,m)!=="none";
export const applicationEdit=(s,m)=>applicationPermission(s,m)==="edit";
// Overview may display jobs the manager already has permission to see in the calendar.
// This grants neither the Jobs route nor job-edit permissions.
export const overviewJobListView=s=>applicationView(s,"overview")&&(applicationView(s,"jobs")||s?.role==="manager"&&applicationView(s,"calendar"));
export function useCanonicalRoute(path,audience){return audience!=="denied"&&SHARED_CORE_ROUTES.includes(path);}
export function applicationSessionKey(s){return JSON.stringify([s.organization.id,s.user.id,s.role,s.permissions,s.routePermissions??{},s.privateVehicles===true,s.director===true]);}
export function applicationReadPlan(s){
 if(s.role==="admin")return ["people","addresses","jobs","recruitmentLinks","schedules"].map(kind=>({kind,module:null}));
 const first=(...keys)=>keys.find(k=>applicationView(s,k));
 return [{kind:"people",module:first("people")},{kind:"addresses",module:first("addresses")},{kind:"jobs",module:first("jobs","calendar","photos")},{kind:"schedules",module:first("calendar")}].filter(p=>p.module);
}
// A worker's existing assigned completion proof is distinct from company-wide management.
// The explicit combination of job and calendar edit grants is the management capability,
// not the technical role label. Existing admin-only irreversible actions remain protected.
export const companyWorkEdit=s=>applicationEdit(s,"jobs")&&applicationEdit(s,"calendar");
// A manager explicitly granted calendar edit may manage its jobs without the Jobs route grant.
// Ordinary worker completion and address archive retain their original independent gates.
export const calendarWorkEdit=s=>companyWorkEdit(s)||s?.role==="manager"&&applicationEdit(s,"calendar");
export const fullAddressEdit=s=>applicationEdit(s,"addresses");
export function applicationJobAction(s,action){
 if(s?.role==="admin")return true;
 const manage=calendarWorkEdit(s);
 if(!applicationEdit(s,"jobs")&&!manage)return false;
 if(action==="comment")return manage||s.role==="manager";
 if(action==="inspection")return applicationEdit(s,"inspections")&&(manage||s.role==="manager");
 if(!manage)return false;
 if(["status","missed","undoOutcome","cancelOverdue","archive","restore"].includes(action))return true;
 if(action==="transfer")return applicationView(s,"people");
 if(action==="temporaryTransfer")return applicationEdit(s,"people");
 if(["create","update"].includes(action))return applicationView(s,"people")&&applicationView(s,"addresses");
 return false;
}
export const applicationScheduleEdit=s=>applicationEdit(s,"addresses")&&applicationView(s,"people")&&calendarWorkEdit(s);
export function applicationPersonnelAction(s,action){return s?.role==="admin"||applicationEdit(s,"people")&&["create","createBatch","update"].includes(action);}
export function applicationAddressAction(s,action){return s?.role==="admin"||fullAddressEdit(s)&&(["create","update"].includes(action)||calendarWorkEdit(s)&&["archive","restore"].includes(action));}
export function applicationCanPrint(s){return applicationView(s,"calendar")&&applicationView(s,"people")&&applicationView(s,"addresses");}
export function applicationBackgroundReadAllowed({hasSnapshot,writeBusy,readBusy,held,editing,pending}){return !writeBusy&&!readBusy&&!held&&!editing&&!pending;}

// Background reads and generation are not user-facing busy states. An actual write, pending proof or row mutation is.
export function applicationActionBusy({foregroundBusy,fastBusy,rowPending}){return rowPending===true||foregroundBusy===true&&fastBusy!==true;}

// Navigation-only decision; never grants an additional module or server action.
export function canonicalWorkSurface(session,surface){return {planningOnly:surface==="planning"&&applicationView(session,"jobs"),editInCalendar:surface==="execution"&&applicationView(session,"calendar")};}
