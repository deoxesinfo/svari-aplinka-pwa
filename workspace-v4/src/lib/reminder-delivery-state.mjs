// Only evidence-backed states; no claim that provider acceptance equals delivery.
export function reminderDeliveryState(row,readiness,now){
 if(!row||row.enabled!==1||!row.nextDue||!Number.isFinite(Date.parse(row.nextDue)))return "";
 if(row.failed>0)return "REMINDER_PUSH_FAILED";
 if(row.processing>0)return "REMINDER_PUSH_PROCESSING";
 if(row.accepted>0)return "REMINDER_PUSH_ACCEPTED";
 const due=Date.parse(row.nextDue);
 if(!Number.isFinite(now)||now<due)return "";
 if(readiness?.pushConfigured===false)return "REMINDER_PUSH_NOT_CONFIGURED";
 if(readiness?.schedulerConfigured===false)return "REMINDER_SCHEDULER_NOT_CONFIGURED";
 if(readiness?.eligibleDevices===0)return "REMINDER_NO_ELIGIBLE_DEVICE";
 if(now-due<120000)return "REMINDER_AWAITING_SCHEDULER";
 return "REMINDER_DUE_UNCONFIRMED";
}
export function shouldRefreshReminderDelivery(rows,now){
 return Array.isArray(rows)&&Number.isFinite(now)&&rows.some(r=>{
  const due=Date.parse(r?.nextDue??"");
  return r?.enabled===1&&Number.isFinite(due)&&now>=due&&now-due<=300000&&!(r.accepted>0||r.failed>0);
 });
}
export const reminderStatusText=Object.freeze({
 REMINDER_PUSH_FAILED:"Bent vienas Push bandymas nepavyko. Tiksli teikėjo klaida šioje lentelėje nesaugoma.",
 REMINDER_PUSH_PROCESSING:"Push siuntimo bandymas užregistruotas; rezultatas dar nepatvirtintas.",
 REMINDER_PUSH_ACCEPTED:"Pranešimą priėmė Push paslauga; pristatymas telefone nepatvirtintas.",
 REMINDER_PUSH_NOT_CONFIGURED:"Serverio Push konfigūracija neparengta.",
 REMINDER_SCHEDULER_NOT_CONFIGURED:"Serverio planuoklio konfigūracija neparengta.",
 REMINDER_NO_ELIGIBLE_DEVICE:"Nėra aktyvios, šiam priminimui tinkamos administratoriaus įrenginio prenumeratos.",
 REMINDER_AWAITING_SCHEDULER:"Priminimo laikas atėjo; laukiama planuoklio siuntimo bandymo.",
 REMINDER_DUE_UNCONFIRMED:"Priminimo laikas praėjo, bet serveris neužregistravo siuntimo rezultato. Tiksli priežastis dar nenustatyta."
});
