import {applicationJobAction} from "./application-access.mjs";
import {effectiveRouteAccess} from "./route-permissions.mjs";
// Only reorder an existing permission-scoped plan. Never add, duplicate or broaden reads.
const PRIORITY=Object.freeze({
 "/":["overview"],"/kalendorius":["jobs","addresses","people"],"/darbai":["jobs","addresses","people","schedules"],"/adresai":["addresses","people","schedules","jobs"],"/darbuotojai":["people","addresses","jobs","schedules"],"/tabelis":["jobs","people","addresses","schedules"],"/skelbimai":["recruitmentLinks","people"],"/archyvas":["people","jobs"],"/paskyru-valdymas":["people"],"/nuotraukos":["jobs","addresses"],"/saugykla":["jobs","addresses"],"/patikrinimai":["jobs","addresses","people"],"/analitika":["addresses","jobs","people"],"/istorija":["jobs","addresses"],"/siuksliadeze":["jobs","addresses","people"],"/nustatymai":["people","addresses","jobs"]
});
export function prioritizeCoreReads(plan,path){
 const key=path==="/archyvas/adresai"?"/adresai":path==="/"?"/":"/"+String(path).split("/").filter(Boolean)[0];
 const preferred=PRIORITY[key]??[];
 const rank=kind=>{const i=preferred.indexOf(kind);return i<0?preferred.length:i;};
 return [...plan].sort((a,b)=>rank(a.kind)-rank(b.kind));
}
export function hasVerifiedParts(source,required){return !!source&&required.every(k=>Object.hasOwn(source,k)&&source[k]!==undefined&&source[k]!==null);}

 // Admin's existing foreground schedule maintenance needs the verified full snapshot.
 // Non-admin independent routes have their own permission-scoped endpoints.
const INDEPENDENT_STAFF_ROUTES=new Set(["/paskyra","/pranesimai","/pakeitimai","/tabelis","/darbuotoju-tabelis","/analitika","/saugykla","/inventorius/automobiliai","/inventorius/irankiai","/inventorius/priemones","/inventorius/kuras"]);
export function coreReadMode(session,path){
 if(session.role==="admin")return "full";
 if(path==="/")return "overview";
 if(path==="/tabelis"&&effectiveRouteAccess(session,"tabelis")==="edit"&&applicationJobAction(session,"status"))return "full";
 return INDEPENDENT_STAFF_ROUTES.has(path)?"none":"full";
}

// Route transitions must not continue a redundant shared read.
// A full read on an editing route remains essential; a lightweight one
// cannot satisfy it. Existing verified snapshots are never discarded here.
export function cancelCoreReadForRoute(mode,runningMode){
 return runningMode!==null&&(mode==="none"||mode==="overview"&&runningMode==="full"||mode==="full"&&runningMode==="overview");
}
