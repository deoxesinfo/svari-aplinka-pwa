// Read-only resource monitor presentation. Unknown is never zero; current storage is not monthly usage.
export const RESOURCE_REFERENCES=Object.freeze([
 {label:"D1 dienos nuskaitymai",limit:"5 000 000 / dieną",period:"day"},
 {label:"D1 dienos įrašymai",limit:"100 000 / dieną",period:"day"},
 {label:"Workers užklausos",limit:"100 000 / dieną",period:"day"},
 {label:"D1 bendra talpa",limit:"5 GB / paskyrai",period:"storage"},
 {label:"R2 Standard saugykla",limit:"10 GB-month / mėnesį",period:"month"},
 {label:"R2 A operacijos",limit:"1 000 000 / mėnesį",period:"month"},
 {label:"R2 B operacijos",limit:"10 000 000 / mėnesį",period:"month"},
 {label:"Pages buildai",limit:"500 / mėnesį",period:"month"},
 {label:"Workers Builds",limit:"3 000 min. / mėnesį",period:"month"},
].map(Object.freeze));
export function resourceStorageStatus(code){
 switch(code){
 case "MEDIA_DISABLED":return "Šioje aplinkoje nuotraukų saugyklos prieiga išjungta arba neparengta. Tai nėra duomenų praradimas.";
 case "MEDIA_SCHEMA_NOT_READY":return "Nuotraukų saugyklos schema šioje aplinkoje neparengta.";
 case "MEDIA_ACCESS_DENIED":case "ORIGIN_DENIED":return "Saugyklos statistikos prieiga nepatvirtinta.";
 case "LOGIN_REQUIRED":return "Prisijungimo sesija nepatvirtinta.";
 default:return "Saugyklos statistikos patvirtinti nepavyko. Galite atnaujinti rankiniu būdu.";
 }
}
// Only for a known measurement in identical units and scope; Free is a reference, not a confirmed plan.
export function referenceUsage(used,limit){
 if(!Number.isSafeInteger(used)||used<0||!Number.isSafeInteger(limit)||limit<=0)return null;
 const percentage=used/limit*100;
 return {percentage,bar:Math.min(100,percentage),remaining:Math.max(0,limit-used)};
}

// Only explicit disabled-media/schema status permits this independent D1 read.
export const mayReadDbFallback=code=>code==="MEDIA_DISABLED"||code==="MEDIA_SCHEMA_NOT_READY";
export function parseDbMeasurement(v){
 if(v?.ok!==true||!["preview","production"].includes(v.environment)||v.d1Bytes!==null&&(!Number.isSafeInteger(v.d1Bytes)||v.d1Bytes<0)||typeof v.measuredAt!=="string"||!Number.isFinite(Date.parse(v.measuredAt)))throw Error("RESOURCE_RESPONSE_INVALID");
 return {environment:v.environment,d1Bytes:v.d1Bytes,measuredAt:v.measuredAt};
}
