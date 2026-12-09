// Existing vehicle scope guard is rechecked in the actual mutation. Keep the receipt FK and soft-delete the row.
export function fuelChangeStatement(c,{org,auth,guard},now){
 const values=v=>[v.filledOn,v.litersMilli,v.cents,v.odometer,v.station,v.note];
 const where=" WHERE organization_id=? AND id=? AND vehicle_id=? AND deleted_at IS NULL AND filled_on=? AND liters_milli=? AND cents=? AND odometer IS ? AND station=? AND note=? AND EXISTS(SELECT 1 FROM sa_inventory_items i WHERE i.organization_id=? AND i.id=? AND i.kind='vehicle' AND i.archived_at IS NULL) AND "+guard;
 const args=[org,c.id,c.vehicleId,...values(c.expected),org,c.vehicleId,...auth];
 if(c.action==="fuel_update")return {sql:"UPDATE sa_inventory_fuel SET filled_on=?,liters_milli=?,cents=?,odometer=?,station=?,note=?"+where+" RETURNING id",args:[...values(c),...args]};
 if(c.action==="fuel_delete")return {sql:"UPDATE sa_inventory_fuel SET deleted_at=?"+where+" RETURNING id",args:[now,...args]};
 throw Error("INVENTORY_INVALID");
}
