// Accounting only: never fabricate a job, GPS, photo or completion timestamp.
export const manualWorkKey=({personId,addressId,day,service})=>JSON.stringify([personId,addressId,day,service]);
const validId=s=>typeof s==="string"&&s.length>0&&s.length<=128&&!/[\u0000-\u001f]/.test(s);
export function validManualWorkCommand(c,today){
 if(!c||Object.keys(c).sort().join(",")!=="action,addressId,day,expectedId,month,personId,quantity,reason,service"||c.action!=="manualWork"||!validId(c.personId)||!validId(c.addressId)||!["laiptine","teritorija"].includes(c.service)||typeof c.day!=="string"||!/^20\d{2}-\d{2}-\d{2}$/.test(c.day)||c.day.slice(0,7)!==c.month||c.day>=today||!Number.isFinite(Date.parse(c.day+"T00:00:00Z"))||new Date(c.day+"T00:00:00Z").toISOString().slice(0,10)!==c.day||c.expectedId!==null&&!validId(c.expectedId)||c.quantity!==null&&(!Number.isSafeInteger(c.quantity)||c.quantity<1||c.quantity>10000)||typeof c.reason!=="string"||c.reason.trim().length<5||c.reason.length>500)return false;
 return true;
}
export function latestManualWork(events=[]){
 const latest=new Map();
 for(const event of events){if(!event||!validId(event.id)||!validId(event.personId)||!validId(event.addressId)||typeof event.createdAt!=="string"||!["laiptine","teritorija"].includes(event.service))continue;const key=manualWorkKey(event),prev=latest.get(key);if(!prev||event.createdAt>prev.createdAt||event.createdAt===prev.createdAt&&event.id>prev.id)latest.set(key,event);}
 return latest;
}
