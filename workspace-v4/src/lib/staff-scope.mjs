// Staff adapter contract; route-specific data only. No UI or mutation activation.
const routePlan={"/":{"kind":"overview","module":"overview"},"/darbai":{"kind":"jobs","module":"jobs"},"/kalendorius":{"kind":"jobs","module":"calendar"},"/adresai":{"kind":"addresses","module":"addresses"},"/archyvas/adresai":{"kind":"addresses","module":"addresses"},"/darbuotojai":{"kind":"people","module":"people"},"/archyvas":{"kind":"people","module":"people"},"/nuotraukos":{"kind":"jobs","module":"photos"},"/patikrinimai":{"kind":"jobs","module":"inspections"}};
export function staffReadPlan(session,path){
 if(!session||!["manager","worker"].includes(session.role)||typeof path!=="string")return null;
 const match=path.match(/^\/(darbai|adresai)\/([A-Za-z0-9_-]{1,128})$/);
 const plan=match?{...routePlan["/"+match[1]],id:match[2]}:Object.hasOwn(routePlan,path)?{...routePlan[path]}:null;
 if(!plan||!["view","edit"].includes(session.permissions?.[plan.module]))return null;
 if(plan.module==="inspections"&&!["view","edit"].includes(session.permissions?.jobs))return null;
 return plan;
}
export function staffReadQuery(plan,after=null){
 if(!plan||!Object.values(routePlan).some(p=>p.kind===plan.kind&&p.module===plan.module))throw Error("STAFF_SCOPE_INVALID");
 const valid=v=>typeof v==="string"&&/^[A-Za-z0-9_-]{1,128}$/.test(v);
 if(plan.id!==undefined&&(!valid(plan.id)||!["jobs","addresses"].includes(plan.kind)||plan.module==="calendar")||after!==null&&(!valid(after)||plan.id!==undefined||plan.kind==="overview"))throw Error("STAFF_SCOPE_INVALID");
 return "collection="+plan.kind+"&module="+plan.module+(plan.id!==undefined?"&id="+plan.id:"")+(after!==null?"&after="+after:"");
}
export function staffReadOnly(session){return ["worker","manager"].includes(session?.role);}
