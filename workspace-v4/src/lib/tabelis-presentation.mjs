// Display policy only. Never remove work evidence or mutate a closed accounting receipt.
export const HISTORY_START="2026-12-09T18:03:38.000Z";
const significant=new Set(["transfer","missed","cancelled","reopened","undoMissed","tabelisVerified","tabelisLinked"]);
export function positionSupports(person,service){
 if(person?.temporaryWorker)return true;
 return person?.role==="darbuotojas"&&(person.position==="valytojas_kiemsargis"||person.position===(service==="laiptine"?"valytojas":"kiemsargis"));
}
export function significantHistory(action,at){return significant.has(action)&&Date.parse(at)>Date.parse(HISTORY_START);}
export function visibleWorkHistory(history,personId,cutoff=null){
 const start=Math.max(Date.parse(HISTORY_START),Number.isFinite(Date.parse(cutoff))?Date.parse(cutoff):0);
 return history.filter(h=>(h.personId===personId||h.fromPersonId===personId)&&significant.has(h.action)&&Date.parse(h.at)>start);
}
export function quantityDiagnostics(entries){
 return entries.flatMap(e=>[
 ...(e.planned&&!(Number.isSafeInteger(e.planQty)&&e.planQty>0)?[{event:e,target:"plan",editable:!!e.verifyPlan&&!e.projected}]:[]),
 ...(e.status==="done"&&!(Number.isSafeInteger(e.qty)&&e.qty>0)?[{event:e,target:"completion",editable:!!e.verifyCompletion&&!e.projected}]:[])
 ]);
}

// Merged week cells: preserve the blue today segment and add the subtle grey hovered date segment.
export function weekColumnTint(week,today,hover){
 const bands=[];
 for(const [day,color] of [[today,"rgba(37,99,235,0.12)"],[hover,"rgba(100,116,139,0.10)"]]){
  const i=week.indexOf(day);if(i<0||day===hover&&day===today&&bands.length)continue;
  const start=100*i/week.length,end=100*(i+1)/week.length;
  bands.push("linear-gradient(to right, transparent "+start+"%, "+color+" "+start+"%, "+color+" "+end+"%, transparent "+end+"%)");
 }
 return bands.length?{backgroundImage:bands.join(",")}:undefined;
}
