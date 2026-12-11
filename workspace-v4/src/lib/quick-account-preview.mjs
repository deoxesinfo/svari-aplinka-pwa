import {MODULES} from "./session-contract.mjs";
import {normalizeRoutePermissions} from "./route-permissions.mjs";
// Presentation only. Never return credentials, target session material, email or private records.
const uuid=v=>typeof v==="string"&&/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(v);
export function quickPreviewAccounts(value){
 if(value?.ok!==true||!Array.isArray(value.accounts)||value.accounts.length>500)throw Error("ACCOUNT_LIST_UNCONFIRMED");
 const seen=new Set(),out=[];
 for(const a of value.accounts){
  if(!a||!uuid(a.userId)||seen.has(a.userId))throw Error("ACCOUNT_LIST_UNCONFIRMED");seen.add(a.userId);
  if(!["worker","manager"].includes(a.role)||a.state!=="active"||a.active!==true||a.confirmed!==true||a.awaitingPassword===true)continue;
  if(!uuid(a.personId)||typeof a.displayName!=="string"||!a.displayName.trim()||!a.permissions||MODULES.some(k=>!["none","view","edit"].includes(a.permissions[k])))throw Error("ACCOUNT_LIST_UNCONFIRMED");
  out.push({userId:a.userId,name:a.displayName,role:a.role,permissions:Object.fromEntries(MODULES.map(k=>[k,a.permissions[k]])),routePermissions:normalizeRoutePermissions(a.routePermissions??{})});
 }
 return out.sort((a,b)=>a.name.localeCompare(b.name,"lt"));
}
