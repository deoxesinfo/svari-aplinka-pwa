// Existing routes retained; new admin routes reuse existing components.
export const NAV_GROUPS=Object.freeze({
 main:Object.freeze(["/","/kalendorius","/darbai","/adresai","/tabelis","/nuotraukos"]),
 team:Object.freeze(["/darbuotojai","/pranesimai","/skelbimai"]),
 inventory:Object.freeze(["/inventorius/automobiliai","/inventorius/kuras","/inventorius/priemones","/inventorius/irankiai"]),
 management:Object.freeze(["/patikrinimai","/analitika"]),
 administration:Object.freeze(["/paskyru-valdymas"]),
 settings:Object.freeze(["/nustatymai","/nustatymai/gpt","/saugykla","/istorija","/pakeitimai"]),
 archive:Object.freeze(["/archyvas","/siuksliadeze"]),
 personal:Object.freeze(["/paskyra"])
});
export const ADMIN_ONLY_NAV=Object.freeze(["/tabelis","/skelbimai","/paskyru-valdymas","/nustatymai/gpt","/archyvas","/istorija","/nustatymai","/saugykla","/pakeitimai","/siuksliadeze"]);
export const isAdminNav=path=>ADMIN_ONLY_NAV.includes(path);
