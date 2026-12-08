// One transaction; all tables are protected by a current-admin guard and exact snapshot revisions.
// This contract is not an exposed endpoint. It requires a verified private backup and explicit plan approval.
export function importBatch(plan,snapshot,{org,actor,sessionHash,auditId,approvedDigest,backupVerified,now,rawPeople,backupHash},accessSQL){
 if(backupVerified!==true||typeof approvedDigest!=="string"||!/^[a-f0-9]{64}$/.test(approvedDigest)||!plan||!Array.isArray(plan.people)||!Array.isArray(plan.addresses)||!Array.isArray(plan.schedules)||plan.people.length>100||plan.addresses.length>500||plan.schedules.length>1000||!Number.isFinite(Date.parse(now)))throw Error("IMPORT_PRECONDITION");
 const keys=Object.keys(plan).sort().join(",");
 if(keys!=="addresses,counts,people,schedules,skipped")throw Error("IMPORT_PLAN_INVALID");
 const packed=JSON.stringify(plan),guard=[],args=[];
 for(const [key,table,revision] of [["people","sa_people","updated_at"],["addresses","sa_addresses","updated_at"],["schedules","sa_schedule_rules","updated_at"]]){
  const rows=snapshot[key];if(!Array.isArray(rows)||rows.length>10000)throw Error("IMPORT_SNAPSHOT_INVALID");
  const baseline=JSON.stringify(rows.map(r=>({id:r.id,revision:key==="schedules"?r.updated_at:r.updatedAt})));
  guard.push("(SELECT count(*) FROM "+table+" WHERE organization_id=?)=json_array_length(?)","NOT EXISTS(SELECT 1 FROM json_each(?) j WHERE NOT EXISTS(SELECT 1 FROM "+table+" p WHERE p.organization_id=? AND p.id=json_extract(j.value,'$.id') AND p."+revision+"=json_extract(j.value,'$.revision')))");
  args.push(org,baseline,baseline,org);
 }
 // All eligible people must still be active before the audit authorizes any writes.
 guard.push("NOT EXISTS(SELECT 1 FROM json_each(?,'$.people') j WHERE NOT EXISTS(SELECT 1 FROM sa_people p WHERE p.organization_id=? AND p.id=json_extract(j.value,'$.id') AND p.updated_at=json_extract(j.value,'$.expectedUpdatedAt') AND p.deleted_at IS NULL AND p.status='aktyvus'))");
 args.push(packed,org);
 guard.push("NOT EXISTS(SELECT 1 FROM json_each(?,'$.schedules') j WHERE NOT EXISTS(SELECT 1 FROM sa_people p WHERE p.organization_id=? AND p.id=json_extract(j.value,'$.person_id') AND p.deleted_at IS NULL AND p.status='aktyvus'))");
 args.push(packed,org);
 // Digest replay with a fresh audit ID is a no-op. Reusing an audit ID must abort,
 // even if the snapshot guard fails: an old audit row must never authorize this batch.
 guard.push("NOT EXISTS(SELECT 1 FROM sa_activity_log l WHERE l.organization_id=? AND l.action='import.master' AND l.subject_type='import' AND l.subject_id=?)");
 args.push(org,approvedDigest);
 if(rawPeople!==undefined){
  if(!Array.isArray(rawPeople)||typeof backupHash!=="string"||!/^[a-f0-9]{64}$/.test(backupHash))throw Error("IMPORT_BACKUP_INVALID");
  const preimages=JSON.stringify(rawPeople.filter(r=>plan.people.some(p=>p.id===r.id)).map(r=>({id:r.id,data:r.data_json})));
  guard.push("json_array_length(?)=json_array_length(?,'$.people')","NOT EXISTS(SELECT 1 FROM json_each(?) j WHERE NOT EXISTS(SELECT 1 FROM sa_people p WHERE p.organization_id=? AND p.id=json_extract(j.value,'$.id') AND p.data_json=json_extract(j.value,'$.data')))");
  args.push(preimages,packed,preimages,org);
 }
 const auth="EXISTS(SELECT 1 FROM ("+accessSQL+") a WHERE a.organizationId=? AND a.userId=? AND a.role='admin')";
 const audited="EXISTS(SELECT 1 FROM sa_activity_log l WHERE l.id=? AND l.organization_id=? AND l.actor_id=? AND l.action='import.master' AND l.subject_type='import' AND l.subject_id=?)",aa=[auditId,org,actor,approvedDigest];
 const audit={kind:"audit",sql:"INSERT INTO sa_activity_log(id,organization_id,actor_id,action,subject_type,subject_id,details_json) SELECT ?,?,?,'import.master','import',?,? WHERE ("+auth+" AND "+guard.join(" AND ")+") OR EXISTS(SELECT 1 FROM sa_activity_log WHERE id=?)",args:[...aa,JSON.stringify({...plan.counts,...(backupHash?{backupHash}:{})}),sessionHash,org,actor,...args,auditId]};
 const people={kind:"people",sql:"UPDATE sa_people SET data_json=json_patch(data_json,json_remove(j.value,'$.id','$.expectedUpdatedAt')),updated_at=CASE WHEN updated_at>=? THEN strftime('%Y-%m-%dT%H:%M:%fZ',updated_at,'+0.001 seconds') ELSE ? END FROM json_each(?,'$.people') j WHERE sa_people.organization_id=? AND sa_people.id=json_extract(j.value,'$.id') AND sa_people.updated_at=json_extract(j.value,'$.expectedUpdatedAt') AND sa_people.deleted_at IS NULL AND sa_people.status='aktyvus' AND "+audited,args:[now,now,packed,org,...aa]};
 const addresses={kind:"addresses",sql:"INSERT INTO sa_addresses(id,organization_id,data_json,status,updated_at,archived_at,deleted_at) SELECT json_extract(j.value,'$.id'),?,json_remove(j.value,'$.id','$.status','$.updatedAt'),json_extract(j.value,'$.status'),?,NULL,NULL FROM json_each(?,'$.addresses') j WHERE "+audited,args:[org,now,packed,...aa]};
 const schedules={kind:"schedules",sql:"INSERT INTO sa_schedule_rules(id,organization_id,address_id,person_id,recurrence,service_types,stair_days,yard_days,single_date,start_date,start_time,travel_mode,company_pass,pass_valid_until,notes,active,created_at,updated_at) SELECT json_extract(j.value,'$.id'),?,json_extract(j.value,'$.address_id'),json_extract(j.value,'$.person_id'),'weekly',json_extract(j.value,'$.service_types'),json_extract(j.value,'$.stair_days'),json_extract(j.value,'$.yard_days'),NULL,json_extract(j.value,'$.start_date'),NULL,'self',0,NULL,json_extract(j.value,'$.notes'),1,?,? FROM json_each(?,'$.schedules') j WHERE "+audited,args:[org,now,now,packed,...aa]};
 const assignments={kind:"assignments",sql:"INSERT INTO sa_address_assignments(id,organization_id,address_id,person_id) SELECT DISTINCT json_extract(j.value,'$.assignmentId'),?,json_extract(j.value,'$.address_id'),json_extract(j.value,'$.person_id') FROM json_each(?,'$.schedules') j WHERE "+audited,args:[org,packed,...aa]};
 const batch=[audit,people,addresses,schedules,assignments];
 if(batch.some(s=>s.args.some(v=>v===undefined)||(s.sql.match(/\?/g)||[]).length!==s.args.length||s.args.length>100))throw Error("IMPORT_BATCH_INVALID");
 return batch;
}
export function confirmImportBatch(plan,out){
 if(!Array.isArray(out)||out.length!==5||out.some(r=>r?.success!==true))throw Error("IMPORT_UNCONFIRMED");
 const counts=out.map(r=>r.meta?.changes);
 if(counts.every(n=>n===0))return {conflict:true};
 const assignments=new Set(plan.schedules.map(r=>JSON.stringify([r.address_id,r.person_id]))).size;
 if(counts[0]!==1||counts[1]!==plan.people.length||counts[2]!==plan.addresses.length||counts[3]!==plan.schedules.length||counts[4]!==assignments)throw Error("IMPORT_UNCONFIRMED");
 return {conflict:false,people:counts[1],addresses:counts[2],schedules:counts[3],assignments:counts[4]};
}
