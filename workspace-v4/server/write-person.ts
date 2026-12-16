import {matchesCoreSession} from "../src/lib/core-session-fence.mjs";
import {dispatch} from "../../server/sa-v4-auth.ts";
import {json,cookieValue,sha256} from "../../server/sa-v3-access.ts";
import {CURRENT_ACCESS_SQL} from "../../server/sa-v3-current-access.ts";
import {configuredAuthOrigin,sameOriginPost} from "../../server/security/request-origin.ts";
import {rowOf} from "./core-contract.mjs";
import {targetRow} from "./core-target.mjs";
import {preparePerson,linkedProfileEditAllowed,linkedDeparture,linkedRehire} from "./person-contract.mjs";
import {lifecycleGuard,personLifecycleStatements} from "./person-lifecycle-sql.mjs";
import {personNameSyncStatement} from "./person-name-sync.mjs";
import {driverDocumentKey,purgeDriverDocument} from "./driver-document.mjs";
import {avatarKey,avatarContext,writeAvatarObject} from "./person-avatar.mjs";
import {corePreviewAllowed,coreProductionAllowed} from "./core-preview-guard.ts";
import {staffPreviewEnabled} from "./staff-preview-guard.ts";
import {applicationPersonnelAction} from "../src/lib/application-access.mjs";
import {applicationPersonActorSQL} from "./application-write-contract.mjs";
import {applicationProjection} from "./application-projection.mjs";
// Staged only. No Pages route. Linked profiles are gated until assignment/account lifecycle is ready.
const authGuard="EXISTS(SELECT 1 FROM ("+CURRENT_ACCESS_SQL+") actor WHERE actor.userId=? AND actor.organizationId=? AND actor.role='admin')";
const duplicateGuard="NOT EXISTS(SELECT 1 FROM sa_people peer WHERE peer.organization_id=? AND peer.deleted_at IS NULL AND peer.id<>? AND (json_extract(peer.data_json,'$.normalizedName')=? OR lower(trim(json_extract(peer.data_json,'$.name')))=lower(?) OR (?<>'' AND json_extract(peer.data_json,'$.employeeCode')=?)))";
const workRelations=[
 ["PERSON_LINKED_ADDRESSES","sa_address_assignments"],
 ["PERSON_LINKED_JOBS","sa_job_account_assignments"],
 ["PERSON_LINKED_SCHEDULES","sa_work_schedules"],
 ["PERSON_LINKED_RULES","sa_schedule_rules"]
].map(([code,t])=>({code,sql:"NOT EXISTS(SELECT 1 FROM "+t+" rel WHERE rel.organization_id=p.organization_id AND rel.person_id=p.id)"}));
workRelations.push({code:"PERSON_LINKED_MANAGER_JOBS",sql:"NOT EXISTS(SELECT 1 FROM sa_jobs j WHERE j.organization_id=p.organization_id AND json_extract(j.data_json,'$.managerId')=p.id)"});
// Account-only presence is not an assignment; actual user-scoped work relations remain protected.
workRelations.push({code:"PERSON_LINKED_ACCOUNT_ADDRESSES",sql:"NOT EXISTS(SELECT 1 FROM sa_person_accounts pa JOIN sa_address_account_access a ON a.organization_id=pa.organization_id AND a.user_id=pa.user_id WHERE pa.organization_id=p.organization_id AND pa.person_id=p.id)"});
workRelations.push({code:"PERSON_LINKED_ACCOUNT_JOBS",sql:"NOT EXISTS(SELECT 1 FROM sa_person_accounts pa JOIN sa_job_account_assignments a ON a.organization_id=pa.organization_id AND (a.user_id=pa.user_id OR a.manager_user_id=pa.user_id) WHERE pa.organization_id=p.organization_id AND pa.person_id=p.id)"});
const workGuard=workRelations.map(x=>x.sql).join(" AND ");
const accountGuard="NOT EXISTS(SELECT 1 FROM sa_person_accounts rel WHERE rel.organization_id=p.organization_id AND rel.person_id=p.id)";
const linkedGuard=accountGuard+" AND "+workGuard;
const personPurgeGuard=workGuard+" AND "+lifecycleGuard+" AND NOT EXISTS(SELECT 1 FROM sa_inventory_assignments i WHERE i.organization_id=p.organization_id AND i.person_id=p.id)";
const activeWorkRelations=[
 {code:"PERSON_LINKED_ADDRESSES",sql:"NOT EXISTS(SELECT 1 FROM sa_address_assignments rel JOIN sa_addresses d ON d.organization_id=rel.organization_id AND d.id=rel.address_id WHERE rel.organization_id=p.organization_id AND rel.person_id=p.id AND d.archived_at IS NULL AND d.deleted_at IS NULL AND d.status NOT IN('sustabdytas','nebeaptarnaujamas'))"},
 {code:"PERSON_LINKED_JOBS",sql:"NOT EXISTS(SELECT 1 FROM sa_job_account_assignments rel JOIN sa_jobs j ON j.organization_id=rel.organization_id AND j.id=rel.job_id WHERE rel.organization_id=p.organization_id AND rel.person_id=p.id AND j.status='laukia' AND j.archived_at IS NULL AND j.deleted_at IS NULL)"},
 {code:"PERSON_LINKED_RULES",sql:"NOT EXISTS(SELECT 1 FROM sa_schedule_rules rel WHERE rel.organization_id=p.organization_id AND rel.person_id=p.id AND rel.active=1)"},
 {code:"PERSON_LINKED_MANAGER_JOBS",sql:"NOT EXISTS(SELECT 1 FROM sa_jobs j WHERE j.organization_id=p.organization_id AND json_extract(j.data_json,'$.managerId')=p.id AND j.status='laukia' AND j.archived_at IS NULL AND j.deleted_at IS NULL)"},
 ...workRelations.filter(r=>r.code==="PERSON_LINKED_ACCOUNT_ADDRESSES")
];
const departureGuard="EXISTS(SELECT 1 FROM sa_people p WHERE p.organization_id=? AND p.id=? AND p.updated_at=? AND p.deleted_at IS NULL AND p.status=? AND "+activeWorkRelations.map(x=>x.sql).join(" AND ")+" AND "+lifecycleGuard+")";
async function conflictReason(db,org,person,departure){
 if(!person)return "PERSON_CONFLICT";
 const checks=[...(departure?activeWorkRelations:workRelations),{code:"PERSON_ACCOUNT_LINK_INVALID",sql:lifecycleGuard},...(!departure?[{code:"PERSON_LINKED_ACCOUNT",sql:accountGuard}]:[])];
 const row=await db.prepare("SELECT p.updated_at,"+checks.map((x,i)=>"(NOT ("+x.sql+")) AS b"+i).join(",")+" FROM sa_people p WHERE p.organization_id=? AND p.id=? AND p.deleted_at IS NULL").bind(org,person.id).first();
 if(!row||row.updated_at!==person.updatedAt)return "PERSON_CONFLICT";
 return checks.find((x,i)=>row["b"+i]===1)?.code||"PERSON_CONFLICT";
}
const existingGuard="EXISTS(SELECT 1 FROM sa_people p WHERE p.organization_id=? AND p.id=? AND p.updated_at=? AND p.deleted_at IS NULL AND (?=1 OR ("+linkedGuard+")))";
const auditInsert="INSERT INTO sa_activity_log(id,organization_id,actor_id,action,subject_type,subject_id,details_json) SELECT ?,?,?,?,'person',?,'{}' WHERE ";
const auditExists="EXISTS(SELECT 1 FROM sa_activity_log a WHERE a.id=? AND a.organization_id=? AND a.subject_type='person' AND a.subject_id=?)";
export const PERSON_SQL={
 createAudit:auditInsert+authGuard+" AND NOT EXISTS(SELECT 1 FROM sa_people WHERE id=?) AND "+duplicateGuard,
 updateAudit:auditInsert+authGuard+" AND "+existingGuard+" AND "+duplicateGuard,
 departureAudit:auditInsert+authGuard+" AND "+departureGuard+" AND "+duplicateGuard,
 purgeAudit:auditInsert+authGuard+" AND EXISTS(SELECT 1 FROM sa_people p WHERE p.organization_id=? AND p.id=? AND p.updated_at=? AND p.deleted_at IS NOT NULL AND json_type(p.data_json,'$._trashAt')='text' AND p.status='nebedirba' AND "+lifecycleGuard+")",
 purge:"UPDATE sa_people SET deleted_at=?,updated_at=?,data_json=json_remove(data_json,'$._trashAt') WHERE organization_id=? AND id=? AND updated_at=? AND status='nebedirba' AND deleted_at IS NOT NULL AND json_type(data_json,'$._trashAt')='text' AND "+auditExists,
 create:"INSERT INTO sa_people(id,organization_id,data_json,status,updated_at) SELECT ?,?,?,?,? WHERE "+auditExists,
 update:"UPDATE sa_people SET data_json=?,status=?,updated_at=? WHERE organization_id=? AND id=? AND updated_at=? AND deleted_at IS NULL AND "+auditExists,
 readback:"SELECT id,data_json,status,updated_at,deleted_at FROM sa_people WHERE organization_id=? AND id=? AND updated_at=? AND "+auditExists
};
async function readCommand(request){
 if(request.headers.get("content-type")?.split(";")[0].trim().toLowerCase()!=="application/json"||!request.body)throw Error("PERSON_COMMAND_INVALID");
 const reader=request.body.getReader(),buffer=new Uint8Array(16384);let offset=0;
 try{for(;;){const {done,value}=await reader.read();if(done)break;if(offset+value.length>buffer.length){await reader.cancel();throw Error("PERSON_COMMAND_INVALID");}buffer.set(value,offset);offset+=value.length;}
 return JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(buffer.subarray(0,offset)));
 }catch{throw Error("PERSON_COMMAND_INVALID");}finally{reader.releaseLock();}
}
export async function writePerson(ctx){
 const request=ctx.request,env=ctx.env;
 const u=new URL(request.url);if(!(request.method==="POST"&&!u.search||request.method==="GET"&&u.search==="?trash=1"))return json(405,{ok:false,code:"METHOD_NOT_ALLOWED"});
 if(!configuredAuthOrigin(request,env.SA_V4_ORIGIN)||request.method==="POST"&&!sameOriginPost(request))return json(403,{ok:false,code:"ORIGIN_DENIED"});
 const token=cookieValue(request);if(!token)return json(401,{ok:false,code:"LOGIN_REQUIRED"});
 const access=await dispatch({...ctx,request:new Request(request.url,{method:"GET",headers:{cookie:request.headers.get("cookie")||""}})},"access");
 if(access.status!==200)return access;
 const principal=await access.json();
 if(!matchesCoreSession(request,principal))return json(403,{ok:false,code:"CORE_SESSION_CHANGED"});
 if(principal.ok!==true||!applicationPersonnelAction(principal,"update")||principal.role!=="admin"&&!staffPreviewEnabled(ctx)||typeof principal.organization?.id!=="string"||typeof principal.user?.id!=="string")return json(403,{ok:false,code:"PERSON_ACCESS_DENIED"});
 const privateAdmin=principal.role==="admin",operationalGuard=privateAdmin?authGuard:applicationPersonActorSQL(CURRENT_ACCESS_SQL),operationalSQL=s=>privateAdmin?s:s.replace(authGuard,operationalGuard);
 if(request.method==="GET"){
  if(!privateAdmin)return json(403,{ok:false,code:"PERSON_ACCESS_DENIED"});
  try{const q=await env.SA_DB.prepare("SELECT id,json_extract(data_json,'$.name') AS title,updated_at AS updatedAt,deleted_at AS trashedAt,json_extract(data_json,'$._purgePending') AS purgePending FROM sa_people WHERE organization_id=? AND deleted_at IS NOT NULL AND json_type(data_json,'$._trashAt')='text' AND "+authGuard+" ORDER BY deleted_at DESC,id LIMIT 1001").bind(principal.organization.id,await sha256(token),principal.user.id,principal.organization.id).all();if(q.success!==true||!Array.isArray(q.results)||q.results.length>1000)throw Error("PERSON_READ_UNCONFIRMED");return json(200,{ok:true,organizationId:principal.organization.id,items:q.results});}catch{return json(503,{ok:false,code:"PERSON_READ_UNCONFIRMED"});}
 }
 let command;
 try{command=await readCommand(request);}catch{return json(400,{ok:false,code:"PERSON_COMMAND_INVALID"});}
 if(!applicationPersonnelAction(principal,command?.action))return json(403,{ok:false,code:"PERSON_ACCESS_DENIED"});
 const org=principal.organization.id,actor=principal.user.id,db=env.SA_DB;
 try{
  if(command?.action==="createBatch"){
   if(Object.keys(command).sort().join(",")!=="action,rows"||!Array.isArray(command.rows)||!command.rows.length||command.rows.length>100)return json(400,{ok:false,code:"PERSON_COMMAND_INVALID"});
   let plans;
   try{const now=new Date().toISOString();plans=command.rows.map(data=>preparePerson({action:"create",data:privateAdmin?data:{...data,notes:"",homeAddress:"",homeCity:"",homeCityOther:""}},[],crypto.randomUUID(),now));if(new Set(plans.map(p=>p.data.normalizedName)).size!==plans.length)throw Error("PERSON_DUPLICATE_NAME");const codes=plans.map(p=>p.data.employeeCode).filter(Boolean);if(new Set(codes).size!==codes.length)throw Error("PERSON_DUPLICATE_CODE");}
   catch(e){const code=e instanceof Error?e.message:"PERSON_COMMAND_INVALID";return json(400,{ok:false,code:code.startsWith("PERSON_")?code:"PERSON_COMMAND_INVALID"});}
   const packed=JSON.stringify(plans.map(p=>({...p,auditId:crypto.randomUUID()}))),auth=[await sha256(token),actor,org];
   // One D1 transaction. All candidates must be absent in this tenant, including recoverable trash.
   // No caller-supplied org, SQL, account, password or user IDs.
   const audit=db.prepare("INSERT INTO sa_activity_log(id,organization_id,actor_id,action,subject_type,subject_id,details_json) SELECT json_extract(j.value,'$.auditId'),?,?,'person.create','person',json_extract(j.value,'$.id'),'{}' FROM json_each(?) j WHERE "+operationalGuard+" AND NOT EXISTS(SELECT 1 FROM sa_people p JOIN json_each(?) c ON (p.id=json_extract(c.value,'$.id') OR p.organization_id=? AND (json_extract(p.data_json,'$.normalizedName')=json_extract(c.value,'$.data.normalizedName') OR lower(trim(json_extract(p.data_json,'$.name')))=lower(trim(json_extract(c.value,'$.data.name'))) OR (json_extract(c.value,'$.data.employeeCode')<>'' AND json_extract(p.data_json,'$.employeeCode')=json_extract(c.value,'$.data.employeeCode')))))").bind(org,actor,packed,...auth,packed,org);
   const write=db.prepare("INSERT INTO sa_people(id,organization_id,data_json,status,updated_at) SELECT json_extract(j.value,'$.id'),?,json_extract(j.value,'$.data'),json_extract(j.value,'$.status'),json_extract(j.value,'$.updatedAt') FROM json_each(?) j WHERE EXISTS(SELECT 1 FROM sa_activity_log a WHERE a.id=json_extract(j.value,'$.auditId') AND a.organization_id=? AND a.actor_id=? AND a.subject_type='person' AND a.subject_id=json_extract(j.value,'$.id') AND a.action='person.create')").bind(org,packed,org,actor);
   const read=db.prepare("SELECT p.id,p.data_json,p.status,p.updated_at,p.deleted_at FROM sa_people p JOIN json_each(?) j ON p.id=json_extract(j.value,'$.id') AND p.updated_at=json_extract(j.value,'$.updatedAt') WHERE p.organization_id=? AND p.deleted_at IS NULL").bind(packed,org);
   const out=await db.batch([audit,write,read]);if(!Array.isArray(out)||out.length!==3||out.some(r=>r.success!==true))throw Error("PERSON_WRITE_UNCONFIRMED");
   if(out[0].meta?.changes===0&&out[1].meta?.changes===0)return json(409,{ok:false,code:"PERSON_DUPLICATE_OR_CONFLICT"});
   if(out[0].meta?.changes!==plans.length||out[1].meta?.changes!==plans.length||out[2].results?.length!==plans.length)throw Error("PERSON_WRITE_UNCONFIRMED");
   const saved=new Map(out[2].results.map(row=>[row.id,row]));if(plans.some(p=>!saved.has(p.id)))throw Error("PERSON_WRITE_UNCONFIRMED");
   return json(201,{ok:true,people:plans.map(p=>{const row=rowOf("people",saved.get(p.id));return privateAdmin?row:applicationProjection("people",row,principal,"people");})});
  }
  if(["trash","restoreTrash"].includes(command?.action)){
   if(Object.keys(command).sort().join(",")!=="action,expectedUpdatedAt,id"||typeof command.id!=="string"||!command.id||command.id.length>128||!Number.isFinite(Date.parse(command.expectedUpdatedAt)))return json(400,{ok:false,code:"PERSON_COMMAND_INVALID"});
   const deleting=command.action==="trash",now=new Date(Math.max(Date.now(),Date.parse(command.expectedUpdatedAt)+1)).toISOString(),auditId=crypto.randomUUID(),auth=[await sha256(token),actor,org],state=deleting?"deleted_at IS NULL AND json_type(data_json,'$._trashAt') IS NULL":"deleted_at IS NOT NULL AND json_type(data_json,'$._trashAt')='text' AND json_extract(data_json,'$._purgePending') IS NULL";
   const a=db.prepare(auditInsert+authGuard+" AND EXISTS(SELECT 1 FROM sa_people WHERE organization_id=? AND id=? AND updated_at=? AND status='nebedirba' AND "+state+")").bind(auditId,org,actor,"person."+command.action,command.id,...auth,org,command.id,command.expectedUpdatedAt);
   const w=db.prepare("UPDATE sa_people SET deleted_at=?,updated_at=?,data_json="+(deleting?"json_set(data_json,'$._trashAt',?)":"json_remove(data_json,'$._trashAt')")+" WHERE organization_id=? AND id=? AND updated_at=? AND status='nebedirba' AND "+state+" AND "+auditExists+" RETURNING id").bind(deleting?now:null,now,...(deleting?[now]:[]),org,command.id,command.expectedUpdatedAt,auditId,org,command.id);
   const out=await db.batch([a,w]);if(!Array.isArray(out)||out.length!==2||out.some(r=>r.success!==true))throw Error("PERSON_WRITE_UNCONFIRMED");if(out[0].meta?.changes===0&&out[1].meta?.changes===0)return json(409,{ok:false,code:"PERSON_CONFLICT"});if(out[0].meta?.changes!==1||out[1].results?.[0]?.id!==command.id)throw Error("PERSON_WRITE_UNCONFIRMED");return json(200,{ok:true,id:command.id});
  }
  // The transaction duplicate guard checks the entire tenant, not a capped client snapshot.
  const previous=command?.action==="purge"&&typeof command.id==="string"?(await (async()=>{const r=await db.prepare("SELECT id,data_json,status,updated_at,deleted_at FROM sa_people WHERE organization_id=? AND id=? AND status='nebedirba' AND (deleted_at IS NULL OR json_type(data_json,'$._trashAt')='text')").bind(org,command.id).first();return r?rowOf("people",r):null})()):command?.action!=="create"?await targetRow(db,"people",org,command?.id):null;
  if(!privateAdmin&&command?.action==="update"&&previous){
   if(!command.data||typeof command.data!=="object"||Array.isArray(command.data)||command.data.role!==previous.role||command.data.status!==previous.status)return json(403,{ok:false,code:"PERSON_LIFECYCLE_ADMIN_REQUIRED"});
   // Preserve private fields the shared view deliberately did not deliver.
   command={...command,data:{...command.data,notes:previous.notes??"",homeAddress:previous.homeAddress??"",homeCity:previous.homeCity??"",homeCityOther:previous.homeCityOther??""}};
  }else if(!privateAdmin&&command?.action==="create"){if(!command.data||typeof command.data!=="object"||Array.isArray(command.data))return json(400,{ok:false,code:"PERSON_COMMAND_INVALID"});command={...command,data:{...command.data,notes:"",homeAddress:"",homeCity:"",homeCityOther:""}};}
  const people=previous?[previous]:[];
  let p;
  try{p=preparePerson(command,people,crypto.randomUUID(),new Date().toISOString());}
  catch(e){const code=e instanceof Error?e.message:"PERSON_COMMAND_INVALID";return json(["PERSON_CONFLICT","PERSON_DUPLICATE_NAME","PERSON_DUPLICATE_CODE"].includes(code)?409:400,{ok:false,code:code.startsWith("PERSON_")?code:"PERSON_COMMAND_INVALID"});}
  if(p.action==="purge"){
   const auth=[await sha256(token),actor,org],target="p.organization_id=? AND p.id=? AND p.updated_at=? AND (p.deleted_at IS NULL OR json_type(p.data_json,'$._trashAt')='text') AND p.status='nebedirba' AND "+personPurgeGuard+" AND "+authGuard,args=[org,p.id,p.expectedUpdatedAt,...auth];
   // Before touching R2, prevent restoration and require that no linked work or inventory references remain.
   const media=avatarContext(env,corePreviewAllowed(request,env),coreProductionAllowed(request,env));if(!media)return json(503,{ok:false,code:"PERSON_PURGE_MEDIA_DISABLED"});
   const claim=await db.prepare("UPDATE sa_people AS p SET deleted_at=coalesce(deleted_at,strftime('%Y-%m-%dT%H:%M:%fZ','now')),data_json=json_set(data_json,'$._purgePending',1,'$._trashAt',coalesce(json_extract(data_json,'$._trashAt'),strftime('%Y-%m-%dT%H:%M:%fZ','now'))) WHERE "+target+" RETURNING id").bind(...args).first();
   if(claim?.id!==p.id)return json(409,{ok:false,code:"PERSON_CONFLICT_OR_LINKED"});
   const locked=target+" AND p.deleted_at IS NOT NULL AND json_extract(p.data_json,'$._purgePending')=1",authorized=async()=>!!await db.prepare("SELECT p.id FROM sa_people p WHERE "+locked).bind(...args).first();
   const hash=async b=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",b))).map(n=>n.toString(16).padStart(2,"0")).join("");
   await purgeDriverDocument(media.bucket,driverDocumentKey(media.mode,org,p.id),authorized);
   await writeAvatarObject({bucket:media.bucket,key:avatarKey(media.mode,org,p.id),input:{action:"purgePerson",bytes:new Uint8Array(0)},hash,authorized});
   const auditId=crypto.randomUUID(),audit=[auditId,org,p.id];
   const statement=db.prepare(auditInsert+authGuard+" AND EXISTS(SELECT 1 FROM sa_people p WHERE "+locked+")").bind(auditId,org,actor,"person.purge",p.id,...auth,...args);
   const lifecycle=personLifecycleStatements("purge",{org,person:p.id,actor,now:p.updatedAt,auditId});
   const remove=db.prepare("DELETE FROM sa_people WHERE organization_id=? AND id=? AND updated_at=? AND deleted_at IS NOT NULL AND json_extract(data_json,'$._purgePending')=1 AND "+auditExists+" RETURNING id").bind(org,p.id,p.expectedUpdatedAt,...audit);
   const out=await db.batch([statement,...lifecycle.map(s=>db.prepare(s.sql).bind(...s.args)),remove]);
   if(!Array.isArray(out)||out.length!==2+lifecycle.length||out.some(r=>r.success!==true))throw Error("PERSON_WRITE_UNCONFIRMED");
   if(out[0].meta?.changes===0&&out.slice(1).every(r=>r.meta?.changes===0))return json(409,{ok:false,code:"PERSON_CONFLICT_OR_LINKED"});
   if(out[0].meta?.changes!==1||out.at(-1).results?.[0]?.id!==p.id)throw Error("PERSON_WRITE_UNCONFIRMED");
   return json(200,{ok:true,id:p.id,removed:true});
  }
  const auditId=crypto.randomUUID(),creating=p.action==="create",departure=linkedDeparture(previous,p),rehire=linkedRehire(previous,p),serialized=JSON.stringify(p.data),auth=[await sha256(token),actor,org];
  const duplicate=[org,p.id,p.data.normalizedName,p.data.name,p.data.employeeCode,p.data.employeeCode],audit=[auditId,org,p.id];
  const statement=departure||rehire?db.prepare(PERSON_SQL.departureAudit).bind(auditId,org,actor,departure?"person.lifecycle.archive":"person.lifecycle.rehire",p.id,...auth,org,p.id,p.expectedUpdatedAt,previous.status,...duplicate):db.prepare(operationalSQL(creating?PERSON_SQL.createAudit:PERSON_SQL.updateAudit)).bind(auditId,org,actor,"person."+p.action,p.id,...auth,...(creating?[p.id]:[org,p.id,p.expectedUpdatedAt,linkedProfileEditAllowed(previous,p)?1:0]),...duplicate);
  const write=creating?db.prepare(PERSON_SQL.create).bind(p.id,org,serialized,p.status,p.updatedAt,...audit):db.prepare(PERSON_SQL.update).bind(serialized,p.status,p.updatedAt,org,p.id,p.expectedUpdatedAt,...audit);
  const read=db.prepare(PERSON_SQL.readback).bind(org,p.id,p.updatedAt,...audit);
  // D1 batch is transactional. The audit guard must succeed before any profile row can change.
  const lifecycle=departure?personLifecycleStatements("archive",{org,person:p.id,actor,now:p.updatedAt,auditId}):[];
  const sync=previous&&p.action==="update"&&!departure&&!rehire&&previous.role==="darbuotojas"&&previous.name!==p.data.name?[personNameSyncStatement({org,personId:p.id,name:p.data.name,now:p.updatedAt,auditId})]:[];
  const related=[...lifecycle,...sync];
  const out=await db.batch([statement,write,...related.map(s=>db.prepare(s.sql).bind(...s.args)),read]);
  if(!Array.isArray(out)||out.length!==3+related.length||out.some(r=>r.success!==true))throw Error("PERSON_WRITE_UNCONFIRMED");
  const a=out[0].meta?.changes,w=out[1].meta?.changes;
  if(a===0&&w===0&&out.slice(2,-1).every(r=>r.meta?.changes===0))return json(409,{ok:false,code:await conflictReason(db,org,previous,departure||rehire)});
  const rows=out.at(-1).results;
  if(a!==1||w!==1||!Array.isArray(rows)||rows.length!==1)throw Error("PERSON_WRITE_UNCONFIRMED");
  return json(creating?201:200,{ok:true,person:privateAdmin?rowOf("people",rows[0]):applicationProjection("people",rowOf("people",rows[0]),principal,"people")});
 }catch{return json(503,{ok:false,code:"PERSON_WRITE_UNCONFIRMED"});}
}
