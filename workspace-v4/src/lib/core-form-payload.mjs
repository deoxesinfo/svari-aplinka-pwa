const addressKeys=["street","city","type","entrances","entranceDetails","planPhotoIds","status","isPriority","stairwellVisitsPerWeek","territoryVisitsPerWeek","instructions","accessCode","notes","serviceStartedAt","serviceEndedAt","latitude","longitude","gpsLocationConfirmed","gpsReference","gpsProtectionEnabled"],jobKeys=["addressId","type","worker","assignedPersonId","managerId","date","priority","instructions","status","notes"];
function pick(v,keys){if(!v||typeof v!=="object"||Array.isArray(v))throw Error("FORM_INVALID");return Object.fromEntries(keys.filter(k=>Object.hasOwn(v,k)&&v[k]!==undefined).map(k=>[k,v[k]]));}
export function addressPayload(v){return pick(v,addressKeys);}
export function jobPayload(v){return pick(v,jobKeys);}
