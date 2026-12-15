// Optional address JSON extension; legacy shared count/code stays unchanged until explicitly edited.
export const MAX_ENTRANCE_ROWS=100;
// New form defaults only; never infer or overwrite an existing address.
export function initialAddressEntranceRows(address){return address?structuredClone(address.entranceDetails??[]):Array.from({length:4},(_,i)=>({number:i+1,code:""}));}
export function entranceDraftForSave(type,rows,address,edited){
 if(type==="teritorija")return {entranceDetails:address?.entranceDetails,entrances:address?.entrances??0};
 const details=edited||!address||address.entranceDetails!==undefined?normalizeEntranceDetails(rows):undefined;
 return {entranceDetails:details,entrances:details?.length??address?.entrances??0};
}
export function normalizeEntranceDetails(value){
 if(!Array.isArray(value)||value.length>MAX_ENTRANCE_ROWS)throw Error("ADDRESS_ENTRANCES_INVALID");
 const seen=new Set();
 return value.map(row=>{
  if(!row||typeof row!=="object"||Array.isArray(row)||Object.keys(row).some(k=>!["number","code","floorCount","notes","waterLocation","toolLocation","instructions","stairMultiplier"].includes(k))||!Number.isInteger(row.number)||row.number<1||row.number>10000||seen.has(row.number)||typeof row.code!=="string"||row.code.length>250||/[\u0000-\u001f\u007f]/.test(row.code))throw Error("ADDRESS_ENTRANCES_INVALID");
  seen.add(row.number);const out={number:row.number,code:row.code.trim()};
  if(Object.hasOwn(row,"floorCount")){if(row.floorCount!==null&&(!Number.isInteger(row.floorCount)||row.floorCount<1||row.floorCount>200))throw Error("ADDRESS_ENTRANCES_INVALID");out.floorCount=row.floorCount;}
  for(const k of ["notes","waterLocation","toolLocation"])if(Object.hasOwn(row,k))out[k]=optionalInfo(row[k],2000);
  if(Object.hasOwn(row,"instructions"))out.instructions=optionalInfo(row.instructions,8000);
  if(Object.hasOwn(row,"stairMultiplier"))out.stairMultiplier=normalizeStairMultiplier(row.stairMultiplier);
  return out;
 });
}
export function normalizePlanPhotoIds(value){
 if(!Array.isArray(value)||value.length>30||new Set(value).size!==value.length||!value.every(id=>typeof id==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)))throw Error("ADDRESS_PLAN_PHOTOS_INVALID");
 return [...value];
}
export function nextEntranceNumber(rows){const used=new Set(rows.map(r=>r.number));for(let n=1;n<=10000;n++)if(!used.has(n))return n;throw Error("ADDRESS_ENTRANCES_INVALID");}

function optionalInfo(v,max){if(typeof v!=="string"||v.length>max||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(v))throw Error("ADDRESS_INFO_INVALID");return v.trim();}
export const PROPERTY_ADMINISTRATORS=Object.freeze(["Bustas","Santermita","Kita"]);
export function propertyAdministratorLabel(a){return a.propertyAdministrator==="Kita"?a.propertyAdministratorOther?.trim()||"Kita":PROPERTY_ADMINISTRATORS.includes(a.propertyAdministrator)?a.propertyAdministrator:"";}
export function normalizeStairMultiplier(value){if(value!==null&&![1,2,3].includes(value))throw Error("ADDRESS_STAIR_MULTIPLIER_INVALID");return value;}
export function normalizeTerritoryInfo(input){const out={};
 if(Object.hasOwn(input,"stairMultiplier")&&input.stairMultiplier!==undefined)out.stairMultiplier=normalizeStairMultiplier(input.stairMultiplier);
 if(Object.hasOwn(input,"propertyAdministrator")&&input.propertyAdministrator!==undefined){const v=input.propertyAdministrator;if(v!==""&&!PROPERTY_ADMINISTRATORS.includes(v))throw Error("ADDRESS_ADMINISTRATOR_INVALID");out.propertyAdministrator=v;}
 if(Object.hasOwn(input,"propertyAdministratorOther")&&input.propertyAdministratorOther!==undefined)out.propertyAdministratorOther=optionalInfo(input.propertyAdministratorOther,250);
 if(Object.hasOwn(input,"territoryObservations")&&input.territoryObservations!==undefined)out.territoryObservations=optionalInfo(input.territoryObservations,2000);
 if(Object.hasOwn(input,"territoryAreaOutdated")&&input.territoryAreaOutdated!==undefined){if(typeof input.territoryAreaOutdated!=="boolean")throw Error("ADDRESS_AREA_INVALID");out.territoryAreaOutdated=input.territoryAreaOutdated;}

 for(const [key,max] of [["buildingFloorCount",200],["territoryEntranceNumber",10000]])if(Object.hasOwn(input,key)&&input[key]!==undefined){const v=input[key];if(v!==null&&(!Number.isSafeInteger(v)||v<1||v>max))throw Error("ADDRESS_INFO_INVALID");out[key]=v;}
 if(Object.hasOwn(input,"territoryAreaM2")&&input.territoryAreaM2!==undefined){const v=input.territoryAreaM2;if(v!==null&&(typeof v!=="number"||!Number.isFinite(v)||v<0||v>100000000||Math.abs(v*100-Math.round(v*100))>0.00001))throw Error("ADDRESS_AREA_INVALID");out.territoryAreaM2=v;}
 for(const [k,max] of [["territoryAccessCode",250],["territoryInstructions",8000],["territoryToolsLocation",2000],["waterLocation",2000],["toolLocation",2000]])if(Object.hasOwn(input,k)&&input[k]!==undefined)out[k]=optionalInfo(input[k],max);
 return out;
}
export function preserveEntranceInfo(previous,rows){const byNumber=new Map((previous||[]).map(r=>[r.number,r]));return normalizeEntranceDetails(rows.map(r=>({...byNumber.get(r.number),...r})));}
// Older clients which omit the optional fields must not erase data. Explicit null/empty strings clear fields.

// Derive a common display value only when every stored staircase agrees; no data write.
export function commonBuildingFloors(address){
 const a=address??{};if(a.buildingFloorCount===null)return null;
 if(Number.isSafeInteger(a.buildingFloorCount)&&a.buildingFloorCount>=1&&a.buildingFloorCount<=200)return a.buildingFloorCount;
 const rows=a.entranceDetails;if(!Array.isArray(rows)||!rows.length)return null;
 const n=rows[0]?.floorCount;return Number.isSafeInteger(n)&&n>=1&&n<=200&&rows.every(r=>r.floorCount===n)?n:null;
}
export function territoryEntranceOptions(address,rows){
 const a=address??{},list=Array.isArray(rows)?rows:[];
 const existing=Number.isSafeInteger(a.territoryEntranceNumber)&&a.territoryEntranceNumber>=1&&a.territoryEntranceNumber<=10000?[a.territoryEntranceNumber]:[];
 const legacy=!list.length&&Number.isSafeInteger(a.entrances)&&a.entrances>0?Array.from({length:Math.min(a.entrances,10000)},(_,i)=>i+1):[];
 const free=a.type==="teritorija"||!list.length&&!legacy.length?Array.from({length:10},(_,i)=>i+1):[];
 return [...new Set([...list.map(r=>r.number),...legacy,...free,...existing].filter(n=>Number.isSafeInteger(n)&&n>=1&&n<=10000))].sort((a,b)=>a-b);
}
