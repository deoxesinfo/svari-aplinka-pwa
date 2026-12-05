import {vilniusInstant} from "../src/lib/vilnius-time.mjs";
import {inventoryDate} from "./inventory-contract.mjs";
export const reminderFields=Object.freeze({inspection:"inspection",insurance:"insurance",oil:"oilDate",expiry:"expiry",maintenance:"maintenance"});
export function reminderDue(date,days){
 if(!inventoryDate(date)||![7,14,30].includes(days))throw Error("REMINDER_INVALID");
 return vilniusInstant(new Date(Date.parse(date+"T00:00:00Z")-days*86400000).toISOString().slice(0,10)+"T09:00");
}
export function reminderMatches(item,kind,date){
 if(!item||item.archived_at!==null||item.status==="inactive")return false;
 if(kind==="custom")return true;
 if(kind==="low_stock")return item.kind==="supply"||item.kind==="tool";
 const field=reminderFields[kind];
 return !!field&&(item.kind==="vehicle"?["inspection","insurance","oil"].includes(kind):["expiry","maintenance"].includes(kind))&&JSON.parse(item.details_json)[field]===date;
}
