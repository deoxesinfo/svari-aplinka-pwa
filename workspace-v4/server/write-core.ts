import {matchesCoreSession} from "../src/lib/core-session-fence.mjs";
import {runAccessImport} from "./access-import-handler.mjs";
import {dispatch} from "../../server/sa-v4-auth.ts";
import {json,cookieValue,sha256} from "../../server/sa-v3-access.ts";
import {CURRENT_ACCESS_SQL} from "../../server/sa-v3-current-access.ts";
import {configuredAuthOrigin,sameOriginPost} from "../../server/security/request-origin.ts";
import {rowOf} from "./core-contract.mjs";
import {temporaryWorker} from "./temporary-worker.mjs";
import {loadMutationState} from "./core-target.mjs";
import {overviewDate} from "./overview-contract.mjs";
import {dayOutcome,workDay} from "../src/lib/job-day-outcomes.mjs";
import {prepareAddress,prepareJob} from "./address-job-contract.mjs";
import {applicationWriteAllowed,applicationWriteGuard} from "./application-write-contract.mjs";
import {applicationProjection} from "./application-projection.mjs";
import {calendarWorkEdit} from "../src/lib/application-access.mjs";
import {staffPreviewEnabled} from "./staff-preview-guard.ts";
import {buildWriteBatch,validateWriteResults} from "./core-write-sql.mjs";
import {purgeCoreRecord} from "./core-record-purge.mjs";
import {removeAddressRetainingPhotos} from "./address-retained-removal.mjs";
import {purgeOwnedJobMedia} from "./job-owned-media-purge.mjs";
import {queueSmartJob} from "./smart-push-events.mjs";
import {queueJobCompletion} from "./job-completion-push.mjs";
import {resolveMediaContext} from "./media-environment.mjs";
async function readCommand(request){
 if(request.headers.get("content-type")?.split(";")[0].trim().toLowerCase()!=="application/json"||!request.body)throw Error("CORE_COMMAND_INVALID");
 const reader=request.body.getReader(),buffer=new Uint8Array(65536);let offset=0;
 try{for(;;){const {done,value}=await reader.read();if(done)break;if(offset+value.length>buffer.length){await reader.cancel();throw Error("CORE_COMMAND_INVALID");}buffer.set(value,offset);offset+=value.length;}
 return JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(buffer.subarray(0,offset)));
 }catch{throw Error("CORE_COMMAND_INVALID");}finally{reader.releaseLock();}
}
// Candidate only, no Pages route. Admin pilot until worker assignment scope is proven.
export async function writeCore(ctx,entity){
 const request=ctx.request,env=ctx.env;
 if(!["addresses","jobs"].includes(entity))return json(404,{ok:false,code:"NOT_FOUND"});
 const u=new URL(request.url);if(!(request.method==="POST"&&!u.search||request.method==="GET"&&entity==="addresses"&&u.search==="?trash=1"))return json(405,{ok:false,code:"METHOD_NOT_ALLOWED"});
 if(!configuredAuthOrigin(request,env.SA_V4_ORIGIN)||request.method==="POST"&&!sameOriginPost(request))return json(403,{ok:false,code:"ORIGIN_DENIED"});
 const token=cookieValue(request);if(!token)return json(401,{ok:false,code:"LOGIN_REQUIRED"});
 const access=await dispatch({...ctx,request:new Request(request.url,{method:"GET",headers:{cookie:request.headers.get("cookie")||""}})},"access");
 if(access.status!==200)return access;
 const principal=await access.json();
 if(!matchesCoreSession(request,principal))return json(403,{ok:false,code:"CORE_SESSION_CHANGED"});
 if(principal.ok!==true||typeof principal.organization?.id!=="string"||typeof principal.user?.id!=="string")return json(403,{ok:false,code:"CORE_ACCESS_DENIED"});
 if(request.method==="GET"){
  if(principal.role!=="admin"||principal.permissions?.addresses!=="edit")return json(403,{ok:false,code:"CORE_ACCESS_DENIED"});
  try{const q=await env.SA_DB.prepare("SELECT id,data_json,status,updated_at,archived_at,deleted_at FROM sa_addresses WHERE organization_id=? AND deleted_at IS NOT NULL AND json_extract(data_json,'$._addressRemoved') IS NULL AND EXISTS(SELECT 1 FROM ("+CURRENT_ACCESS_SQL+") a WHERE a.organizationId=? AND a.userId=? AND a.role='admin') ORDER BY deleted_at DESC,id LIMIT 1001").bind(principal.organization.id,await sha256(token),principal.organization.id,principal.user.id).all();if(q.success!==true||!Array.isArray(q.results)||q.results.length>1000)throw Error("CORE_READ_UNCONFIRMED");return json(200,{ok:true,organizationId:principal.organization.id,items:q.results.map(r=>rowOf("addresses",r))});}catch{return json(503,{ok:false,code:"CORE_READ_UNCONFIRMED"});}
 }
 let command;
 try{command=await readCommand(request);}catch{return json(400,{ok:false,code:"CORE_COMMAND_INVALID"});}
 const admin=principal.role==="admin"&&["people","addresses","jobs","calendar"].every(k=>principal.permissions?.[k]==="edit"),scoped=!admin&&["worker","manager"].includes(principal.role);
 const capability=entity==="jobs"&&command?.action==="transfer"&&Object.hasOwn(command,"temporary")?"temporaryTransfer":command?.action;
 if(!admin&&!(scoped&&staffPreviewEnabled(ctx)&&applicationWriteAllowed(principal,entity,capability)))return json(403,{ok:false,code:"CORE_ACCESS_DENIED"});
 const org=principal.organization.id,actor=principal.user.id,db=env.SA_DB;
 try{
  const sessionHash=await sha256(token);
  if(entity==="addresses"&&["reviewAccessImport","applyAccessImport"].includes(command?.action)){if(!admin)return json(403,{ok:false,code:"CORE_ACCESS_DENIED"});return runAccessImport(db,command,{org,actor,sessionHash,accessSQL:CURRENT_ACCESS_SQL});}
  if(command?.action==="purge"){if(!admin)return json(403,{ok:false,code:"CORE_ACCESS_DENIED"});const media=resolveMediaContext(request,env),today=overviewDate(new Date());if(entity==="jobs"){const owned=await purgeOwnedJobMedia({db,command,org,actor,sessionHash,accessSQL:CURRENT_ACCESS_SQL,media,env,today});if(!owned.ok)return json(409,{ok:false,code:owned.code});if(owned.remaining>0)return json(200,{ok:true,id:command.id,purgeRemaining:owned.remaining});}const result=await purgeCoreRecord({db,entity,command,org,actor,sessionHash,accessSQL:CURRENT_ACCESS_SQL,media,auditId:crypto.randomUUID(),today,allowArchive:true});if(entity==="addresses"&&result.status===409&&["CORE_PURGE_LINKED","CORE_PURGE_PLAN_LINKED"].includes(result.body.code)){const retained=await removeAddressRetainingPhotos({db,command,org,actor,sessionHash,accessSQL:CURRENT_ACCESS_SQL,media,auditId:crypto.randomUUID()});return json(retained.status,retained.body);}return json(result.status,result.body);}
  if(scoped){const q=applicationWriteGuard(principal,entity,capability,command.id,sessionHash,CURRENT_ACCESS_SQL);if(!await db.prepare(q.sql).bind(...q.args).first())return json(404,{ok:false,code:"NOT_FOUND"});}
  const now=new Date().toISOString();let newPerson=null;
  if(entity==="jobs"&&command?.action==="transfer"&&Object.hasOwn(command,"temporary")){
   if((!admin&&!applicationWriteAllowed(principal,"jobs","temporaryTransfer"))||Object.keys(command).sort().join(",")!=="action,expectedUpdatedAt,id,temporary")return json(400,{ok:false,code:"JOB_TEMPORARY_INVALID"});
   try{newPerson=temporaryWorker(command.temporary,crypto.randomUUID(),now);}catch{return json(400,{ok:false,code:"JOB_TEMPORARY_INVALID"});}
   command={action:"transfer",id:command.id,expectedUpdatedAt:command.expectedUpdatedAt,personId:newPerson.id};
  }
  const state=await loadMutationState(db,org,entity,command);
  if(newPerson)state.people.push({...newPerson.data,id:newPerson.id,status:newPerson.status,updatedAt:newPerson.updatedAt});
  let plan;
  try{plan=entity==="addresses"?prepareAddress(command,state.addresses,crypto.randomUUID(),now,overviewDate(new Date(now))):prepareJob(command,state,crypto.randomUUID(),now,{id:actor,displayName:principal.user.displayName,role:principal.role,management:scoped&&calendarWorkEdit(principal)});}
  catch(e){const code=e instanceof Error?e.message:"CORE_COMMAND_INVALID";return json(code==="CORE_CONFLICT"?409:400,{ok:false,code:/^(CORE_|JOB_|ADDRESS_)[A-Z_]+$/.test(code)?code:"CORE_COMMAND_INVALID"});}
  if(entity==="addresses"&&["create","update"].includes(command.action)&&command.data.planPhotoIds!==undefined){
   const old=state.addresses.find(x=>x.id===plan.record.id)?.planPhotoIds??[];
   const added=(plan.record.planPhotoIds??[]).filter(id=>!old.includes(id));
   if(added.length){
    const marks=added.map(()=>"?").join(",");
    const result=await db.prepare("SELECT m.id FROM sa_photo_metadata m JOIN sa_v4_media_uploads i ON i.id=m.id AND i.organization_id=m.organization_id AND i.address_id=m.address_id AND i.job_id=m.job_id AND i.user_id=m.uploaded_by AND i.state='committed' WHERE m.organization_id=? AND m.address_id=? AND m.trashed_at IS NULL AND m.purged_at IS NULL AND m.id IN ("+marks+")").bind(org,plan.record.id,...added).all();
    if(result.success!==true||result.results.length!==added.length)return json(400,{ok:false,code:"ADDRESS_PLAN_PHOTOS_INVALID"});
   }
  }
  const auditId=crypto.randomUUID();
  const batch=buildWriteBatch(plan,{org,actor,sessionHash,auditId,state,principal,newPerson},CURRENT_ACCESS_SQL);
  const results=await db.batch(batch.map(s=>db.prepare(s.sql).bind(...s.args)));
  const confirmed=validateWriteResults(batch,results);
  if(confirmed.conflict)return json(409,{ok:false,code:"CORE_CONFLICT"});
  const saved=rowOf(entity,confirmed.row);
  if(entity==="jobs"&&saved.status==="atlikta"&&state.jobs.some(j=>j.id===saved.id&&j.status==="laukia"))queueJobCompletion(ctx,org,saved.id,actor,auditId);
  if(entity==="jobs"){const before=state.jobs.find(j=>j.id===saved.id);if(command.action==="inspection"&&saved.inspection&&before?.inspection!==saved.inspection)queueSmartJob(ctx,{org,job:saved.id,actor,event:auditId,category:"quality"});else if(command.action==="create"||command.action==="transfer"||command.action==="update"&&(before?.assignedPersonId!==saved.assignedPersonId||before?.managerId!==saved.managerId))queueSmartJob(ctx,{org,job:saved.id,actor,event:auditId,category:saved.type==="patikrinimas"?"tasks":"jobs"});}
  return json(command.action==="create"?201:200,{ok:true,item:scoped?applicationProjection(entity,saved,principal,entity):saved,affectedJobs:confirmed.affectedJobs});
 }catch{return json(503,{ok:false,code:"CORE_WRITE_UNCONFIRMED"});}
}
