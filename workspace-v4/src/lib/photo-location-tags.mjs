import {entranceNumbersFor,validEntranceSelection} from "./job-entrances.mjs";
export const validPhotoArea=v=>v==="laiptine"||v==="teritorija";
export const validPhotoEntrance=v=>Number.isSafeInteger(v)&&v>=1&&v<=10000;
export function captureZones(address,job){
 const type=job?.type==="patikrinimas"?address?.type:job?.type;
 const stairs=["laiptine","abu"].includes(type),territory=["teritorija","abu"].includes(type);
 const current=entranceNumbersFor(address);
 return {areas:[...(stairs?["laiptine"]:[]),...(territory?["teritorija"]:[])],entrances:stairs?(validEntranceSelection(job?.entranceNumbers)?job.entranceNumbers.filter(n=>current.includes(n)):current):[]};
}
export function validCaptureLocation(address,job,area,entranceNumber){
 const zones=captureZones(address,job);
 // Older clients may omit a zone. Historical labels are never guessed.
 if(area===undefined)return entranceNumber===undefined&&(job.type!=="abu");
 return zones.areas.includes(area)&&(entranceNumber===undefined||area==="laiptine"&&validPhotoEntrance(entranceNumber)&&zones.entrances.includes(entranceNumber));
}
export function photoLocationLabel(photo){
 return photo?.area==="laiptine"?validPhotoEntrance(photo.entranceNumber)?photo.entranceNumber+" laiptinė":"Laiptinė":photo?.area==="teritorija"?"Teritorija":"";
}
export function photoSelection(zones,previous){
 const area=zones.areas.includes(previous?.area)?previous.area:zones.areas[0];
 const entranceNumber=area==="laiptine"?(zones.entrances.includes(previous?.entranceNumber)?previous.entranceNumber:zones.entrances[0]):undefined;
 const tag=["pries","po","problema"].includes(previous?.tag)?previous.tag:"po";
 return {tag,...(area?{area}:{}),...(entranceNumber!==undefined?{entranceNumber}:{})};
}
export function locationMetadata(area,entranceNumber){
 if(area!==undefined&&!validPhotoArea(area)||entranceNumber!==undefined&&(area!=="laiptine"||!validPhotoEntrance(entranceNumber)))throw Error("MEDIA_AREA_INVALID");
 return {...(area===undefined?{}:{saWorkArea:area}),...(entranceNumber===undefined?{}:{saEntranceNumber:String(entranceNumber)})};
}
export function verifiedLocationMetadata(full,thumb){
 const area=full?.customMetadata?.saWorkArea,n=full?.customMetadata?.saEntranceNumber;
 if(!validPhotoArea(area)||thumb?.customMetadata?.saWorkArea!==area)return {};
 const num=typeof n==="string"&&/^\d+$/.test(n)?Number(n):undefined;
 return {area,...(area==="laiptine"&&validPhotoEntrance(num)&&thumb?.customMetadata?.saEntranceNumber===n?{entranceNumber:num}:{})};
}
