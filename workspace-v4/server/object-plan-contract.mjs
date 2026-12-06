import {mediaId,mediaPrefix} from "./media-environment.mjs";
import {limits} from "../src/lib/photo-format.mjs";
// Separate R2 namespace. Never use job-photo IDs, job tables or the caller's bucket.
export function planPrefix(mode,org,address){
 if(!mediaId(org)||!mediaId(address))throw Error("PLAN_SCOPE_INVALID");
 return mediaPrefix(mode)+org+"/object-plans/"+address+"/";
}
export function planKeys(mode,org,address,id){
 if(!mediaId(id))throw Error("PLAN_ID_INVALID");
 const p=planPrefix(mode,org,address);
 return {meta:p+"meta/"+id,full:p+"images/"+id+"/full",thumb:p+"images/"+id+"/thumb"};
}
const hex=v=>typeof v==="string"&&/^[a-f0-9]{64}$/.test(v);
export function parsePlanMeta(id,m){
 if(!mediaId(id)||!m||!["pending","active","purge_pending","deleted"].includes(m.state)||!hex(m.fullHash)||!hex(m.thumbHash)||typeof m.createdAt!=="string"||!Number.isFinite(Date.parse(m.createdAt)))throw Error("PLAN_META_INVALID");
 const width=Number(m.width),height=Number(m.height),byteSize=Number(m.byteSize),thumbByteSize=Number(m.thumbByteSize);
 if(![width,height,byteSize,thumbByteSize].every(Number.isSafeInteger)||width<1||height<1||byteSize<1||byteSize>limits.full||thumbByteSize<1||thumbByteSize>limits.thumb)throw Error("PLAN_META_INVALID");
 return {id,state:m.state,width,height,byteSize,thumbByteSize,createdAt:m.createdAt,fullHash:m.fullHash,thumbHash:m.thumbHash};
}
export function planMeta(row,state=row.state){
 return Object.fromEntries(["width","height","byteSize","thumbByteSize","createdAt","fullHash","thumbHash"].map(k=>[k,String(row[k])]).concat([["state",state]]));
}
export function planPublic(row){const {fullHash,thumbHash,...rest}=row;return rest;}
export function planCanPurge(row,now=Date.now()){return row.state==="active"||row.state==="purge_pending"||row.state==="pending"&&now-Date.parse(row.createdAt)>86400000;}
