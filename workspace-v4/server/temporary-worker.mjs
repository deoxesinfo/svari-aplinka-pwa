import {preparePerson} from "./person-contract.mjs";
// One-off worker creation is only used inside the existing authenticated job transfer transaction.
export function temporaryWorker(input,id,now){
 if(!input||Object.keys(input).sort().join(",")!=="email,firstName,lastName,notes,phone")throw Error("JOB_TEMPORARY_INVALID");
 const namePart=v=>typeof v==="string"&&v.trim().length>0&&v.trim().length<=70;
 if(!namePart(input.firstName)||!namePart(input.lastName)||typeof input.email!=="string"||input.email.length>254||input.email&& !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email))throw Error("JOB_TEMPORARY_INVALID");
 const p=preparePerson({action:"create",data:{name:input.firstName.trim()+" "+input.lastName.trim(),role:"darbuotojas",status:"aktyvus",position:"kita",positionTitle:"Laikinas darbuotojas",phone:input.phone,notes:input.notes}},[],id,now);
 p.data.temporaryWorker=true;p.data.contactEmail=input.email.trim();return p;
}
