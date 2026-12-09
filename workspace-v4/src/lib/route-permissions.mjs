// Fine-grained subroute access. A hidden parent masks but never erases a saved child grant.
export const ROUTE_PERMISSION_KEYS=Object.freeze(["tabelis"]);
const levels=["none","view","edit"];
export function normalizeRoutePermissions(input={}){
 if(!input||typeof input!=="object"||Array.isArray(input)||Object.keys(input).some(k=>!ROUTE_PERMISSION_KEYS.includes(k)||!levels.includes(input[k])))throw Error("ROUTE_PERMISSIONS_INVALID");
 return Object.fromEntries(ROUTE_PERMISSION_KEYS.map(k=>[k,input[k]??"none"]));
}
export function effectiveRouteAccess(session,key){
 if(!session||!ROUTE_PERMISSION_KEYS.includes(key))return "none";
 if(session.role==="admin")return "edit";
 if(!["worker","manager"].includes(session.role)||!["view","edit"].includes(session.permissions?.addresses))return "none";
 const level=session.routePermissions?.[key];
 return levels.includes(level)?level:"none";
}
