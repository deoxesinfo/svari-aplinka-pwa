// Explicit child access; parent visibility masks but never erases a saved grant.
import {INVENTORY_PERMISSION_KEYS,hasInventoryRights,inventoryRights} from "./inventory-permissions.mjs";
export const ROUTE_PERMISSION_KEYS=Object.freeze(["tabelis","employeeTabelis",...INVENTORY_PERMISSION_KEYS]);
const levels=["none","view","edit"];
export function normalizeRoutePermissions(input={}){
 if(!input||typeof input!=="object"||Array.isArray(input)||Object.keys(input).some(k=>!ROUTE_PERMISSION_KEYS.includes(k)||!levels.includes(input[k])))throw Error("ROUTE_PERMISSIONS_INVALID");
 return {tabelis:input.tabelis??"none",employeeTabelis:input.employeeTabelis??"none",...(hasInventoryRights(input)?inventoryRights(input):{})};
}
export function effectiveRouteAccess(session,key){
 if(!session||!ROUTE_PERMISSION_KEYS.includes(key))return "none";
 if(session.role==="admin")return "edit";
 if(!["worker","manager"].includes(session.role))return "none";
 const level=session.routePermissions?.[key];
 if(!levels.includes(level)||level==="none")return "none";
 if(INVENTORY_PERMISSION_KEYS.includes(key))return level;
 if(key==="tabelis")return ["view","edit"].includes(session.permissions?.addresses)?level:"none";
 if(!["view","edit"].includes(session.permissions?.people)||!["view","edit"].includes(session.permissions?.jobs))return "none";
 return level==="edit"&&session.permissions.people!=="edit"?"view":level;
}
