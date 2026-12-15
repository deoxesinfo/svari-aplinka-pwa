// Accounting facts are captured only by trusted server mutations. No historical quantity backfill.
import {validEntranceSelection} from "./job-entrances.mjs";
import {staircaseWeights,sumStairWeights,configuredStairWeights} from "./stair-multiplier.mjs";
export const cleaningType=t=>["laiptine","teritorija","abu"].includes(t);
export function quantityOf(address,type,numbers){
 if(type==="teritorija")return 1;
 const weights=staircaseWeights(address,numbers);return weights?sumStairWeights(weights):numbers&&validEntranceSelection(numbers)&&!configuredStairWeights(address)?numbers.length:null;
}
export function captureTabelis(job,address,at,plan=null){
 if(!cleaningType(job.type))return null;
 const usePlan=plan?.addressId===job.addressId&&plan?.type===job.type;
 const numbers=usePlan?plan.entranceNumbers:job.entranceNumbers,selected=validEntranceSelection(numbers)?[...numbers]:null;
 const weights=job.type==="teritorija"?null:usePlan?plan.stairWeights:configuredStairWeights(address)?staircaseWeights(address,selected??undefined):null;
 return {version:1,addressId:job.addressId,addressName:usePlan?plan.addressName:[address?.street,address?.city].filter(Boolean).join(", "),type:job.type,personId:job.assignedPersonId??null,personName:job.worker||"",stairs:job.type==="teritorija"?null:usePlan?plan.stairs:weights?sumStairWeights(weights):selected?selected.length:quantityOf(address,"laiptine"),...(job.type!=="teritorija"&&selected?{entranceNumbers:selected}:{}),...(weights?{stairWeights:weights}:{}),territory:job.type==="laiptine"?null:1,capturedAt:at};
}
// A closed partial job records only the verified subset, never a new address count.
export function captureCompletion(job,address,at,selection,territoryCompleted){
 const fact=captureTabelis(job,address,at,job.tabelisPlan);
 if(selection===undefined&&territoryCompleted===undefined)return fact;
 const planned=job.tabelisPlan?.entranceNumbers??job.entranceNumbers;
 const combined=job.type==="abu";
 if(!["laiptine","abu"].includes(job.type)||!fact||!validEntranceSelection(planned)||!Array.isArray(selection)||(!selection.length?!(combined&&territoryCompleted===true):!validEntranceSelection(selection))||selection.some(n=>!planned.includes(n))||combined&&typeof territoryCompleted!=="boolean"||!combined&&territoryCompleted!==undefined)throw Error("JOB_COMPLETED_ENTRANCES_INVALID");
 const done=[...selection].sort((a,b)=>a-b);
 const weights=fact.stairWeights?.filter(w=>done.includes(w.number));
 return {...fact,stairs:weights?sumStairWeights(weights):done.length,...(weights?{stairWeights:weights}:{}),entranceNumbers:done,partialEntrances:done.length<planned.length,...(combined?{territory:territoryCompleted?1:0,partialTerritory:!territoryCompleted}:{})};
}
export function hasWorkEvidence(job){return job.status==="atlikta"||!!job.completedAt||(job.history??[]).some(h=>["completed","missed","cancelled","undoMissed","reopened"].includes(h.workAction));}

// Rebase only untouched open work for today/future, never history.
export function currentStairPlan(job,address,today){
 const plan=job.tabelisPlan;
 if(!plan||plan.version!==1||(!plan.stairWeights&&!configuredStairWeights(address))||job.status!=="laukia"||typeof job.date!=="string"||job.date<today||job.archivedAt||job.deletedAt||hasWorkEvidence(job)||(job.history??[]).some(h=>h.workAction==="transfer")||job.type==="teritorija")return plan;
 const numbers=plan.entranceNumbers??job.entranceNumbers,weights=staircaseWeights(address,numbers);
 if(!weights||weights.length!==(plan.stairWeights?.length??plan.stairs)||plan.stairWeights&&JSON.stringify(plan.stairWeights.map(w=>w.number))!==JSON.stringify(weights.map(w=>w.number)))return plan;
 if(plan.stairWeights&&JSON.stringify(weights)===JSON.stringify(plan.stairWeights))return plan;
 return {...plan,stairs:sumStairWeights(weights),stairWeights:weights};
}
