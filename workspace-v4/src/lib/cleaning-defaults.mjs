// Defaults only; never prohibit manual choices or overwrite existing schedules.
export function defaultCleaningServices(available,position){
 const preferred=position==="valytojas"?["laiptine"]:position==="kiemsargis"?["teritorija"]:available;
 const selected=available.filter(t=>preferred.includes(t));
 return selected.length?selected:[...available];
}
