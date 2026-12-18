import {INVENTORY_MODULES} from "./inventory-permissions.mjs";
// Existing routes retained; new admin routes reuse existing components.
export const NAV_GROUPS=Object.freeze({
 main:Object.freeze(["/","/kalendorius","/darbai","/adresai","/tabelis","/nuotraukos"]),
 team:Object.freeze(["/darbuotojai","/darbuotoju-tabelis","/pranesimai","/skelbimai"]),
 inventory:Object.freeze(INVENTORY_MODULES.map(m=>m.path)),
 management:Object.freeze(["/patikrinimai","/analitika"]),
 administration:Object.freeze(["/paskyru-valdymas"]),
 settings:Object.freeze(["/nustatymai","/nustatymai/gpt","/saugykla","/istorija","/pakeitimai"]),
 archive:Object.freeze(["/archyvas","/archyvas/adresai","/siuksliadeze"]),
 personal:Object.freeze(["/paskyra"])
});
export const ADMIN_ONLY_NAV=Object.freeze(["/tabelis","/skelbimai","/paskyru-valdymas","/nustatymai/gpt","/archyvas","/siuksliadeze"]);
export const isAdminNav=path=>ADMIN_ONLY_NAV.includes(path);

// Presentation tree mirrors the expanded sidebar. Group nodes are not permission grants.
export const NAV_PERMISSION_TREE=Object.freeze([
 {label:"PAGRINDAS",nodes:NAV_GROUPS.main.filter(p=>p!=="/tabelis").map(p=>p==="/adresai"?{label:"Adresai",path:p,children:[{path:"/tabelis"}]}:{path:p})},
 {label:"KOMANDA",nodes:NAV_GROUPS.team.filter(path=>path!=="/darbuotoju-tabelis").map(path=>path==="/darbuotojai"?{label:"Darbuotojai",path,children:[{path:"/darbuotoju-tabelis"}]}:{path})},
 {label:"VALDYMAS",nodes:[{label:"Inventorius",children:NAV_GROUPS.inventory.map(path=>({path}))},...NAV_GROUPS.management.map(path=>({path}))]},
 {label:"ADMINISTRAVIMAS",nodes:[...NAV_GROUPS.administration.map(path=>({path})),{label:"Nustatymai",children:NAV_GROUPS.settings.map(path=>({path}))},{label:"Archyvas",children:NAV_GROUPS.archive.map(path=>({path}))}]},
 {label:"MANO PASKYRA",nodes:NAV_GROUPS.personal.map(path=>({path}))}
]);

// Unknown/new sidebar entries appear as locked until an explicit reviewed ACL is registered.
export function permissionTreeForNav(paths){const seen=new Set(NAV_PERMISSION_TREE.flatMap(g=>g.nodes.flatMap(n=>[n.path,...(n.children??[]).map(c=>c.path)]).filter(Boolean)));const extra=[...new Set(paths)].filter(p=>!seen.has(p));return extra.length?[...NAV_PERMISSION_TREE,{label:"NAUJI MODULIAI",nodes:extra.map(path=>({path}))}]:NAV_PERMISSION_TREE;}
