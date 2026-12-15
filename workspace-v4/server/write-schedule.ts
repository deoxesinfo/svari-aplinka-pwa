import {matchesCoreSession} from "../src/lib/core-session-fence.mjs";
import {staircaseSchemaReady} from "./schedule-entrances-schema.mjs";
import {dispatch} from "../../server/sa-v4-auth.ts";
import {json,cookieValue,sha256} from "../../server/sa-v3-access.ts";
import {CURRENT_ACCESS_SQL} from "../../server/sa-v3-current-access.ts";
import {configuredAuthOrigin,sameOriginPost} from "../../server/security/request-origin.ts";
import {rowOf} from "./core-contract.mjs";
import {targetRow} from "./core-target.mjs";
import {overviewDate} from "./overview-contract.mjs";
import {pin} from "./address-job-contract.mjs";
import {validateScheduleDraft,planOccurrences,plusDay} from "./schedule-contract.mjs";
import {scheduleBatch,confirmScheduleBatch} from "./schedule-write-sql.mjs";
import {changeSchedule,activeAddressRules} from "./change-schedule.ts";
import {ruleSnapshotGuard} from "./schedule-change-sql.mjs";
import {sameVisitOverlap,duplicateFreeOccurrences} from "../src/lib/schedule-conversion.mjs";
import {applicationScheduleEdit} from "../src/lib/application-access.mjs";
import {staffPreviewEnabled} from "./staff-preview-guard.ts";
async function readCommand(request){
 if(request.headers.get("content-type")?.split(";")[0].trim().toLowerCase()!=="application/json"||!request.body)throw Error("SCHEDULE_COMMAND_INVALID");
 const reader=request.body.getReader(),buffer=new Uint8Array(16384);let offset=0;
 try{for(;;){const {done,value}=await reader.read();if(done)break;if(offset+value.length>buffer.length){await reader.cancel();throw Error("SCHEDULE_COMMAND_INVALID");}buffer.set(value,offset);offset+=value.length;}
 return JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(buffer.subarray(0,offset)));
 }catch{throw Error("SCHEDULE_COMMAND_INVALID");}finally{reader.releaseLock();}
}
export async function writeSchedule(ctx){
 const request=ctx.request,env=ctx.env;
 if(request.method!=="POST")return json(405,{ok:false,code:"METHOD_NOT_ALLOWED"});
 if(!configuredAuthOrigin(request,env.SA_V4_ORIGIN)||!sameOriginPost(request))return json(403,{ok:false,code:"ORIGIN_DENIED"});
 const token=cookieValue(request);if(!token)return json(401,{ok:false,code:"LOGIN_REQUIRED"});
 const access=await dispatch({...ctx,request:new Request(request.url,{method:"GET",headers:{cookie:request.headers.get("cookie")||""}})},"access");
 if(access.status!==200)return access;
 const principal=await access.json();
 if(!matchesCoreSession(request,principal))return json(403,{ok:false,code:"CORE_SESSION_CHANGED"});
 if(principal.ok!==true||!applicationScheduleEdit(principal)||principal.role!=="admin"&&!staffPreviewEnabled(ctx)||typeof principal.organization?.id!=="string"||typeof principal.user?.id!=="string")return json(403,{ok:false,code:"SCHEDULE_ACCESS_DENIED"});
 let command;
 try{command=await readCommand(request);if(!command||typeof command!=="object"||Array.isArray(command)||!["create","fill","change"].includes(command.action)||(command.action!=="change"&&Object.keys(command).sort().join(",")!==(command.action==="create"?"action,data":"action,expectedUpdatedAt,id")))throw Error("SCHEDULE_COMMAND_INVALID");}catch{return json(400,{ok:false,code:"SCHEDULE_COMMAND_INVALID"});}
 const org=principal.organization.id,actor=principal.user.id,db=env.SA_DB;
 try{
  const now=new Date().toISOString(),today=overviewDate(new Date(now)),creating=command.action==="create";
  if(command.action==="change")return changeSchedule({db,command,org,actor,sessionHash:await sha256(token),accessSQL:CURRENT_ACCESS_SQL,today,now});
  const existingRule=creating?null:await targetRow(db,"schedules",org,command.id);
  const addressId=creating?command.data?.address_id:existingRule?.address_id,personId=creating?command.data?.person_id:existingRule?.person_id;
  const [targetAddress,targetPerson]=await Promise.all([targetRow(db,"addresses",org,addressId),targetRow(db,"people",org,personId)]);
  // New recurrence must never be accepted by an older database.
  if(["biweekly","monthly"].includes(creating?command.data?.recurrence:existingRule?.recurrence)){const schema=await db.prepare("SELECT version FROM sa_schema_versions WHERE version='0019' LIMIT 1").first();if(schema?.version!=="0019")return json(409,{ok:false,code:"SCHEDULE_CADENCE_SCHEMA_REQUIRED"});}
  if((creating?command.data?.stair_entrance_numbers:existingRule?.stair_entrance_numbers)!=null){if(!await staircaseSchemaReady(db))return json(409,{ok:false,code:"SCHEDULE_ENTRANCES_SCHEMA_REQUIRED"});}
  const state={addresses:targetAddress?[targetAddress]:[],people:targetPerson?[targetPerson]:[],schedules:existingRule?[existingRule]:[]};
  let rule,existing=[];
  if(creating){
   try{rule={...validateScheduleDraft(command.data,state,today),id:crypto.randomUUID(),active:true,created_at:now,updated_at:now};}
   catch(e){return json(400,{ok:false,code:e instanceof Error&&/^SCHEDULE_[A-Z_]+$/.test(e.message)?e.message:"SCHEDULE_COMMAND_INVALID"});}
  }else{
   rule=state.schedules.find(s=>s.id===command.id);
   if(!rule||typeof command.expectedUpdatedAt!=="string"||rule.updated_at!==command.expectedUpdatedAt)return json(409,{ok:false,code:"SCHEDULE_CONFLICT"});
   const read=await db.prepare("SELECT schedule_id,work_date,service,job_id FROM sa_schedule_occurrences WHERE organization_id=? AND schedule_id=? AND work_date>=? AND work_date<=? LIMIT 57").bind(org,rule.id,today,plusDay(today,27)).all();
   if(!Array.isArray(read.results)||read.results.length>56)throw Error("SCHEDULE_OCCURRENCES_UNCONFIRMED");
   existing=read.results;
  }
  const address=state.addresses.find(a=>a.id===rule.address_id);
  if(address?.gpsProtectionEnabled&&!pin(address))return json(409,{ok:false,code:"SCHEDULE_GPS_PIN_REQUIRED"});
  let occurrences;
  try{occurrences=planOccurrences(rule,state,existing,today).map(o=>({...o,id:crypto.randomUUID()}));}
  catch(e){return json(409,{ok:false,code:e instanceof Error&&/^SCHEDULE_[A-Z_]+$/.test(e.message)?e.message:"SCHEDULE_PLAN_INVALID"});}
  // An existing rule with no new eligible dates causes no write; no fake generated count.
  if(!creating&&!occurrences.length)return json(200,{ok:true,schedule:rule,generated:0});
  // Creation checks same-worker duplicate visits, including concurrent creates; distinct time or entrance scopes remain possible.
  const activeRules=await activeAddressRules(db,org,address.id);
  const rivals=activeRules.filter(other=>other.id!==rule.id&&sameVisitOverlap(rule,other,today));
  if(creating&&rivals.length)return json(409,{ok:false,code:"SCHEDULE_DUPLICATE_VISIT"});
  if(!creating&&rivals.length){const read=await db.prepare("SELECT schedule_id,work_date,service FROM sa_schedule_occurrences WHERE organization_id=? AND schedule_id IN(SELECT value FROM json_each(?)) AND work_date>=? AND work_date<=? LIMIT 1001").bind(org,JSON.stringify(rivals.map(r=>r.id)),today,plusDay(today,27)).all();if(read.success!==true||!Array.isArray(read.results)||read.results.length>1000)throw Error("SCHEDULE_OCCURRENCES_UNCONFIRMED");occurrences=duplicateFreeOccurrences(rule,occurrences,rivals,read.results);if(!occurrences.length)return json(200,{ok:true,schedule:rule,generated:0});}
  const batch=scheduleBatch({rule,creating,occurrences,now,addressAssignmentId:crypto.randomUUID()},{org,actor,sessionHash:await sha256(token),auditId:crypto.randomUUID(),state},CURRENT_ACCESS_SQL);
  if(activeRules){const g=ruleSnapshotGuard(org,address.id,activeRules);batch[0].sql+=" AND "+g.sql;batch[0].args.push(...g.args);}
  const out=await db.batch(batch.map(s=>db.prepare(s.sql).bind(...s.args)));
  const confirmed=confirmScheduleBatch(batch,out);
  if(confirmed.conflict)return json(409,{ok:false,code:"SCHEDULE_CONFLICT"});
  return json(creating?201:200,{ok:true,schedule:rowOf("schedules",confirmed.row),generated:confirmed.generated});
 }catch{return json(503,{ok:false,code:"SCHEDULE_WRITE_UNCONFIRMED"});}
}
