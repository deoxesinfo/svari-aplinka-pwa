// An untrusted draft is only a convenience for an independently authenticated app admin.
// Never grants authority, never sends a request, never stores a credential.
import {normalizeScopes,controlUuid} from "../../server/dc-control-scope-contract.mjs";
const prefix="#/nustatymai/gpt?permissionDraft=";
const keys="adminId,after,before,client,environment,expectedRevision,expiresAt,grantId,id,issuedAt,org,origin,reviewHash,version";
const fail=()=>{throw Error("PERMISSION_DRAFT_INVALID_OR_STALE")};
const canon=v=>JSON.stringify(normalizeScopes(v));
export function readPermissionDraftHash(hash){
 if(typeof hash!=="string"||!hash.startsWith(prefix))return null;
 const encoded=hash.slice(prefix.length);
 if(!encoded||encoded.length>12000||encoded.includes("&"))return "";
 try{return decodeURIComponent(encoded)}catch{return ""}
}
// Fixed same-origin relative destination; never a general return URL.
export function permissionLoginDestination(hash){
 const draft=readPermissionDraftHash(hash);
 return draft?"/"+hash:"/";
}
export function validatePermissionDraft(raw,context){
 if(typeof raw!=="string"||!raw||raw.length>12000||!context)fail();
 let d;try{d=JSON.parse(raw)}catch{fail()}
 if(!d||typeof d!=="object"||Array.isArray(d)||Object.keys(d).sort().join(",")!==keys||d.version!=="sa-owner-draft-v1"||d.client!=="svari-aplinka"||!["preview","production"].includes(d.environment)||d.environment!==context.environment||d.origin!==context.origin||context.role!=="admin"||d.org!==context.org||d.adminId!==context.adminId||![d.id,d.org,d.adminId,d.grantId].every(controlUuid)||!(d.expectedRevision===null||controlUuid(d.expectedRevision))||typeof d.reviewHash!=="string"||!/^[a-f0-9]{64}$/.test(d.reviewHash))fail();
 const issued=Date.parse(d.issuedAt),expires=Date.parse(d.expiresAt),now=context.now;
 if(typeof d.issuedAt!=="string"||typeof d.expiresAt!=="string"||!Number.isFinite(issued)||!Number.isFinite(expires)||!Number.isFinite(now)||expires-issued!==600000||now<issued-60000||now>=expires)fail();
 if(!Array.isArray(context.grants))fail();
 const matches=context.grants.filter(g=>g.grantId===d.grantId);
 if(matches.length!==1||matches[0].revision!==d.expectedRevision||typeof matches[0].actorEmail!=="string"||canon(matches[0].scopes)!==canon(d.before))fail();
 const before=normalizeScopes(d.before),after=normalizeScopes(d.after);
 const diff=[...new Set([...Object.keys(before),...Object.keys(after)])].sort().filter(k=>JSON.stringify(before[k]??null)!==JSON.stringify(after[k]??null)).map(k=>({module:k,before:before[k]??null,after:after[k]??null}));
 if(!diff.length||diff.some(x=>x.after&&typeof x.after==="object"&&(x.after.expiresAt<=Math.floor(now/1000)||x.after.expiresAt>Math.floor(now/1000)+86400)))fail();
 return {id:d.id,grantId:d.grantId,expectedRevision:d.expectedRevision,environment:d.environment,issuedAt:d.issuedAt,expiresAt:d.expiresAt,org:d.org,adminId:d.adminId,actorEmail:matches[0].actorEmail,before,after,diff};
}
