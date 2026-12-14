// Existing routes retained; new admin routes reuse existing components.
export const NAV_GROUPS=Object.freeze({
 main:Object.freeze(["/","/kalendorius","/darbai","/adresai","/tabelis","/nuotraukos"]),
 team:Object.freeze(["/darbuotojai","/darbuotoju-tabelis","/pranesimai","/skelbimai"]),
 inventory:Object.freeze(["/inventorius/automobiliai","/inventorius/kuras","/inventorius/priemones","/inventorius/irankiai"]),
 management:Object.freeze(["/patikrinimai","/analitika"]),
 administration:Object.freeze(["/paskyru-valdymas"]),
 settings:Object.freeze(["/nustatymai","/nustatymai/gpt","/saugykla","/istorija","/pakeitimai"]),
 archive:Object.freeze(["/archyvas","/siuksliadeze"]),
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
