// Compatibility check, NOT a migration or write permission. The additive controller
// verifies an exact pinned manifest and backup separately. Keep the 0019 baseline.
export const STAIR_ENTRANCE_SCHEMA_GUARD="EXISTS(SELECT 1 FROM sa_schema_versions WHERE version='0019') AND EXISTS(SELECT 1 FROM pragma_table_info('sa_schedule_rules') WHERE name='stair_entrance_numbers' AND upper(type)='TEXT' AND [notnull]=0 AND pk=0 AND dflt_value IS NULL)";
export async function staircaseSchemaReady(db){
 const row=await db.prepare("SELECT CASE WHEN "+STAIR_ENTRANCE_SCHEMA_GUARD+" THEN 1 ELSE 0 END AS ready").first();
 return row?.ready===1;
}
