import {territoryAccessInfo} from "./job-entrances.mjs";
const value=v=>typeof v==="string"?v.trim():"";
// Presentation only: the server's existing address projection remains authoritative.
export function addressCardAccess(address,canShowCodes){
 const a=address??{},codes=canShowCodes===true&&!a.archivedAt&&!a.deletedAt;
 const stairs=a.type!=="teritorija"&&Array.isArray(a.entranceDetails)?a.entranceDetails.filter(r=>Number.isSafeInteger(r?.number)&&r.number>0).map(r=>({number:r.number,code:codes?value(r.code):"",water:value(r.waterLocation),tools:value(r.toolLocation),notes:value(r.notes),floorCount:Number.isSafeInteger(r.floorCount)&&r.floorCount>0?r.floorCount:null})):[];
 const territory=a.type==="laiptine"?null:{code:codes?territoryAccessInfo(a,"teritorija",undefined)?.code??"":"",tools:value(a.territoryToolsLocation),area:Number.isFinite(a.territoryAreaM2)&&a.territoryAreaM2>=0?a.territoryAreaM2:null};
 return {stairs,territory,legacyCode:codes&&a.type!=="teritorija"?value(a.accessCode):"",water:value(a.waterLocation),tools:value(a.toolLocation),notes:value(a.notes),codes};
}
