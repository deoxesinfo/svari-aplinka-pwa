import {normalizeRoutePermissions} from "./route-permissions.mjs";
export const MODULES=Object.freeze(["overview","calendar","jobs","addresses","people","messages","analytics","photos","storage","inspections","changes","history","account","settings"]);
const id=v=>typeof v==="string"&&/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(v);
const object=v=>!!v&&typeof v==="object"&&!Array.isArray(v);
export function parseSession(v){
 if(!object(v)||v.ok!==true||!object(v.user)||!object(v.organization)||!id(v.user.id)||!id(v.organization.id)||typeof v.user.email!=="string"||typeof v.user.displayName!=="string"||typeof v.organization.name!=="string"||!["admin","manager","worker"].includes(v.role)||!object(v.permissions))return null;
 const permissions=Object.create(null);
 for(const k of MODULES){if(!Object.hasOwn(v.permissions,k)||!["none","view","edit"].includes(v.permissions[k]))return null;permissions[k]=v.permissions[k];}
 if(v.role==="admin"&&MODULES.some(k=>permissions[k]!=="edit"))return null;
 let routePermissions;try{if(Object.hasOwn(v,"routePermissions"))routePermissions=normalizeRoutePermissions(v.routePermissions);}catch{return null;}
 return {user:{id:v.user.id,email:v.user.email,displayName:v.user.displayName},organization:{id:v.organization.id,name:v.organization.name},role:v.role,permissions,...(routePermissions?{routePermissions}:{}),...(v.privateVehicles===true?{privateVehicles:true}:{})};
}
export function workspaceAllowed(session){return session?.role==="admin"&&MODULES.every(k=>session.permissions?.[k]==="edit");}
