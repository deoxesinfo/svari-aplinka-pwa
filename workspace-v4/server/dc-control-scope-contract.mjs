import {CONTROL_GROUPS} from "./dc-control-policy.mjs";
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const object=v=>v!==null&&typeof v==="object"&&!Array.isArray(v);
const keys=v=>Object.keys(v).sort().join(",");
export const controlUuid=v=>typeof v==="string"&&uuid.test(v);
export function normalizeScopes(scopes){
 if(!object(scopes)||Object.keys(scopes).length>27)throw Error("CONTROL_SCOPE_INVALID");
 const out={};
 for(const key of Object.keys(scopes).sort()){
  if(key==="personnel"||!Object.hasOwn(CONTROL_GROUPS,key)||!["read","write","critical"].includes(scopes[key]))throw Error("CONTROL_SCOPE_INVALID");
  out[key]=scopes[key];
 }
 return out;
}
export function scopeCommand(v){
 if(!object(v)||keys(v)!=="action,confirmation,expectedRevision,grantId,scopes"||v.action!=="replace"||
 v.confirmation!=="PATVIRTINTI GPT MODULIU TEISES"||!controlUuid(v.grantId)||
 !(v.expectedRevision===null||controlUuid(v.expectedRevision)))throw Error("CONTROL_SCOPE_INVALID");
 return {action:v.action,grantId:v.grantId,expectedRevision:v.expectedRevision,scopes:normalizeScopes(v.scopes)};
}
export function scopeReadback(row,grant,module){
 if(!row||!grant||row.grantId!==grant.id||row.organizationId!==grant.organizationId||
 grant.revokedAt!==null||!controlUuid(row.revision))return null;
 const scopes=normalizeScopes(JSON.parse(row.scopesJson));
 if(!Object.hasOwn(scopes,module))return null;
 return {grantId:grant.id,organizationId:grant.organizationId,module,level:scopes[module],revokedAt:null,revision:row.revision};
}
