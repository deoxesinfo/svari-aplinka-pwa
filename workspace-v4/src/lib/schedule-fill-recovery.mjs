// An uncertain fill may have committed earlier occurrences. Reconcile through the existing
// authenticated read path exactly once; never replay a write here or fabricate a new snapshot.
const known=new Set(["SCHEDULE_SERVICE_INVALID","SCHEDULE_ADDRESS_UNAVAILABLE","SCHEDULE_WORKER_UNAVAILABLE","SCHEDULE_DAYS_INVALID","SCHEDULE_ENTRANCES_INVALID","SCHEDULE_DATE_INVALID","SCHEDULE_TIME_INVALID","SCHEDULE_TRAVEL_INVALID","SCHEDULE_NOTES_INVALID","SCHEDULE_DRAFT_INVALID","CORE_PAGE_INVALID","CORE_CURSOR_INVALID","CORE_PAGE_LIMIT","CORE_READ_ABORTED","OVERVIEW_DATA_INVALID","SCHEDULE_CONFLICT","SCHEDULE_GPS_PIN_REQUIRED","SCHEDULE_CADENCE_SCHEMA_REQUIRED","SCHEDULE_ENTRANCES_SCHEMA_REQUIRED","SCHEDULE_PLAN_INVALID","SCHEDULE_WRITE_UNCONFIRMED","SCHEDULE_ACCESS_DENIED","SCHEDULE_COMMAND_INVALID","ORIGIN_DENIED","LOGIN_REQUIRED","FILL_UNCONFIRMED","FILL_INTERRUPTED","CORE_RESPONSE_INVALID","CORE_REQUEST_FAILED","FILL_RESPONSE_UNCONFIRMED","FILL_RESPONSE_ID_MISMATCH","FILL_RESPONSE_COUNT_INVALID","FILL_BATCH_INVALID","FILL_TIMEOUT_UNCONFIRMED","FILL_NETWORK_UNCONFIRMED"]);
export async function recoverScheduleFill(read){
 try{return {ok:true,data:await read()}}catch{return {ok:false,data:null}}
}
export function scheduleFailureCode(error){
 if(error?.name==="AbortError"||error?.name==="TimeoutError")return "FILL_TIMEOUT_UNCONFIRMED";
 if(error?.name==="TypeError")return "FILL_NETWORK_UNCONFIRMED";
 const message=error?.message;
 const detail=typeof message==="string"&&message.startsWith("FILL_UNCONFIRMED: ")?message.slice(18):null;
 if(detail&&["FILL_RESPONSE_UNCONFIRMED","FILL_RESPONSE_ID_MISMATCH","FILL_RESPONSE_COUNT_INVALID"].includes(detail))return detail;
 return known.has(message)?message:"FILL_UNCONFIRMED";
}
export function scheduleFailureMessage(code,recovered){
 const reason=known.has(code)?code:"FILL_UNCONFIRMED";
 return "Grafikų papildymas nepatvirtintas ("+reason+"). "+(recovered?"Darbų sąrašas patikrintas iš naujo. ":"Darbų sąrašo patvirtinti nepavyko. Atnaujinkite duomenis. ")+"Automatinis pakartojimas tam pačiam grafikų planui sustabdytas.";
}
export function mayAutoFill(key,completedKey,failedKey){return key!==completedKey&&key!==failedKey;}
