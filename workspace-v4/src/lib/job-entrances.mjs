import {commonBuildingFloors} from "./address-extensions.mjs";
// Individual selection belongs to the job JSON, not the address or audit log.
// Access codes are always resolved from the current authorized address.
export const isStairJob=type=>type==="laiptine"||type==="abu";
export function validEntranceSelection(value){
 return Array.isArray(value)&&value.length>0&&value.length<=10000&&new Set(value).size===value.length&&value.every(n=>Number.isSafeInteger(n)&&n>=1&&n<=10000);
}
export function entranceNumbersFor(address){
 if(Array.isArray(address?.entranceDetails))return [...new Set(address.entranceDetails.map(r=>r?.number).filter(n=>Number.isSafeInteger(n)&&n>=1&&n<=10000))].sort((a,b)=>a-b);
 const n=address?.entrances;return Number.isSafeInteger(n)&&n>0&&n<=10000?Array.from({length:n},(_,i)=>i+1):[];
}
export function sameEntranceSelection(a,b){
 if(a===undefined&&b===undefined)return true;if(!validEntranceSelection(a)||!validEntranceSelection(b)||a.length!==b.length)return false;const set=new Set(b);return a.every(n=>set.has(n));
}
export function normalizeJobEntrances(value,address,type,previous){
 if(value===undefined)return previous;
 if(!isStairJob(type)||!validEntranceSelection(value))throw Error("JOB_ENTRANCES_INVALID");
 const normalized=[...value].sort((a,b)=>a-b);
 // A previously assigned entrance remains part of an unchanged historical job.
 if(sameEntranceSelection(normalized,previous))return normalized;
 const allowed=new Set(entranceNumbersFor(address));
 if(normalized.some(n=>!allowed.has(n)))throw Error("JOB_ENTRANCES_INVALID");
 return normalized;
}
export function selectedEntranceInfo(address,numbers){
 if(!validEntranceSelection(numbers))return [];
 const available=new Set(entranceNumbersFor(address)),details=new Map((address?.entranceDetails??[]).map(r=>[r.number,r]));
 return [...numbers].sort((a,b)=>a-b).map(number=>{
  const row=available.has(number)?details.get(number):undefined;
  return {number,available:available.has(number),code:typeof row?.code==="string"?row.code:"",floorCount:available.has(number)?(Number.isSafeInteger(row?.floorCount)?row.floorCount:commonBuildingFloors(address)):null,notes:typeof row?.notes==="string"?row.notes:"",...(available.has(number)&&typeof row?.instructions==="string"&&row.instructions?{instructions:row.instructions}:{}),...(available.has(number)&&(row?.waterLocation||address?.waterLocation)?{waterLocation:row?.waterLocation||address.waterLocation}:{}),...(available.has(number)&&(row?.toolLocation||address?.toolLocation)?{toolLocation:row?.toolLocation||address.toolLocation}:{})};
 });
}

export function territoryAccessInfo(address,type,numbers){
 if(!address||!["teritorija","abu"].includes(type))return null;
 const explicit=typeof address.territoryAccessCode==="string"?address.territoryAccessCode.trim():"";
 const selected=Number.isSafeInteger(address.territoryEntranceNumber)&&address.territoryEntranceNumber>=1&&address.territoryEntranceNumber<=10000?address.territoryEntranceNumber:null;
 const entrance=Array.isArray(address.entranceDetails)?address.entranceDetails.find(r=>r.number===(selected??1)):undefined;
 const code=explicit||(typeof entrance?.code==="string"?entrance.code.trim():"");
 if(!code)return null;
 if(type==="abu"&&validEntranceSelection(numbers)&&selectedEntranceInfo(address,numbers).some(r=>r.available&&r.code.trim()===code&&(selected===null||r.number===selected)))return null;
 return {code,source:explicit?"territory":selected===null?"firstEntrance":"selectedEntrance",...(selected===null?{}:{entranceNumber:selected})};
}
