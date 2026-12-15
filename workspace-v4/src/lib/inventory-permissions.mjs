// One authoritative registry for independently granted company inventory routes.
export const INVENTORY_MODULES=Object.freeze([
 Object.freeze({key:"inventoryVehicles",kind:"vehicle",path:"/inventorius/automobiliai",label:"Automobiliai"}),
 Object.freeze({key:"inventoryFuel",kind:"fuel",path:"/inventorius/kuras",label:"Kuro apskaita"}),
 Object.freeze({key:"inventorySupplies",kind:"supply",path:"/inventorius/priemones",label:"Valymo priemonės"}),
 Object.freeze({key:"inventoryTools",kind:"tool",path:"/inventorius/irankiai",label:"Įrankiai"})
]);
export const INVENTORY_PERMISSION_KEYS=Object.freeze(INVENTORY_MODULES.map(m=>m.key));
export const inventoryModuleForPath=path=>INVENTORY_MODULES.find(m=>m.path===path);
export const inventoryModuleForKind=kind=>INVENTORY_MODULES.find(m=>m.kind===kind);
export function inventoryRights(input={}){return Object.fromEntries(INVENTORY_PERMISSION_KEYS.map(k=>[k,["view","edit"].includes(input?.[k])?input[k]:"none"]));}
export const hasInventoryRights=input=>INVENTORY_PERMISSION_KEYS.some(k=>Object.hasOwn(input??{},k));
export function companyInventoryAccess(session,kind){
 const mod=inventoryModuleForKind(kind);if(!mod||!session)return "none";
 if(session.role==="admin")return "edit";
 if(!["worker","manager"].includes(session.role))return "none";
 const v=session.routePermissions?.[mod.key];return ["view","edit"].includes(v)?v:"none";
}
// Existing owner-private car permission remains independent and cannot confer company rights.
export function inventoryRouteAccess(session,kind){const level=companyInventoryAccess(session,kind);return session?.privateVehicles===true&&["worker","manager"].includes(session.role)&&["vehicle","fuel"].includes(kind)?"edit":level;}

// A company inventory edit grant authorizes opt-in for own inventory reminders, not messages.
export const companyInventoryCanNotify=session=>INVENTORY_MODULES.some(m=>m.kind!=="fuel"&&companyInventoryAccess(session,m.kind)==="edit");
