// An uncertain fill may have committed earlier occurrences. Reconcile through the existing
// authenticated read path exactly once; never replay a write here or fabricate a new snapshot.
const known=new Set(["SCHEDULE_CONFLICT","SCHEDULE_GPS_PIN_REQUIRED","SCHEDULE_CADENCE_SCHEMA_REQUIRED","SCHEDULE_ENTRANCES_SCHEMA_REQUIRED","SCHEDULE_PLAN_INVALID","SCHEDULE_WRITE_UNCONFIRMED","SCHEDULE_ACCESS_DENIED","SCHEDULE_COMMAND_INVALID","ORIGIN_DENIED","LOGIN_REQUIRED","FILL_UNCONFIRMED","FILL_INTERRUPTED","CORE_RESPONSE_INVALID"]);
export async function recoverScheduleFill(read){
 try{return {ok:true,data:await read()}}catch{return {ok:false,data:null}}
}
export function scheduleFailureMessage(code,recovered){
 const reason=known.has(code)?code:"FILL_UNCONFIRMED";
 return "Grafikų papildymas nepatvirtintas ("+reason+"). "+(recovered?"Darbų sąrašas patikrintas iš naujo. ":"Darbų sąrašo patvirtinti nepavyko. Atnaujinkite duomenis. ")+"Automatinis pakartojimas tam pačiam grafikų planui sustabdytas.";
}
export function mayAutoFill(key,completedKey,failedKey){return key!==completedKey&&key!==failedKey;}
