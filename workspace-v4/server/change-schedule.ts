import {groupCommand,planServiceAssignment} from "./service-assignment-contract.mjs";
import {serviceOccurrenceRead,serviceAssignmentBatch,confirmServiceAssignment,serviceCollisionGuard} from "./service-assignment-sql.mjs";
import {staircaseSchemaReady} from "./schedule-entrances-schema.mjs";
import {json} from "../../server/sa-v3-access.ts";
import {rowOf,CORE_QUERIES} from "./core-contract.mjs";
import {targetRow} from "./core-target.mjs";
import {pin} from "./address-job-contract.mjs";
import {plusDay} from "./schedule-contract.mjs";
import {validateChangeCommand,planScheduleChange,assertNoOverlap,isScheduleTypeRepair} from "./schedule-change-contract.mjs";
import {occurrenceRead,scheduleChangeBatch,confirmScheduleChange} from "./schedule-change-sql.mjs";
export async function activeAddressRules(db,org,addressId){
 const query=CORE_QUERIES.schedules.replace(" ORDER BY id LIMIT ?"," AND address_id=? AND active=1 ORDER BY id LIMIT ?");
 const read=await db.prepare(query).bind(org,addressId,501).all();
 if(read.success!==true||!Array.isArray(read.results)||read.results.length>500)throw Error("SCHEDULE_PLAN_INVALID");
 return read.results.map(r=>rowOf("schedules",r));
}
export {assertNoOverlap};
export async function changeSchedule({db,command,org,actor,sessionHash,accessSQL,today,now}){
 if(command?.scope==="assignment")return changeServiceAssignment({db,command,org,actor,sessionHash,accessSQL,today,now});
 let c;try{c=validateChangeCommand(command);}catch{return json(400,{ok:false,code:"SCHEDULE_COMMAND_INVALID"});}
 let plan;
 try{
  const rule=await targetRow(db,"schedules",org,c.id);
  if(!rule||rule.updated_at!==c.expectedUpdatedAt)return json(409,{ok:false,code:"SCHEDULE_CONFLICT"});
  const [address,source,target,others]=await Promise.all([targetRow(db,"addresses",org,rule.address_id),targetRow(db,"people",org,rule.person_id),c.operation==="transfer"?targetRow(db,"people",org,c.person_id):Promise.resolve(null),activeAddressRules(db,org,rule.address_id)]);
  if(address?.gpsProtectionEnabled&&!pin(address)&&c.operation!=="remove")return json(409,{ok:false,code:"SCHEDULE_GPS_PIN_REQUIRED"});
  if(["monthly","biweekly"].includes(c.data?.recurrence||rule.recurrence)){const marker=await db.prepare("SELECT version FROM sa_schema_versions WHERE version='0019' LIMIT 1").first();if(marker?.version!=="0019")return json(409,{ok:false,code:"SCHEDULE_CADENCE_SCHEMA_REQUIRED"});}
  if(c.scope==="rule"&&c.operation!=="remove"&&(c.data?.stair_entrance_numbers??rule.stair_entrance_numbers)!=null){if(!await staircaseSchemaReady(db))return json(409,{ok:false,code:"SCHEDULE_ENTRANCES_SCHEMA_REQUIRED"});}
  const q=occurrenceRead(org,rule.id,c.scope==="date"?c.date:plusDay(today,1),c,c.mergeRules?.map(r=>r.id)??[],isScheduleTypeRepair(c,rule,address)),read=await db.prepare(q.sql).bind(...q.args).all();
  if(read.success!==true||!Array.isArray(read.results)||read.results.length>56)return json(409,{ok:false,code:"SCHEDULE_HISTORY_PROTECTED"});
  plan=planScheduleChange({command:c,rule,address,source,target,others,rows:read.results,today,now,newId:crypto.randomUUID(),jobId:()=>crypto.randomUUID(),assignmentId:crypto.randomUUID(),retainedId:crypto.randomUUID(),retainedAssignmentId:crypto.randomUUID()});
 }catch(e){return json(409,{ok:false,code:e instanceof Error&&/^SCHEDULE_[A-Z_]+$/.test(e.message)?e.message:"SCHEDULE_PLAN_INVALID"});}
 try{
  const batch=scheduleChangeBatch(plan,{org,actor,sessionHash,auditId:crypto.randomUUID(),replacementAuditId:crypto.randomUUID(),retainedAuditId:crypto.randomUUID()},accessSQL);
  const out=await db.batch(batch.map(s=>db.prepare(s.sql).bind(...s.args)));
  const result=confirmScheduleChange(plan,batch,out);
  if(result.conflict)return json(409,{ok:false,code:"SCHEDULE_CONFLICT"});
  return json(200,{ok:true,schedule:rowOf("schedules",result.row),replacement:result.replacement?rowOf("schedules",result.replacement):null,generated:result.generated,...(result.retained?{retained:rowOf("schedules",result.retained)}:{}),affected:result.affected,merged:plan.mergedRules?.length??0});
 }catch{return json(503,{ok:false,code:"SCHEDULE_WRITE_UNCONFIRMED"});}
}

