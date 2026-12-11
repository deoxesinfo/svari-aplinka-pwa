import {CONTROL_GROUPS} from "./dc-control-policy.mjs";
import {normalizeScopeValue,scopeLevelAt} from "./dc-temporary-scope.mjs";
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const object=v=>v!==null&&typeof v==="object"&&!Array.isArray(v);
const keys=v=>Object.keys(v).sort().join(",");
export const controlUuid=v=>typeof v==="string"&&uuid.test(v);
export function normalizeScopes(scopes){
 if(!object(scopes)||Object.keys(scopes).length>27)throw Error("CONTROL_SCOPE_INVALID");
 const out={};
 for(const key of Object.keys(scopes).sort()){
  if(key==="personnel"||!Object.hasOwn(CONTROL_GROUPS,key))throw Error("CONTROL_SCOPE_INVALID");
  out[key]=normalizeScopeValue(scopes[key]);
 }
 return out;
}
export function scopeCommand(v){
 if(!object(v)||keys(v)!=="action,confirmation,expectedRevision,grantId,scopes"||v.action!=="replace"||
 v.confirmation!=="PATVIRTINTI GPT MODULIU TEISES"||!controlUuid(v.grantId)||
 !(v.expectedRevision===null||controlUuid(v.expectedRevision)))throw Error("CONTROL_SCOPE_INVALID");
 return {action:v.action,grantId:v.grantId,expectedRevision:v.expectedRevision,scopes:normalizeScopes(v.scopes)};
}
// Optional owner-review metadata cannot confer authority; caller must already be an authenticated admin.
export function scopeReviewCommand(value,context){
 const hasReview=object(value)&&Object.hasOwn(value,"review");
 const {review,...command}=hasReview?value:{...value,review:null},c=scopeCommand(hasReview?command:value);
 for(const v of Object.values(c.scopes))if(typeof v==="object"&&(!Number.isFinite(context?.now)||v.expiresAt>Math.floor(context.now/1000)+86400))throw Error("CONTROL_SCOPE_INVALID");
 if(!hasReview)return c;
 if(!object(review)||keys(review)!=="adminId,environment,expiresAt,id,issuedAt,org"||!controlUuid(review.id)||
 !controlUuid(review.org)||!controlUuid(review.adminId)||review.org!==context?.org||review.adminId!==context?.adminId||
 !["preview","production"].includes(review.environment)||review.environment!==context?.environment||
 typeof review.issuedAt!=="string"||typeof review.expiresAt!=="string")throw Error("CONTROL_SCOPE_INVALID");
 const issued=Date.parse(review.issuedAt),expires=Date.parse(review.expiresAt),now=context?.now;
 if(!Number.isFinite(issued)||!Number.isFinite(expires)||!Number.isFinite(now)||expires-issued!==600000||now<issued-60000||now>=expires)throw Error("CONTROL_SCOPE_INVALID");
 return c;
}
export function scopeReadback(row,grant,module){
 if(!row||!grant||row.grantId!==grant.id||row.organizationId!==grant.organizationId||
 grant.revokedAt!==null||!controlUuid(row.revision))return null;
 const scopes=normalizeScopes(JSON.parse(row.scopesJson));
 const level=scopeLevelAt(scopes[module]);if(!level)return null;
 return {grantId:grant.id,organizationId:grant.organizationId,module,level,revokedAt:null,revision:row.revision};
}
