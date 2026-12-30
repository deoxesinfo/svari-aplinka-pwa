import {inventoryIconIds} from "../src/lib/inventory-icon-catalog.mjs";
// Explicit server-side commands; no request-supplied tenant, actor or storage key.
export const inventoryId=v=>typeof v==="string"&&/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(v);
const object=v=>!!v&&typeof v==="object"&&!Array.isArray(v);
const exact=(v,keys)=>object(v)&&Object.keys(v).sort().join(",")===[...keys].sort().join(",");
const text=(v,max,required=false)=>typeof v==="string"&&v.length<=max&&(!required||!!v.trim())&&!/[\x00-\x1f\x7f]/.test(v);
const integer=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
export const inventoryKinds=["vehicle","supply","tool"];
export const inventoryIcons=inventoryIconIds;
export function inventoryDate(v){if(typeof v!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(v)||!Number.isFinite(Date.parse(v))||new Date(v).toISOString().slice(0,10)!==v)return false;return true;}
const optionalDate=v=>v===null||inventoryDate(v);
const nullableId=v=>v===null||inventoryId(v);
function details(v,kind){
 if(kind==="vehicle")return exact(v,["plate","year","fuel","transmission","odometer","responsible","inspection","insurance","oilDate","oilKm","notes",...(Object.hasOwn(v??{},"insuranceProvider")?["insuranceProvider"]:[])])&&(!Object.hasOwn(v??{},"insuranceProvider")||text(v.insuranceProvider,150))&&text(v.plate,20,true)&& (v.year===null||integer(v.year,1900,2100))&&["dyzelinas","benzinas","elektra","hibridas","dujos","kita"].includes(v.fuel)&&["mechanine","automatine","kita"].includes(v.transmission)&&(v.odometer===null||integer(v.odometer,0,99999999))&&text(v.responsible,150)&&optionalDate(v.inspection)&&optionalDate(v.insurance)&&optionalDate(v.oilDate)&&(v.oilKm===null||integer(v.oilKm,0,99999999))&&text(v.notes,2000);
 return exact(v,["supplier","purchaseCents","expiry","condition","maintenance","notes"])&&text(v.supplier,150)&&(v.purchaseCents===null||integer(v.purchaseCents,0,1000000000))&&optionalDate(v.expiry)&&text(v.condition,100)&&optionalDate(v.maintenance)&&text(v.notes,2000);
}
function validFuel(v){return inventoryDate(v.filledOn)&&integer(v.litersMilli,1,1000000000)&&integer(v.cents,0,1000000000)&&(v.odometer===null||integer(v.odometer,0,99999999))&&text(v.station,150)&&text(v.note,500);}
const fuelFields=["filledOn","litersMilli","cents","odometer","station","note"];
export function inventoryCommand(v){
 if(!object(v)||!inventoryId(v.id))throw Error("INVENTORY_INVALID");
 if(v.action==="category_create"&&exact(v,["action","id","kind","name","icon"])&&["supply","tool"].includes(v.kind)&&text(v.name,100,true)&&inventoryIcons.includes(v.icon))return {...v,name:v.name.trim()};
 if(v.action==="item_save"&&exact(v,["action","id","revision","kind","categoryId","name","unit","minimumMilli","location","status","icon","visual","details",...(Object.hasOwn(v,"privateVehicle")?["privateVehicle"]:[])])&&(!Object.hasOwn(v,"privateVehicle")||v.kind==="vehicle"&&v.revision===0&&typeof v.privateVehicle==="boolean")&&integer(v.revision,0,1000000000)&&inventoryKinds.includes(v.kind)&&nullableId(v.categoryId)&&text(v.name,150,true)&&text(v.unit,32,true)&&(v.minimumMilli===null||integer(v.minimumMilli,0,1000000000000))&&text(v.location,150)&&["active","service","inactive"].includes(v.status)&&inventoryIcons.includes(v.icon)&&["icon","photo","realistic"].includes(v.visual)&&details(v.details,v.kind)&&(v.kind!=="vehicle"||v.categoryId===null&&v.unit==="vnt."&&v.minimumMilli===null))return {...v,name:v.name.trim(),unit:v.unit.trim()};
 if(v.action==="vehicle_driver_set"&&exact(v,["action","id","revision","personId"])&&integer(v.revision,1,1000000000)&&(v.personId===null||typeof v.personId==="string"&&/^[A-Za-z0-9_-]{1,128}$/.test(v.personId)))return v;
 if(v.action==="vehicle_privacy"&&exact(v,["action","id","revision","private"])&&integer(v.revision,1,1000000000)&&typeof v.private==="boolean")return v;
 if(v.action==="movement"&&exact(v,["action","id","itemId","deltaMilli","note"])&&inventoryId(v.itemId)&&integer(v.deltaMilli,-1000000000000,1000000000000)&&v.deltaMilli!==0&&text(v.note,500))return v;
 if(v.action==="fuel_create"&&exact(v,["action","id","vehicleId","filledOn","litersMilli","cents","odometer","station","note"])&&inventoryId(v.vehicleId)&&inventoryDate(v.filledOn)&&integer(v.litersMilli,1,1000000000)&&integer(v.cents,0,1000000000)&&(v.odometer===null||integer(v.odometer,0,99999999))&&text(v.station,150)&&text(v.note,500))return v;
 if(["fuel_update","fuel_delete"].includes(v.action)&&exact(v,["action","id","vehicleId","expected",...(v.action==="fuel_update"?fuelFields:["confirmed"])])&&inventoryId(v.vehicleId)&&exact(v.expected,fuelFields)&&validFuel(v.expected)&&(v.action==="fuel_update"?validFuel(v):v.confirmed===true))return v;
 if(v.action==="assignment_create"&&exact(v,["action","id","itemId","personId","quantityMilli","note"])&&inventoryId(v.itemId)&&inventoryId(v.personId)&&integer(v.quantityMilli,1,1000000000000)&&text(v.note,500))return v;
 if(v.action==="assignment_return"&&exact(v,["action","id"]))return v;
 if(["reminder_create","reminder_update"].includes(v.action)&&exact(v,["action","id","itemId","kind","days","date","thresholdMilli","push","email",...(v.action==="reminder_update"?["revision"]:[])])&&(v.action!=="reminder_update"||integer(v.revision,1,1000000000))&&inventoryId(v.itemId)&&["inspection","insurance","oil","expiry","maintenance","low_stock","custom"].includes(v.kind)&&v.push===true&&v.email===false&&(v.kind==="low_stock"?v.days===null&&v.date===null&&integer(v.thresholdMilli,0,1000000000000):[7,14,30].includes(v.days)&&inventoryDate(v.date)&&v.thresholdMilli===null))return v;
 if(v.action==="reminder_disable"&&exact(v,["action","id"]))return v;
 if(["item_archive","item_trash","item_untrash"].includes(v.action)&&exact(v,["action","id","revision"])&&integer(v.revision,1,1000000000))return v;
 if(v.action==="item_restore"&&exact(v,["action","id","revision","status"])&&integer(v.revision,1,1000000000)&&["active","service","inactive"].includes(v.status))return v;
 if(v.action==="item_delete"&&exact(v,["action","id","revision","confirmed"])&&integer(v.revision,1,1000000000)&&v.confirmed===true)return v;
 throw Error("INVENTORY_INVALID");
}
export function inventoryPhotoKey(mode,org,item,id,variant){
 if(!["test","production"].includes(mode)||![org,item,id].every(inventoryId)||!["full","thumb","document"].includes(variant))throw Error("INVENTORY_MEDIA_INVALID");
 return (mode==="test"?"sa-v3-test/":"sa-v3-prod/")+org+"/inventory/"+item+"/"+id+"/"+variant;
}
