import {effectiveRouteAccess} from "./route-permissions.mjs";
import {isAdminNav} from "./navigation-groups.mjs";
export function staffReleaseEnabled(previewAllowed,flag){return previewAllowed===true&&flag==="true";}
export function routeAudience(session,path){
 if(!session||!["admin","worker","manager"].includes(session.role)||typeof path!=="string")return "denied";
 if(path==="/paskyra")return "account";
 if(path==="/tabelis")return session.role==="admin"?"admin":effectiveRouteAccess(session,"tabelis")==="none"?"denied":"shared";
 if(isAdminNav(path))return session.role==="admin"?"admin":"denied";
 return session.role==="admin"?"admin":"staff";
}
export function activationReadiness(account,person){
 if(!account||!person||account.personId!==person.id||!["worker","manager"].includes(account.role)||account.state!=="pending"||account.confirmed!==false||account.awaitingPassword!==true||!["aktyvus","atostogos"].includes(person.status)||person.role!==(account.role==="worker"?"darbuotojas":"vadybininkas"))return {eligible:false,deliveryEnabled:false,code:"INVITE_NOT_ELIGIBLE"};
 return {eligible:true,deliveryEnabled:false,code:"INVITE_DELIVERY_NOT_CONFIGURED"};
}
