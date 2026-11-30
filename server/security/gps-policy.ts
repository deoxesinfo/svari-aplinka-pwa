import {gpsResult,validGpsForCompletion,type GpsRadius,type LocationResult} from "../../src/lib/gps.ts";
import {hasConfirmedPin,type GeoTarget} from "../../src/lib/address-gps.ts";
type Reading={latitude:number;longitude:number;accuracy:number};
const coordinate=(v:unknown,limit:number):v is number=>typeof v==="number"&&Number.isFinite(v)&&Math.abs(v)<=limit;
/** Compute from fresh raw browser coordinates and SERVER-LOADED address and
 * radius, never accept a browser's passed flag, distance or checkedAt.
 * GPS readings themselves are not tamper-proof. No persistence or authorization
 * here; assigned-worker own-photo proof and R2 linkage remain mandatory.
 */
export function evaluateGpsReading(reading:unknown,address:Partial<GeoTarget>,radius:unknown,now:Date):LocationResult|null{
 if(!reading||typeof reading!=="object"||Array.isArray(reading)||!hasConfirmedPin(address)||!(radius===30||radius===50||radius===100)||!Number.isFinite(now.getTime()))return null;
 const r=reading as Partial<Reading>;
 if(!coordinate(r.latitude,90)||!coordinate(r.longitude,180)||typeof r.accuracy!=="number"||!Number.isFinite(r.accuracy)||r.accuracy<=0)return null;
 return gpsResult({latitude:r.latitude,longitude:r.longitude,accuracy:r.accuracy,targetLatitude:address.latitude!,targetLongitude:address.longitude!,radius:radius as GpsRadius},now.toISOString());
}
export function freshGps(result:LocationResult|undefined,address:Partial<GeoTarget>,now:number):boolean{
 return hasConfirmedPin(address)&&validGpsForCompletion(result,address,now);
}
