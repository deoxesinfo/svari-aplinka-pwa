export type InventoryKind="vehicle"|"supply"|"tool";
export type InventoryItem={id:string;kind:InventoryKind;category_id:string|null;name:string;unit:string;quantity_milli:number;minimum_milli:number|null;location:string;status:"active"|"service"|"inactive";icon:string;visual:"icon"|"photo"|"realistic";details_json:string;revision:number;archived_at:string|null;cover_id?:string|null;};
export type InventoryCategory={id:string;kind:"supply"|"tool";name:string;icon:string};
export type FuelRecord={id:string;vehicle_id:string;vehicle_name?:string;filled_on:string;liters_milli:number;cents:number;odometer:number|null;station:string;note:string};
export type Movement={id:string;delta_milli:number;note:string;created_at:string};
export type InventoryReminder={id:string;revision:number;kind:string;days_before:number|null;target_date:string|null;threshold_milli:number|null;push:number;email:number;enabled:number;accepted:number;};
export type InventoryAssignment={id:string;person_name:string;quantity_milli:number;assigned_at:string;returned_at:string|null;note:string};
export type InventoryList={people:{id:string;name:string}[];items:InventoryItem[];archivedItems:InventoryItem[];categories:InventoryCategory[];fuel:FuelRecord[]};
export type InventoryDetail={item:InventoryItem;movements:Movement[];fuel:FuelRecord[];assignments:InventoryAssignment[];reminders:InventoryReminder[]};
export async function inventoryRequest(org:string,query="",command?:Record<string,unknown>,signal?:AbortSignal){
 const r=await fetch("/api/workspace/inventory"+query,{method:command?"POST":"GET",...(command?{headers:{"content-type":"application/json"},body:JSON.stringify(command)}:{}),credentials:"same-origin",cache:"no-store",redirect:"error",referrerPolicy:"strict-origin",signal:signal??AbortSignal.timeout(20000)});
 const v=await r.json();if(!r.ok||v?.ok!==true||v.organizationId!==org)throw Error(command?.action==="item_delete"&&r.status===409?"Ištrinti negalima: įrašas turi susijusių dokumentų, istoriją ar priminimų, arba jo būsena pasikeitė. Atnaujinkite sąrašą.":v?.code==="INVENTORY_SCHEMA_NOT_READY"?"Inventoriaus duomenų bazė dar neparengta.":"Inventoriaus veiksmas nepatvirtintas ("+r.status+").");return v;
}
export async function loadInventory(org:string,signal?:AbortSignal):Promise<InventoryList>{const v=await inventoryRequest(org,"",undefined,signal);if(!Array.isArray(v.items)||!Array.isArray(v.archivedItems)||!Array.isArray(v.categories)||!Array.isArray(v.fuel)||!Array.isArray(v.people))throw Error("Nepatvirtintas sąrašas");return v;}
export async function loadInventoryDetail(org:string,id:string,signal?:AbortSignal):Promise<InventoryDetail>{const v=await inventoryRequest(org,"?itemId="+encodeURIComponent(id),undefined,signal);if(v.item?.id!==id||!Array.isArray(v.movements)||!Array.isArray(v.fuel)||!Array.isArray(v.assignments)||!Array.isArray(v.reminders))throw Error("Nepatvirtinta kortelė");return v;}
export async function writeInventory(org:string,command:Record<string,unknown>){const v=await inventoryRequest(org,"",command);if(v.id!==command.id)throw Error("Veiksmas nepatvirtintas");}
