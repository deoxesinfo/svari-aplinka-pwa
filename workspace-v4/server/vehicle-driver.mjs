const validId=v=>typeof v==="string"&&/^[A-Za-z0-9_-]{1,128}$/.test(v);
export function nextVehicleDriver(details,personId,now){
 if(personId!==null&&!validId(personId)||!Number.isFinite(Date.parse(now)))throw Error("DRIVER_INVALID");
 const rows=details.driverAssignments??[];
 if(!Array.isArray(rows)||rows.length>100||rows.some(r=>!validId(r?.personId)||!Number.isFinite(Date.parse(r.assignedAt))||r.endedAt!==null&&!Number.isFinite(Date.parse(r.endedAt)))||rows.filter(r=>r.endedAt===null).length>1)throw Error("DRIVER_HISTORY_INVALID");
 const active=rows.find(r=>r.endedAt===null);
 if((active?.personId??null)===personId)return {...details,driverAssignments:rows};
 if(personId&&rows.length>=100)throw Error("DRIVER_HISTORY_LIMIT");
 const next=rows.map(r=>r.endedAt===null?{...r,endedAt:now}:r);
 if(personId)next.push({personId,assignedAt:now,endedAt:null});
 return {...details,driverAssignments:next};
}
export function hideDriverAssignments(row){if(row?.kind!=="vehicle")return row;const d=JSON.parse(row.details_json);delete d.driverAssignments;return {...row,details_json:JSON.stringify(d)};}
