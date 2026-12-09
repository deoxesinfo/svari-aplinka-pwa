export const DRIVER_CATEGORIES=Object.freeze(["AM","A1","A2","A","B1","B","BE","C1","C1E","C","CE","D1","D1E","D","DE","T"]);
export function driverDate(v){if(typeof v!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(v)||!Number.isFinite(Date.parse(v)))return false;return new Date(v).toISOString().slice(0,10)===v;}
export function driverStatus(record,today){
 if(!record?.expiresOn&&!record?.categories?.length)return "not_recorded";
 if(!record.expiresOn||!record.categories?.length)return "incomplete";
 if(record.expiresOn<today)return "expired";
 if(!record.checkedAt)return "unverified";
 return Math.round((Date.parse(record.expiresOn)-Date.parse(today))/86400000)<=30?"expiring":"checked";
}
export function driverAssignments(item){try{const a=JSON.parse(item.details_json).driverAssignments;return Array.isArray(a)?a.filter(x=>typeof x.personId==="string"&&typeof x.assignedAt==="string"&&(x.endedAt===null||typeof x.endedAt==="string")):[];}catch{return [];}}
