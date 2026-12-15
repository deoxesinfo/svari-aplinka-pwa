import {commonBuildingFloors} from "./address-extensions.mjs";
const valid=v=>[1,2,3].includes(v);
export const automaticStairMultiplier=floors=>Number.isSafeInteger(floors)&&floors>=9?2:1;
export function stairMultiplierFor(address,row){
 if(valid(row?.stairMultiplier))return row.stairMultiplier;
 if(row?.stairMultiplier===null&&Number.isSafeInteger(row?.floorCount))return automaticStairMultiplier(row.floorCount);
 if(valid(address?.stairMultiplier))return address.stairMultiplier;
 return automaticStairMultiplier(Number.isSafeInteger(row?.floorCount)?row.floorCount:commonBuildingFloors(address));
}
export function floorOptions(current){return [...new Set([...Array.from({length:16},(_,i)=>i+1),...(Number.isSafeInteger(current)&&current>16?[current]:[])])];}
export function staircaseWeights(address,numbers){
 const rows=Array.isArray(address?.entranceDetails)?address.entranceDetails:null;
 const byNumber=new Map((rows??[]).map(r=>[r.number,r]));
 const legacy=Array.isArray(address?.entranceNumbers)?address.entranceNumbers:Number.isSafeInteger(address?.entrances)&&address.entrances>0&&address.entrances<=10000?Array.from({length:address.entrances},(_,i)=>i+1):[];
 const available=rows?rows.map(r=>r.number):legacy,allowed=new Set(available);
 const selected=numbers??available;
 if(!selected.length||selected.some(n=>!allowed.has(n)))return null;
 return selected.map(number=>({number,units:stairMultiplierFor(address,byNumber.get(number))}));
}
export const sumStairWeights=weights=>weights.reduce((sum,w)=>sum+w.units,0);
export const configuredStairWeights=address=>valid(address?.stairMultiplier)||automaticStairMultiplier(commonBuildingFloors(address))===2||(address?.entranceDetails??[]).some(r=>valid(r.stairMultiplier)||automaticStairMultiplier(r.floorCount)===2);
