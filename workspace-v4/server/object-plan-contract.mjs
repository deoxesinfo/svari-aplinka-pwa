import {mediaId,mediaPrefix} from "./media-environment.mjs";
import {limits} from "../src/lib/photo-format.mjs";
// Separate R2 namespace. Never use job-photo IDs, job tables or the caller's bucket.
export function planOrgPrefix(mode,org){if(!mediaId(org))throw Error("PLAN_SCOPE_INVALID");return mediaPrefix(mode)+org+"/object-plans/";}
export function planPrefix(mode,org,address){
 if(!mediaId(address))throw Error("PLAN_SCOPE_INVALID");
 return planOrgPrefix(mode,org)+address+"/";
}
export function planKeys(mode,org,address,id){
 if(!mediaId(id))throw Error("PLAN_ID_INVALID");
 const p=planPrefix(mode,org,address);
 return {meta:p+"meta/"+id,full:p+"images/"+id+"/full",thumb:p+"images/"+id+"/thumb"};
}
export function parsePlanMetaKey(prefix,key){if(typeof key!=="string"||!key.startsWith(prefix))return null;const p=key.slice(prefix.length).split("/");return p.length===3&&mediaId(p[0])&&p[1]==="meta"&&mediaId(p[2])?{addressId:p[0],id:p[2]}:null;}
const hex=v=>typeof v==="string"&&/^[a-f0-9]{64}$/.test(v);
const stamp=v=>typeof v==="string"&&Number.isFinite(Date.parse(v));
export function parsePlanMeta(id,m){
 if(!mediaId(id)||!m||!["pending","active","trash","purge_pending","deleted"].includes(m.state)||!stamp(m.createdAt))throw Error("PLAN_META_INVALID");
 // Retain only a minimal immutable-ID fence after physical media removal.
 if(m.state==="deleted")return {id,state:"deleted",createdAt:m.createdAt};
 if(!hex(m.fullHash)||!hex(m.thumbHash))throw Error("PLAN_META_INVALID");
 const width=Number(m.width),height=Number(m.height),byteSize=Number(m.byteSize),thumbByteSize=Number(m.thumbByteSize);
 if(![width,height,byteSize,thumbByteSize].every(Number.isSafeInteger)||width<1||height<1||byteSize<1||byteSize>limits.full||thumbByteSize<1||thumbByteSize>limits.thumb)throw Error("PLAN_META_INVALID");
 if(m.state==="trash"&&(!stamp(m.trashedAt)||!["active","pending"].includes(m.previousState)))throw Error("PLAN_META_INVALID");
 return {id,state:m.state,width,height,byteSize,thumbByteSize,createdAt:m.createdAt,fullHash:m.fullHash,thumbHash:m.thumbHash,...(m.trashedAt?{trashedAt:m.trashedAt,previousState:m.previousState}: {})};
}
export function planMeta(row,state=row.state){
 if(state==="deleted")return {state,createdAt:row.createdAt};
 return Object.fromEntries(["width","height","byteSize","thumbByteSize","createdAt","fullHash","thumbHash"].map(k=>[k,String(row[k])]).concat([["state",state]],state==="active"||state==="pending"?[]:row.trashedAt?[["trashedAt",row.trashedAt],["previousState",row.previousState]]:[]));
}
export function planPublic(row){const {fullHash,thumbHash,previousState,...rest}=row;return {...rest,...(row.state==="trash"?{restorable:previousState==="active"}:{})};}
export function planCanTrash(row,now=Date.now()){return row.state==="active"||row.state==="pending"&&now-Date.parse(row.createdAt)>86400000;}
export function planCanPurge(row){return row.state==="trash"||row.state==="purge_pending";}
export function planCanRestore(row){return row.state==="trash"&&row.previousState==="active";}

// A removed address makes its retained active plan visible only in trash.
// The actual R2 metadata is not mutated until an explicit photo purge.
export function retainedPlanTrash(row,removedAt){
 if(!removedAt||!stamp(removedAt)||row.state!=="active")return row;
 return {...row,state:"trash",trashedAt:removedAt,previousState:"active"};
}
export async function planPayloadsRetainable(media,org,address){
 if(!media||!mediaId(org)||!mediaId(address)||typeof media.bucket?.list!=="function")return false;
 const prefix=planPrefix(media.mode,org,address),seen=new Set(),rows=new Map(),images=new Set();let cursor;
 for(let page=0;page<20;page++){
  const q=await media.bucket.list({prefix,limit:500,include:["customMetadata"],...(cursor?{cursor}:{})});
  if(!Array.isArray(q?.objects)||typeof q.truncated!=="boolean")return false;
  for(const o of q.objects){
   if(typeof o.key!=="string"||!o.key.startsWith(prefix)||seen.has(o.key))return false;
   seen.add(o.key);const p=o.key.slice(prefix.length).split("/");
   if(p.length===2&&p[0]==="meta"&&mediaId(p[1])){
    let r;try{r=parsePlanMeta(p[1],o.customMetadata)}catch{return false}
    if(!["active","trash","deleted"].includes(r.state))return false;
    rows.set(r.id,r);
   }else if(p.length===3&&p[0]==="images"&&mediaId(p[1])&&["full","thumb"].includes(p[2]))images.add(p[1]+"/"+p[2]);
   else return false;
  }
  if(!q.truncated){
   for(const [id,r] of rows){
    const full=images.has(id+"/full"),thumb=images.has(id+"/thumb");
    if(r.state==="deleted"&&(full||thumb)||r.state==="active"&&(!full||!thumb)||r.state==="trash"&&r.previousState==="active"&&(!full||!thumb))return false;
   }
   for(const key of images)if(!rows.has(key.split("/")[0]))return false;
   return true;
  }
  if(typeof q.cursor!=="string"||!q.cursor||q.cursor===cursor)return false;cursor=q.cursor;
 }
 return false;
}
