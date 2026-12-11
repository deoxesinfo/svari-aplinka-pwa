// A temporary level is deliberately an object: the legacy string-only guard denies it.
// This module cannot issue a grant or authenticate an owner.
const levels=Object.freeze({read:1,write:2,critical:3});
const maxEpoch=253402300799;
export const MAX_TEMP_MINUTES=1440;
const plain=v=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&(Object.getPrototypeOf(v)===Object.prototype||Object.getPrototypeOf(v)===null);
export function normalizeScopeValue(v){
 if(typeof v==='string'&&Object.hasOwn(levels,v))return v;
 if(!plain(v)||Object.keys(v).sort().join(',')!=='expiresAt,level'||typeof v.level!=='string'||!Object.hasOwn(levels,v.level)||!Number.isSafeInteger(v.expiresAt)||v.expiresAt<1||v.expiresAt>maxEpoch)throw Error('CONTROL_SCOPE_INVALID');
 return {level:v.level,expiresAt:v.expiresAt};
}
export function scopeLevelAt(value,now=Date.now()){
 if(!Number.isFinite(now))return null;
 try{const v=normalizeScopeValue(value);return typeof v==='string'?v:v.expiresAt>Math.floor(now/1000)?v.level:null;}catch{return null;}
}
export function effectiveScopeMap(map,now=Date.now()){
 const result=Object.create(null);
 if(!plain(map))return result;
 for(const [k,v] of Object.entries(map)){const level=scopeLevelAt(v,now);if(level)result[k]=level;}
 return result;
}
export function temporaryScope(level,minutes,now=Date.now()){
 if(typeof level!=='string'||!Object.hasOwn(levels,level)||!Number.isInteger(minutes)||minutes<1||minutes>MAX_TEMP_MINUTES||!Number.isSafeInteger(now)||now<0)throw Error('CONTROL_SCOPE_INVALID');
 return normalizeScopeValue({level,expiresAt:Math.floor(now/1000)+minutes*60});
}
// SQLite evaluates the same integer UTC-second cutoff for every authorization query.
// req.key is the existing server-owned required module key, never a caller SQL expression.
const path="'$.'||req.key";
export const TEMPORARY_SCOPE_LEVEL_SQL="(CASE WHEN json_type(s.scopes_json,"+path+")='text' THEN json_extract(s.scopes_json,"+path+") WHEN json_type(s.scopes_json,"+path+")='object' AND json_type(s.scopes_json,"+path+"||'.level')='text' AND json_type(s.scopes_json,"+path+"||'.expiresAt')='integer' AND (SELECT count(*) FROM json_each(s.scopes_json,"+path+"))=2 AND json_extract(s.scopes_json,"+path+"||'.expiresAt') BETWEEN 1 AND 253402300799 AND json_extract(s.scopes_json,"+path+"||'.expiresAt')>unixepoch('now') THEN json_extract(s.scopes_json,"+path+"||'.level') ELSE NULL END)";
