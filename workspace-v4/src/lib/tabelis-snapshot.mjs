// Accounting facts are captured only by trusted server mutations. No historical quantity backfill.
import {validEntranceSelection} from "./job-entrances.mjs";
export const cleaningType=t=>["laiptine","teritorija","abu"].includes(t);
export function quantityOf(address,type){
 if(type==="teritorija")return 1;
 const n=Array.isArray(address?.entranceDetails)?address.entranceDetails.length:address?.entrances;
 return Number.isSafeInteger(n)&&n>0&&n<=10000?n:null;
}
export function captureTabelis(job,address,at,plan=null){
 if(!cleaningType(job.type))return null;
 const usePlan=plan?.addressId===job.addressId&&plan?.type===job.type;
 const numbers=usePlan?plan.entranceNumbers:job.entranceNumbers,selected=validEntranceSelection(numbers)?[...numbers]:null;
 return {version:1,addressId:job.addressId,addressName:usePlan?plan.addressName:[address?.street,address?.city].filter(Boolean).join(", "),type:job.type,personId:job.assignedPersonId??null,personName:job.worker||"",stairs:job.type==="teritorija"?null:usePlan?plan.stairs:selected?selected.length:quantityOf(address,"laiptine"),...(job.type!=="teritorija"&&selected?{entranceNumbers:selected}:{}),territory:job.type==="laiptine"?null:1,capturedAt:at};
}
// A closed partial job records only the verified subset, never a new address count.
export function captureCompletion(job,address,at,selection,territoryCompleted){
 const fact=captureTabelis(job,address,at,job.tabelisPlan);
 if(selection===undefined&&territoryCompleted===undefined)return fact;
 const planned=job.tabelisPlan?.entranceNumbers??job.entranceNumbers;
 const combined=job.type==="abu";
 if(!["laiptine","abu"].includes(job.type)||!fact||!validEntranceSelection(planned)||!Array.isArray(selection)||(!selection.length?!(combined&&territoryCompleted===true):!validEntranceSelection(selection))||selection.some(n=>!planned.includes(n))||combined&&typeof territoryCompleted!=="boolean"||!combined&&territoryCompleted!==undefined)throw Error("JOB_COMPLETED_ENTRANCES_INVALID");
 const done=[...selection].sort((a,b)=>a-b);
 return {...fact,stairs:done.length,entranceNumbers:done,partialEntrances:done.length<planned.length,...(combined?{territory:territoryCompleted?1:0,partialTerritory:!territoryCompleted}:{})};
}
export function hasWorkEvidence(job){return job.status==="atlikta"||!!job.completedAt||(job.history??[]).some(h=>["completed","missed","cancelled","undoMissed","reopened"].includes(h.workAction));}
