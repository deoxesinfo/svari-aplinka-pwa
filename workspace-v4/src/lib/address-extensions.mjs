// Optional address JSON extension; legacy shared count/code stays unchanged until explicitly edited.
export const MAX_ENTRANCE_ROWS=100;
export function normalizeEntranceDetails(value){
 if(!Array.isArray(value)||value.length>MAX_ENTRANCE_ROWS)throw Error("ADDRESS_ENTRANCES_INVALID");
 const seen=new Set();
 return value.map(row=>{
  if(!row||typeof row!=="object"||Array.isArray(row)||Object.keys(row).sort().join(",")!=="code,number"||!Number.isInteger(row.number)||row.number<1||row.number>10000||seen.has(row.number)||typeof row.code!=="string"||row.code.length>250||/[\u0000-\u001f\u007f]/.test(row.code))throw Error("ADDRESS_ENTRANCES_INVALID");
  seen.add(row.number);return {number:row.number,code:row.code.trim()};
 });
}
export function normalizePlanPhotoIds(value){
 if(!Array.isArray(value)||value.length>30||new Set(value).size!==value.length||!value.every(id=>typeof id==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)))throw Error("ADDRESS_PLAN_PHOTOS_INVALID");
 return [...value];
}
export function nextEntranceNumber(rows){const used=new Set(rows.map(r=>r.number));for(let n=1;n<=10000;n++)if(!used.has(n))return n;throw Error("ADDRESS_ENTRANCES_INVALID");}
