// Only reorder an existing permission-scoped plan. Never add, duplicate or broaden reads.
const PRIORITY=Object.freeze({
 "/":["overview"],"/kalendorius":["jobs","addresses","people"],"/darbai":["jobs","addresses","people","schedules"],"/adresai":["addresses","people","schedules","jobs"],"/darbuotojai":["people","addresses","jobs","schedules"],"/tabelis":["jobs","people","addresses","schedules"],"/skelbimai":["recruitmentLinks","people"],"/archyvas":["people","jobs"],"/paskyru-valdymas":["people"],"/nuotraukos":["jobs","addresses"],"/saugykla":["jobs","addresses"],"/patikrinimai":["jobs","addresses","people"],"/analitika":["addresses","jobs","people"],"/istorija":["jobs","addresses"],"/siuksliadeze":["jobs","addresses","people"],"/nustatymai":["people","addresses","jobs"]
});
export function prioritizeCoreReads(plan,path){
 const key=path==="/"?"/":"/"+String(path).split("/").filter(Boolean)[0];
 const preferred=PRIORITY[key]??[];
 const rank=kind=>{const i=preferred.indexOf(kind);return i<0?preferred.length:i;};
 return [...plan].sort((a,b)=>rank(a.kind)-rank(b.kind));
}
export function hasVerifiedParts(source,required){return !!source&&required.every(k=>Object.hasOwn(source,k)&&source[k]!==undefined&&source[k]!==null);}
