// The client never supplies the authoritative odometer timestamp.
export function vehicleDetailsWithMileageDate(next,previous,now){
 const result={...next};
 if(next.odometer===null)return result;
 if(!previous||previous.odometer!==next.odometer)result.odometerUpdatedAt=now;
 else if(typeof previous.odometerUpdatedAt==="string"&&Number.isFinite(Date.parse(previous.odometerUpdatedAt)))result.odometerUpdatedAt=previous.odometerUpdatedAt;
 return result;
}
