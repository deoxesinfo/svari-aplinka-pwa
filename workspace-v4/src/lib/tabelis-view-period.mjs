// Personal, reversible display period; never a business data mutation or an official close.
export function validViewStart(days,start,today){
 return Array.isArray(days)&&typeof start==="string"&&typeof today==="string"&&days.includes(start)&&start<=today?start:null;
}
export function viewPeriodKey(org,user){
 return "sa-tabelis-view-period-v1:"+encodeURIComponent(org)+":"+encodeURIComponent(user);
}
export function readViewPeriod(storage,key){
 try{return storage.getItem(key)||null}catch{return null}
}
export function saveViewPeriod(storage,key,start){
 try{if(start)storage.setItem(key,start);else storage.removeItem(key);return true}catch{return false}
}
