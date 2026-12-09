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
export function hasWorkEvidence(job){return job.status==="atlikta"||!!job.completedAt||(job.history??[]).some(h=>["completed","missed","cancelled","undoMissed","reopened"].includes(h.workAction));}
