// Pure policy: browser coordinates are device claims, not tamper-proof location attestation.
function validPoint(v){return v&&typeof v.latitude==="number"&&typeof v.longitude==="number"&&Number.isFinite(v.latitude)&&Number.isFinite(v.longitude)&&Math.abs(v.latitude)<=90&&Math.abs(v.longitude)<=180;}
function validateTarget(address,job){
 if(!address||address.deletedAt||address.archivedAt||["sustabdytas","nebeaptarnaujamas"].includes(address.status))throw Error("PHOTO_ADDRESS_UNAVAILABLE");
 if(!job||job.addressId!==address.id||job.archivedAt||job.deletedAt)throw Error("PHOTO_JOB_UNAVAILABLE");
}
export function distanceMeters(a,b){const r=x=>x*Math.PI/180,dl=r(b.latitude-a.latitude),dn=r(b.longitude-a.longitude);const h=Math.min(1,Math.max(0,Math.sin(dl/2)**2+Math.cos(r(a.latitude))*Math.cos(r(b.latitude))*Math.sin(dn/2)**2));return 2*6371000*Math.asin(Math.sqrt(h));}
export function checkPosition(address,job,role,position,overrideReason,now,action="upload"){
 validateTarget(address,job);
 if(!["admin","manager","worker"].includes(role)||!["verify","upload","complete"].includes(action)||!Number.isFinite(Date.parse(now)))throw Error("PHOTO_COMMAND_INVALID");
 const required=Boolean(address.gpsProtectionEnabled||job.gpsRequired||role==="worker"),radius=job.gpsRadiusMeters??50;
 if(![30,50,100].includes(radius))throw Error("GPS_RADIUS_INVALID");
 if(overrideReason!==undefined&&overrideReason!==null&&overrideReason!==""){
  if(role!=="admin"||action!=="upload")throw Error("GPS_OVERRIDE_DENIED");
  if(typeof overrideReason!=="string"||overrideReason.trim().length<15||overrideReason.trim().length>240)throw Error("GPS_OVERRIDE_REASON_REQUIRED");
 }
 if(!required&&action!=="verify"&&position==null&&!overrideReason)return {mode:"none",verifiedAt:now};
 const reference=[address.street,address.city].map(v=>typeof v==="string"?v.trim().toLocaleLowerCase("lt-LT").replace(/\s+/g," "):"").join("|");
 if(address.gpsLocationConfirmed!==true||!validPoint(address)||!address.street?.trim()||!address.city?.trim()||address.gpsReference!==reference)throw Error("GPS_OBJECT_PIN_REQUIRED");
 if(overrideReason)return {mode:"admin_override",radius,reason:overrideReason.trim(),verifiedAt:now};
 if(!validPoint(position)||typeof position.accuracy!=="number"||!Number.isFinite(position.accuracy)||position.accuracy<=0)throw Error("GPS_POSITION_INVALID");
 const actual=distanceMeters(position,address);
 if(position.accuracy>Math.min(50,radius))throw Error("GPS_ACCURACY_LOW");
 if(actual>radius)throw Error("GPS_OUTSIDE_RADIUS");
 // Store derived proof only, never raw device coordinates. Server time, not client time.
 return {mode:"gps_live",radius,distanceMeters:Math.round(actual*100)/100,accuracyMeters:position.accuracy,verifiedAt:now};
}
export function completionEvidence({actor,job,address,position,photos,now}){
 if(!actor||!["worker","admin","manager"].includes(actor.role)||!actor.userId||!Array.isArray(photos))throw Error("COMPLETE_DENIED");
 if(job?.status!=="laukia")throw Error("JOB_STATE_INVALID");
 const proof=checkPosition(address,job,actor.role,position,undefined,now,"complete");
 if(actor.role==="worker"){
  if(!photos.some(p=>p.jobId===job.id&&p.addressId===address.id&&p.uploadedBy===actor.userId&&!p.trashedAt&&!p.purgedAt&&p.state==="committed"&&p.proofMode==="gps_live"&&p.addressRevision===address.updatedAt&&p.jobRevision===job.updatedAt))throw Error("JOB_OWN_PHOTO_REQUIRED");
 }
 return proof;
}
