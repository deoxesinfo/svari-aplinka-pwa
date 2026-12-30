// The client never supplies the authoritative odometer timestamp.
export function vehicleDetailsWithMileageDate(next,previous,now){
 const result={...next};
 // Older installed clients may omit the optional insurer; preserve it on unrelated edits.
 if(previous&&Object.hasOwn(previous,"insuranceProvider")&&!Object.hasOwn(next,"insuranceProvider"))result.insuranceProvider=previous.insuranceProvider;
 // Driver assignment is server-managed; ordinary vehicle edits must not erase it.
 if(previous&&Object.hasOwn(previous,"driverAssignments"))result.driverAssignments=previous.driverAssignments;
 if(next.odometer===null)return result;
 if(!previous||previous.odometer!==next.odometer)result.odometerUpdatedAt=now;
 else if(typeof previous.odometerUpdatedAt==="string"&&Number.isFinite(Date.parse(previous.odometerUpdatedAt)))result.odometerUpdatedAt=previous.odometerUpdatedAt;
 return result;
}