async function changeServiceAssignment({db,command,org,actor,sessionHash,accessSQL,today,now}){
 let c;try{c=groupCommand(command);}catch{return json(400,{ok:false,code:"SCHEDULE_COMMAND_INVALID"});}
 let p,entranceSchema;
 try{
  const rule=await targetRow(db,"schedules",org,c.id);
  if(!rule||rule.updated_at!==c.expectedUpdatedAt)return json(409,{ok:false,code:"SCHEDULE_GROUP_CHANGED"});
  const [address,source,target,others]=await Promise.all([targetRow(db,"addresses",org,rule.address_id),targetRow(db,"people",org,rule.person_id),c.operation==="transfer"?targetRow(db,"people",org,c.person_id):Promise.resolve(null),activeAddressRules(db,org,rule.address_id)]);
  if(address?.gpsProtectionEnabled&&!pin(address)&&c.operation!=="remove")return json(409,{ok:false,code:"SCHEDULE_GPS_PIN_REQUIRED"});
  entranceSchema=await staircaseSchemaReady(db);
  const selected=others.filter(r=>c.groupRules.some(x=>x.id===r.id));
  if(!entranceSchema&&(c.data?.stair_entrance_numbers!=null||selected.some(r=>r.stair_entrance_numbers!=null)))return json(409,{ok:false,code:"SCHEDULE_ENTRANCES_SCHEMA_REQUIRED"});
  if(c.operation!=="remove"&&[c.data?.recurrence,...selected.map(r=>r.recurrence)].some(x=>["monthly","biweekly"].includes(x))){const marker=await db.prepare("SELECT version FROM sa_schema_versions WHERE version='0019' LIMIT 1").first();if(marker?.version!=="0019")return json(409,{ok:false,code:"SCHEDULE_CADENCE_SCHEMA_REQUIRED"});}
  const q=serviceOccurrenceRead(org,c.groupRules.map(r=>r.id),c.service,plusDay(today,1)),read=await db.prepare(q.sql).bind(...q.args).all();
  if(read.success!==true||!Array.isArray(read.results)||read.results.length>500)return json(409,{ok:false,code:"SCHEDULE_GROUP_LIMIT"});
  p=planServiceAssignment({command:c,rule,address,source,target,others,rows:read.results,today,now,id:()=>crypto.randomUUID()});
  for(const x of p.replacement){const g=serviceCollisionGuard(p,org,x,p.safe.map(j=>j.id)),check=await db.prepare("SELECT CASE WHEN "+g.sql+" THEN 1 ELSE 0 END AS ok").bind(...g.args).first();if(check?.ok!==1)return json(409,{ok:false,code:"SCHEDULE_GROUP_COLLISION"});}
 }catch(e){return json(409,{ok:false,code:e instanceof Error&&/^SCHEDULE_[A-Z_]+$/.test(e.message)?e.message:"SCHEDULE_PLAN_INVALID"});}
 try{
  const batch=serviceAssignmentBatch(p,{org,actor,sessionHash,auditId:crypto.randomUUID(),entranceSchema},accessSQL),out=await db.batch(batch.map(s=>db.prepare(s.sql).bind(...s.args))),v=confirmServiceAssignment(p,batch,out);
  if(v.conflict)return json(409,{ok:false,code:"SCHEDULE_GROUP_CHANGED"});
  const originals=v.originals.map(r=>rowOf("schedules",r)),replacements=v.replacements.map(r=>rowOf("schedules",r));
  return json(200,{ok:true,schedule:originals.find(r=>r.id===c.id),originals,replacements,generated:v.generated,affected:v.affected,preserved:v.preserved});
 }catch{return json(503,{ok:false,code:"SCHEDULE_WRITE_UNCONFIRMED"});}
}
