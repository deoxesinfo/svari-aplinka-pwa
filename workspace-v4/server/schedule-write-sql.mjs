import {applicationScheduleActorSQL} from "./application-write-contract.mjs";
import {STAIR_ENTRANCE_SCHEMA_GUARD} from "./schedule-entrances-schema.mjs";
import {captureTabelis} from "../src/lib/tabelis-snapshot.mjs";
import {normalizeJobEntrances,sameEntranceSelection,entranceNumbersFor} from "../src/lib/job-entrances.mjs";
// V4.1 candidate schedule transactions. Fixed SQL, bounded JSON batches, never deletes occurrence tombstones.
export function scheduleBatch(plan,ctx,accessSQL){
 const {org,actor,sessionHash,auditId,state}=ctx,{rule:r,creating,occurrences,now,addressAssignmentId}=plan;
 if(!r?.id||!Array.isArray(occurrences)||occurrences.length>56||!now)throw Error("SCHEDULE_PLAN_INVALID");
 const a=state.addresses.find(x=>x.id===r.address_id),p=state.people.find(x=>x.id===r.person_id);
 if(!a||!p||!a.updatedAt||!p.updatedAt)throw Error("SCHEDULE_PLAN_INVALID");
 const selected=r.stair_entrance_numbers==null?undefined:normalizeJobEntrances(r.stair_entrance_numbers,a,"laiptine");
 if(selected&&!r.service_types.includes("laiptine"))throw Error("SCHEDULE_ENTRANCES_INVALID");
 const allNumbers=entranceNumbersFor(a),candidates=occurrences.map(o=>{const numbers=o.service==="laiptine"?(selected??(allNumbers.length?allNumbers:undefined)):undefined;if((selected||o.entranceNumbers!==undefined)&&!sameEntranceSelection(numbers,o.entranceNumbers))throw Error("SCHEDULE_ENTRANCES_INVALID");const fact=captureTabelis({type:o.service,addressId:a.id,assignedPersonId:p.id,worker:p.name,entranceNumbers:numbers},a,now);return {id:o.id,date:o.work_date,service:o.service,data:{type:o.service,...(o.service==="kita"?{jobName:o.jobName}:{}),worker:p.name,priority:"vidutine",instructions:o.instructions,notes:o.notes,startTime:o.startTime,createdAt:now,inspection:null,...(numbers?{entranceNumbers:numbers}:{}),tabelisPlan:fact,comments:[],history:[{at:now,text:"Darbas sukurtas pagal grafiką"}]}};});
 if(candidates.some(x=>typeof x.id!=="string"||!x.id||!["laiptine","teritorija","kita"].includes(x.service))||new Set(candidates.map(x=>x.id)).size!==candidates.length)throw Error("SCHEDULE_PLAN_INVALID");
 const payload=JSON.stringify(candidates),services=JSON.stringify([...r.service_types].sort()),stair=JSON.stringify(r.stair_days),yard=JSON.stringify(r.yard_days);
 const guard=[applicationScheduleActorSQL(accessSQL),"EXISTS(SELECT 1 FROM sa_addresses WHERE organization_id=? AND id=? AND updated_at=? AND archived_at IS NULL AND deleted_at IS NULL AND status NOT IN('sustabdytas','nebeaptarnaujamas'))","EXISTS(SELECT 1 FROM sa_people WHERE organization_id=? AND id=? AND updated_at=? AND deleted_at IS NULL AND status='aktyvus' AND json_extract(data_json,'$.role')='darbuotojas')","NOT EXISTS(SELECT 1 FROM json_each(?) x JOIN sa_jobs j ON j.id=json_extract(x.value,'$.id'))"];
 const args=[sessionHash,actor,org,org,a.id,a.updatedAt,org,p.id,p.updatedAt,payload];
 if(["biweekly","monthly"].includes(r.recurrence))guard.push("EXISTS(SELECT 1 FROM sa_schema_versions WHERE version='0019')");
 if(r.service_types.includes("kita"))guard.push("EXISTS(SELECT 1 FROM sa_schema_versions WHERE version='0023')");
 if(selected)guard.push("("+STAIR_ENTRANCE_SCHEMA_GUARD+")");
 if(creating){
  guard.push("NOT EXISTS(SELECT 1 FROM sa_schedule_rules WHERE id=?)");args.push(r.id);
  guard.push("NOT EXISTS(SELECT 1 FROM sa_schedule_rules WHERE organization_id=? AND address_id=? AND person_id=? AND recurrence=? AND service_types=? AND stair_days=? AND yard_days=? AND single_date IS ? AND start_time IS ? AND (recurrence='once' OR start_date=?) AND active=1"+(r.service_types.includes("kita")?" AND notes=?":"")+")");
  args.push(org,a.id,p.id,r.recurrence,services,stair,yard,r.single_date,r.start_time,r.start_date,...(r.service_types.includes("kita")?[r.notes]:[]));
 }else{
  guard.push("EXISTS(SELECT 1 FROM sa_schedule_rules WHERE organization_id=? AND id=? AND updated_at=? AND active=1 AND address_id=? AND person_id=?)");
  args.push(org,r.id,r.updated_at,a.id,p.id);
 }
 const audit="EXISTS(SELECT 1 FROM sa_activity_log l WHERE l.id=? AND l.organization_id=? AND l.subject_type='schedule' AND l.subject_id=?)",aa=[auditId,org,r.id];
 const batch=[{kind:"audit",sql:"INSERT INTO sa_activity_log(id,organization_id,actor_id,action,subject_type,subject_id,details_json) SELECT ?,?,?,?,'schedule',?,'{}' WHERE "+guard.join(" AND "),args:[auditId,org,actor,creating?"schedule.create":"schedule.fill",r.id,...args]}];
 if(creating)batch.push({kind:"rule",sql:"INSERT INTO sa_schedule_rules(id,organization_id,address_id,person_id,recurrence,service_types,stair_days,yard_days,single_date,start_date,start_time,travel_mode,company_pass,pass_valid_until,notes,active,created_at,updated_at"+(selected?",stair_entrance_numbers":"")+") SELECT "+Array(15).fill("?").join(",")+",1,?,?"+(selected?",?":"")+" WHERE "+audit,args:[r.id,org,a.id,p.id,r.recurrence,services,stair,yard,r.single_date,r.start_date,r.start_time,r.travel_mode,r.company_pass?1:0,r.pass_valid_until,r.notes,now,now,...(selected?[JSON.stringify(selected)]:[]),...aa]});
 batch.push({kind:"addressAssignment",sql:"INSERT INTO sa_address_assignments(id,organization_id,address_id,person_id) SELECT ?,?,?,? WHERE "+audit+" ON CONFLICT(organization_id,address_id,person_id) DO NOTHING",args:[addressAssignmentId,org,a.id,p.id,...aa]});
 const missing="NOT EXISTS(SELECT 1 FROM sa_schedule_occurrences o WHERE o.organization_id=? AND o.schedule_id=? AND o.work_date=json_extract(x.value,'$.date') AND o.service=json_extract(x.value,'$.service'))";
 batch.push({kind:"jobs",sql:"INSERT INTO sa_jobs(id,organization_id,address_id,data_json,status,scheduled_date,updated_at) SELECT json_extract(x.value,'$.id'),?,?,json_extract(x.value,'$.data'),'laukia',json_extract(x.value,'$.date'),? FROM json_each(?) x WHERE "+missing+" AND "+audit,args:[org,a.id,now,payload,org,r.id,...aa]});
 batch.push({kind:"occurrences",sql:"INSERT INTO sa_schedule_occurrences(organization_id,schedule_id,work_date,service,job_id) SELECT ?,?,json_extract(x.value,'$.date'),json_extract(x.value,'$.service'),j.id FROM json_each(?) x JOIN sa_jobs j ON j.id=json_extract(x.value,'$.id') AND j.organization_id=? AND j.address_id=? WHERE "+audit,args:[org,r.id,payload,org,a.id,...aa]});
 const account="(SELECT pa.user_id FROM sa_person_accounts pa JOIN sa_memberships m ON m.organization_id=pa.organization_id AND m.user_id=pa.user_id JOIN sa_account_directory d ON d.organization_id=m.organization_id AND d.user_id=m.user_id JOIN sa_users u ON u.id=m.user_id WHERE pa.organization_id=? AND pa.person_id=? AND m.role='worker' AND m.active=1 AND d.suspended_at IS NULL AND d.deleted_at IS NULL AND (d.activation_required=0 OR d.activation_completed_at IS NOT NULL) AND u.suspended_at IS NULL AND u.deleted_at IS NULL LIMIT 1)";
 batch.push({kind:"jobAssignments",sql:"INSERT INTO sa_job_account_assignments(organization_id,job_id,person_id,user_id) SELECT ?,o.job_id,?,"+account+" FROM json_each(?) x JOIN sa_schedule_occurrences o ON o.job_id=json_extract(x.value,'$.id') AND o.organization_id=? AND o.schedule_id=? WHERE "+audit,args:[org,p.id,org,p.id,payload,org,r.id,...aa]});
 batch.push({kind:"readback",sql:"SELECT * FROM sa_schedule_rules WHERE organization_id=? AND id=? AND "+audit,args:[org,r.id,...aa]});
 if(batch.some(s=>s.args.some(v=>v===undefined)||(s.sql.match(/\?/g)||[]).length!==s.args.length||s.args.length>100)||batch.length>7)throw Error("SCHEDULE_BATCH_INVALID");
 return batch;
}
export function confirmScheduleBatch(batch,out){
 if(!Array.isArray(out)||out.length!==batch.length||out.some(r=>r?.success!==true))throw Error("SCHEDULE_WRITE_UNCONFIRMED");
 const changes=k=>out[batch.findIndex(s=>s.kind===k)]?.meta?.changes;
 const rows=out.at(-1).results;
 if(changes("audit")===0&&out.slice(1).every((r,i)=>batch[i+1].kind==="readback"?Array.isArray(r.results)&&r.results.length===0:r.meta?.changes===0))return {conflict:true};
 const n=changes("jobs"),address=changes("addressAssignment");
 if(changes("audit")!==1||batch.some(s=>s.kind==="rule")&&changes("rule")!==1||![0,1].includes(address)||!Number.isSafeInteger(n)||n<0||n>56||changes("occurrences")!==n||changes("jobAssignments")!==n||!Array.isArray(rows)||rows.length!==1)throw Error("SCHEDULE_WRITE_UNCONFIRMED");
 return {conflict:false,generated:n,row:rows[0]};
}
