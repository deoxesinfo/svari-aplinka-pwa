import {scopedQuery} from "./scoped-core-contract.mjs";
import {day} from "./address-job-contract.mjs";
// Bounded operational fields only. Never modify identity, assignments, credentials, GPS, access codes or archival state.
const policies=Object.freeze({jobs:{kind:"jobs",field:"instructions",max:8000},calendar:{kind:"jobs",field:"startTime",max:5},addresses:{kind:"addresses",field:"instructions",max:8000},people:{kind:"people",field:"phone",max:22}});
const tables={jobs:"sa_jobs",addresses:"sa_addresses",people:"sa_people"};
export function scopedEditCommand(v){
 if(!v||typeof v!=="object"||Array.isArray(v)||Object.keys(v).sort().join(",")!=="expectedUpdatedAt,field,id,module,value"||!Object.hasOwn(policies,v.module)||typeof v.id!=="string"||! /^[A-Za-z0-9_-]{1,128}$/.test(v.id)||typeof v.expectedUpdatedAt!=="string"||!Number.isFinite(Date.parse(v.expectedUpdatedAt)))throw Error("SCOPED_EDIT_INVALID");
 const p=policies[v.module];if(v.field!==p.field||typeof v.value!=="string"||v.value.trim().length>p.max||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(v.value))throw Error("SCOPED_EDIT_INVALID");
 const value=v.value.trim();
 if(v.field==="phone"&&value&&(!/^[+()0-9 .-]{6,22}$/.test(value)||value.replace(/\D/g,"").length<6))throw Error("SCOPED_EDIT_INVALID");
 if(v.field==="startTime"&&value&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(value))throw Error("SCOPED_EDIT_INVALID");
 return {...v,value,kind:p.kind};
}
export function scopedEditBatch(principal,cmd,sessionHash,accessSQL,auditId,now,today){
 const c=scopedEditCommand({module:cmd.module,field:cmd.field,id:cmd.id,expectedUpdatedAt:cmd.expectedUpdatedAt,value:cmd.value});
 if(principal?.permissions?.[c.module]!=="edit"||!day(today)||!Number.isFinite(Date.parse(now))||typeof auditId!=="string"||!auditId)throw Error("SCOPED_EDIT_DENIED");
 const org=principal.organization.id,actor=principal.user.id,table=tables[c.kind],subject=c.kind==="people"?"person":c.kind==="addresses"?"address":"job";
 const q=scopedQuery(principal,{kind:c.kind,module:c.module,after:null,id:c.id},sessionHash,accessSQL,today,"edit");
 const stamp=new Date(Math.max(Date.parse(now),Date.parse(c.expectedUpdatedAt)+1)).toISOString();
 const gate="EXISTS(SELECT 1 FROM ("+q.sql+") scoped_target WHERE scoped_target.id=? AND scoped_target.updated_at=?"+(c.kind==="jobs"?" AND scoped_target.status='laukia'":"")+")";
 const auditArgs=[auditId,org,actor,subject+".scoped_edit",subject,c.id];
 const auditExists="EXISTS(SELECT 1 FROM sa_activity_log l WHERE l.id=? AND l.organization_id=? AND l.actor_id=? AND l.subject_id=? AND l.subject_type=?)",proof=[auditId,org,actor,c.id,subject];
 // Only an exact approved field is interpolated; values and identifiers are bound.
 const write="UPDATE "+table+" SET data_json=json_set(data_json,?,?),updated_at=? WHERE organization_id=? AND id=? AND updated_at=? AND "+auditExists;
 return {stamp,statements:[
  {sql:"INSERT INTO sa_activity_log(id,organization_id,actor_id,action,subject_type,subject_id,details_json) SELECT ?,?,?,?,?,?,'{}' WHERE "+gate,args:[...auditArgs,...q.args,c.id,c.expectedUpdatedAt]},
  {sql:write,args:["$."+c.field,c.value,stamp,org,c.id,c.expectedUpdatedAt,...proof]},
  {sql:"SELECT * FROM ("+q.sql+")",args:q.args}
 ]};
}
