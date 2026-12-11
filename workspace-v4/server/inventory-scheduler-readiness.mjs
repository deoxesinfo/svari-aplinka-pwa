// The existing migration marker is an INTEGER PRIMARY KEY. Avoid the full
// sqlite_master scan on idle ticks, but retain it before any delivery claim.
export const INVENTORY_MARKER_SQL="SELECT version FROM sa_inventory_schema WHERE version=1";
export const INVENTORY_SCHEMA_SQL="SELECT count(*) AS n FROM sqlite_master WHERE type='table' AND name='sa_inventory_schema'";
export async function inventoryMarkerReady(db){
 try{return (await db.prepare(INVENTORY_MARKER_SQL).first())?.version===1;}
 catch(error){
  // The missing optional extension used to return enabled:false. Do not
  // swallow provider/timeouts or unrelated schema corruption.
  if(/no such table:\s*(?:main\.)?sa_inventory_schema(?:\s*[:;.)]|\s*$)/i.test(String(error?.message??error)))return false;
  throw error;
 }
}
export function inventoryDeliverySchemaGuard(db){
 let result;
 return async()=>{if(!result)result=Promise.resolve().then(async()=> (await db.prepare(INVENTORY_SCHEMA_SQL).first())?.n===1);return result;};
}
