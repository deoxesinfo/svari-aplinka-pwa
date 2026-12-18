import {inventoryModuleForPath,inventoryRouteAccess} from "./inventory-permissions.mjs";
import {employeeTabelisAccess} from "./employee-tabelis.mjs";
import {effectiveRouteAccess} from "./route-permissions.mjs";
import {isAdminNav} from "./navigation-groups.mjs";
import {staffReadPlan} from "./staff-scope.mjs";
export function staffReleaseEnabled(previewAllowed,flag){return previewAllowed===true&&flag==="true";}
export function routeAudience(session,path){
 if(!session||!["admin","worker","manager"].includes(session.role)||typeof path!=="string")return "denied";
 if(path==="/archyvas")return session.role==="admin"?"admin":routeAudience(session,"/darbuotojai");
 if(path==="/archyvas/adresai")return session.role==="admin"?"admin":routeAudience(session,"/adresai");
 if(path==="/paskyra")return "account";
 if(path.startsWith("/inventorius/")){const m=inventoryModuleForPath(path);return !m?"denied":session.role==="admin"?"admin":inventoryRouteAccess(session,m.kind)!=="none"?"shared":"denied";}
 if(path==="/darbuotoju-tabelis")return employeeTabelisAccess(session)==="none"?"denied":"shared";
 if(path==="/tabelis")return session.role==="admin"?"admin":effectiveRouteAccess(session,"tabelis")==="none"?"denied":"shared";
 if(["/nustatymai","/pakeitimai","/istorija","/analitika","/saugykla"].includes(path)){const module={"/nustatymai":"settings","/pakeitimai":"changes","/istorija":"history","/analitika":"analytics","/saugykla":"storage"}[path];return session.role==="admin"?"admin":["view","edit"].includes(session.permissions?.[module])?"shared":"denied";}
 if(isAdminNav(path))return session.role==="admin"?"admin":"denied";
 if(session.role==="admin")return "admin";
 if(path==="/pranesimai")return ["view","edit"].includes(session.permissions?.messages)?"staff":"denied";
 return staffReadPlan(session,path)?"staff":"denied";
}
export function activationReadiness(account,person){
 if(!account||!person||account.personId!==person.id||!["worker","manager"].includes(account.role)||account.state!=="pending"||account.confirmed!==false||account.awaitingPassword!==true||!["aktyvus","atostogos"].includes(person.status)||person.role!==(account.role==="worker"?"darbuotojas":"vadybininkas"))return {eligible:false,deliveryEnabled:false,code:"INVITE_NOT_ELIGIBLE"};
 return {eligible:true,deliveryEnabled:false,code:"INVITE_DELIVERY_NOT_CONFIGURED"};
}
