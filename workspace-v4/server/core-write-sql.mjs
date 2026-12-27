import {applicationWriteAllowed,applicationWriteGuard} from "./application-write-contract.mjs";
// Fixed SQL statements built only from validated server plans. No raw client SQL or tenant.
const tableMap={"addresses":"sa_addresses","jobs":"sa_jobs"};
export function buildWriteBatch(plan,context,accessSQL){
 const {org,actor,sessionHash,auditId,state}=context,{record:r,entity,action,expectedUpdatedAt}=plan;
 const table=tableMap[entity];if(!table||!r||!r.id||!["create","update","archive","restore","delete","restoreDeleted","status","comment","inspection","missed","transfer","cancelOverdue","undoOutcome"].includes(action))throw Error("CORE_PLAN_INVALID");
 const creating=action==="create",transfer=entity==="jobs"&&action==="transfer",assignment=entity==="jobs"&&["create","update","transfer"].includes(action);
 const principal=context.principal,newPerson=context.newPerson??null;
 const capability=newPerson?"temporaryTransfer":action;
 if(newPerson&&(!transfer||!applicationWriteAllowed(principal,"jobs",capability)||newPerson.id!==r.assignedPersonId||newPerson.data?.temporaryWorker!==true))throw Error("CORE_PLAN_INVALID");
 const restricted=principal&&principal.role!=="admin";
 if(restricted&&(!applicationWriteAllowed(principal,entity,capability)||principal.user.id!==actor||principal.organization.id!==org))throw Error("CORE_ACCESS_DENIED");
 const scoped=restricted?applicationWriteGuard(principal,entity,capability,r.id,sessionHash,accessSQL):null;
 const guard=[scoped?"EXISTS("+scoped.sql+")":"EXISTS(SELECT 1 FROM ("+accessSQL+") actor WHERE actor.userId=? AND actor.organizationId=? AND actor.role='admin')"],args=scoped?[...scoped.args]:[sessionHash,actor,org];
 if(creating){guard.push("NOT EXISTS(SELECT 1 FROM "+table+" WHERE id=?)");args.push(r.id);}
 else{guard.push("EXISTS(SELECT 1 FROM "+table+" WHERE organization_id=? AND id=? AND updated_at=?"+(entity==="jobs"?" AND json_extract(data_json,'$._jobPurgePending') IS NULL":"")+")");args.push(org,r.id,expectedUpdatedAt);}
 const auditExists="EXISTS(SELECT 1 FROM sa_activity_log l WHERE l.id=? AND l.organization_id=? AND l.subject_type=? AND l.subject_id=?)",subject=entity==="addresses"?"address":"job",auditArgs=[auditId,org,subject,r.id];
 let cascadeWhere,cascadeArgs,historyText;
 if(entity==="addresses"&&["create","update"].includes(action)){
  const old=state.addresses.find(a=>a.id===r.id)?.planPhotoIds??[],added=(r.planPhotoIds??[]).filter(id=>!old.includes(id));
  for(const id of added){guard.push("EXISTS(SELECT 1 FROM sa_photo_metadata m JOIN sa_v4_media_uploads i ON i.id=m.id AND i.organization_id=m.organization_id AND i.job_id=m.job_id AND i.address_id=m.address_id AND i.state='committed' WHERE m.organization_id=? AND m.address_id=? AND m.id=? AND m.trashed_at IS NULL AND m.purged_at IS NULL)");args.push(org,r.id,id);}
 }
 if(entity==="addresses"&&plan.cascade){
  const c=plan.cascade;
  if(c.mode==="suspend"){cascadeWhere="organization_id=? AND address_id=? AND deleted_at IS NULL AND archived_at IS NULL AND status='laukia' AND scheduled_date>=?";cascadeArgs=[org,r.id,c.today];historyText="Būsimas darbas sustabdytas kartu su adresu";}
  else if(c.mode==="restore"){cascadeWhere="organization_id=? AND address_id=? AND deleted_at IS NULL AND archived_at=? AND json_extract(data_json,'$.archivedByAddressAt')=? AND json_extract(data_json,'$._jobPurgePending') IS NULL";cascadeArgs=[org,r.id,c.archiveAt,c.archiveAt];historyText="Būsimas darbas grąžintas atkūrus adresą";}
  else throw Error("CORE_CASCADE_INVALID");
  guard.push("NOT EXISTS(SELECT 1 FROM sa_jobs WHERE "+cascadeWhere+" AND ((json_type(data_json,'$.history') IS NOT NULL AND json_type(data_json,'$.history')<>'array') OR json_array_length(data_json,'$.history')>=2000))");args.push(...cascadeArgs);
 }
 if(entity==="jobs"&&(assignment||["restore","restoreDeleted","inspection","missed","cancelOverdue","undoOutcome"].includes(action)||action==="status"&&r.status==="atlikta")){
  const a=state.addresses.find(x=>x.id===r.addressId);
  if(!a)throw Error("CORE_PLAN_ADDRESS_MISSING");
  guard.push("EXISTS(SELECT 1 FROM sa_addresses WHERE organization_id=? AND id=? AND updated_at=? AND archived_at IS NULL AND deleted_at IS NULL)");args.push(org,a.id,a.updatedAt);
 }
 if(assignment){
  for(const id of [r.assignedPersonId,...(transfer?[]:[r.managerId])].filter(Boolean)){
   const p=state.people.find(x=>x.id===id);if(!p)throw Error("CORE_PLAN_PERSON_MISSING");
   if(newPerson&&id===newPerson.id){guard.push("NOT EXISTS(SELECT 1 FROM sa_people WHERE id=? OR organization_id=? AND (json_extract(data_json,'$.normalizedName')=? OR lower(trim(json_extract(data_json,'$.name')))=lower(?) OR (?<>'' AND replace(replace(replace(replace(replace(replace(coalesce(json_extract(data_json,'$.phone'),''),'+',''),' ',''),'-',''),'(',''),')',''),'.','')=?) OR (?<>'' AND lower(trim(json_extract(data_json,'$.contactEmail')))=?)))");const phone=newPerson.data.phone.replace(/\D/g,""),email=newPerson.data.contactEmail.toLowerCase();args.push(id,org,newPerson.data.normalizedName,newPerson.data.name,phone,phone,email,email);continue;}
   guard.push("EXISTS(SELECT 1 FROM sa_people WHERE organization_id=? AND id=? AND updated_at=? AND deleted_at IS NULL"+(transfer?" AND status=\x27aktyvus\x27 AND json_extract(data_json,\x27$.role\x27)=\x27darbuotojas\x27":"")+")");args.push(org,p.id,p.updatedAt);
  }
 }
 const statements=[{kind:"audit",sql:"INSERT INTO sa_activity_log(id,organization_id,actor_id,action,subject_type,subject_id,details_json) SELECT ?,?,?,?,?,?,? WHERE "+guard.join(" AND "),args:[auditId,org,actor,subject+"."+action,subject,r.id,JSON.stringify({...(!newPerson?{}:{temporaryPersonId:newPerson.id}),...(entity==="jobs"&&(creating||transfer||action==="update"&&state.jobs?.some(j=>j.id===r.id&&(j.assignedPersonId!==r.assignedPersonId||j.managerId!==r.managerId||String(j.instructions||"").split("\n").includes("Atsakingas: Administratorius")!==String(r.instructions||"").split("\n").includes("Atsakingas: Administratorius"))))?{assignmentChanged:true}:{})}),...args]}];
 const {id,updatedAt,status,archivedAt,deletedAt,addressId,date,assignedPersonId,assignedPersonIds,scheduleId,scheduleService,occurrenceDate,...data}=r;
 const payload=JSON.stringify(data);
 if(entity==="addresses"){
  if(plan.territoryPatch){
   const entries=Object.entries(plan.territoryPatch);
   if(action!=="update"||!entries.length||entries.some(([k,v])=>!["territoryAreaM2","propertyAdministrator","propertyAdministratorOther","territoryAreaOutdated","territoryObservations"].includes(k)||v===undefined))throw Error("CORE_PLAN_INVALID");
   statements.push({kind:"write",sql:"UPDATE sa_addresses SET data_json=json_set(data_json,"+entries.map(()=> "?,json(?)").join(",")+"),updated_at=? WHERE organization_id=? AND id=? AND updated_at=? AND archived_at IS NULL AND deleted_at IS NULL AND "+auditExists,args:[...entries.flatMap(([k,v])=>["$."+k,JSON.stringify(v)]),updatedAt,org,id,expectedUpdatedAt,...auditArgs]});
  }else statements.push(creating?{kind:"write",sql:"INSERT INTO sa_addresses(id,organization_id,data_json,status,updated_at,archived_at,deleted_at) SELECT ?,?,?,?,?,?,? WHERE "+auditExists,args:[id,org,payload,status,updatedAt,archivedAt??null,deletedAt??null,...auditArgs]}:{kind:"write",sql:"UPDATE sa_addresses SET data_json=?,status=?,updated_at=?,archived_at=?,deleted_at=? WHERE organization_id=? AND id=? AND updated_at=? AND "+auditExists,args:[payload,status,updatedAt,archivedAt??null,deletedAt??null,org,id,expectedUpdatedAt,...auditArgs]});
  if(cascadeWhere){
   const c=plan.cascade;
   const appended="json_set(data_json,'$.history',json(json_insert(COALESCE(json_extract(data_json,'$.history'),'[]'),'$[#]',json_object('at',?,'text',?))))";
   const json=c.mode==="suspend"?"json_set("+appended+",'$.archivedByAddressAt',?)":"json_remove("+appended+",'$.archivedByAddressAt')";
   statements.push({kind:"cascade",sql:"UPDATE sa_jobs SET data_json="+json+", archived_at=?,updated_at=CASE WHEN updated_at>=? THEN strftime('%Y-%m-%dT%H:%M:%fZ',updated_at,'+0.001 seconds') ELSE ? END WHERE "+cascadeWhere+" AND "+auditExists,args:[c.at,historyText,...(c.mode==="suspend"?[c.at]:[]),c.mode==="suspend"?c.at:null,c.at,c.at,...cascadeArgs,...auditArgs]});
  }
  statements.push({kind:"readback",sql:"SELECT id,data_json,status,updated_at,archived_at,deleted_at FROM sa_addresses WHERE organization_id=? AND id=? AND updated_at=? AND "+auditExists,args:[org,id,updatedAt,...auditArgs]});
 }else{
  if(action==="cancelOverdue"){
   statements.push({kind:"write",sql:"UPDATE sa_jobs SET data_json=json_set(data_json,'$.history',json(?)),archived_at=?,updated_at=? WHERE organization_id=? AND id=? AND updated_at=? AND "+auditExists,args:[JSON.stringify(r.history),archivedAt,updatedAt,org,id,expectedUpdatedAt,...auditArgs]});
  }else if(transfer||action==="missed"){
   const patch=transfer?"json_set(data_json,\x27$.worker\x27,?,\x27$.tabelisPlan\x27,json(?),\x27$.history\x27,json(?))":"json_set(data_json,\x27$.history\x27,json(?))";
   statements.push({kind:"write",sql:"UPDATE sa_jobs SET data_json="+patch+",updated_at=? WHERE organization_id=? AND id=? AND updated_at=? AND "+auditExists,args:[...(transfer?[r.worker,JSON.stringify(r.tabelisPlan??null)]:[]),JSON.stringify(r.history),updatedAt,org,id,expectedUpdatedAt,...auditArgs]});
  }else if(action==="comment"||action==="inspection"){
   const patch=action==="comment"?"json_set(data_json,'$.comments',json(?))":"json_set(data_json,'$.inspection',?,'$.history',json(?))";
   const values=action==="comment"?[JSON.stringify(r.comments)]:[r.inspection,JSON.stringify(r.history)];
   statements.push({kind:"write",sql:"UPDATE sa_jobs SET data_json="+patch+",updated_at=? WHERE organization_id=? AND id=? AND updated_at=? AND "+auditExists,args:[...values,updatedAt,org,id,expectedUpdatedAt,...auditArgs]});
  }else statements.push(creating?{kind:"write",sql:"INSERT INTO sa_jobs(id,organization_id,address_id,data_json,status,scheduled_date,updated_at,archived_at,deleted_at) SELECT ?,?,?,?,?,?,?,?,? WHERE "+auditExists,args:[id,org,addressId,payload,status,date,updatedAt,archivedAt??null,deletedAt??null,...auditArgs]}:{kind:"write",sql:"UPDATE sa_jobs SET address_id=?,data_json=?,status=?,scheduled_date=?,updated_at=?,archived_at=?,deleted_at=? WHERE organization_id=? AND id=? AND updated_at=? AND "+auditExists,args:[addressId,payload,status,date,updatedAt,archivedAt??null,deletedAt??null,org,id,expectedUpdatedAt,...auditArgs]});
  if(assignment){
   if(newPerson)statements.push({kind:"temporaryPerson",sql:"INSERT INTO sa_people(id,organization_id,data_json,status,updated_at) SELECT ?,?,?,?,? WHERE "+auditExists,args:[newPerson.id,org,JSON.stringify(newPerson.data),newPerson.status,newPerson.updatedAt,...auditArgs]});
   const accountSQL=role=>"(SELECT pa.user_id FROM sa_person_accounts pa JOIN sa_memberships m ON m.organization_id=pa.organization_id AND m.user_id=pa.user_id JOIN sa_account_directory d ON d.organization_id=m.organization_id AND d.user_id=m.user_id JOIN sa_users u ON u.id=m.user_id WHERE pa.organization_id=? AND pa.person_id=? AND m.role='"+role+"' AND m.active=1 AND d.suspended_at IS NULL AND d.deleted_at IS NULL AND (d.activation_required=0 OR d.activation_completed_at IS NOT NULL) AND u.suspended_at IS NULL AND u.deleted_at IS NULL LIMIT 1)";
   if(transfer)statements.push({kind:"assignment",sql:"INSERT INTO sa_job_account_assignments(organization_id,job_id,person_id,user_id) SELECT ?,?,?,"+accountSQL("worker")+" WHERE "+auditExists+" ON CONFLICT(organization_id,job_id) DO UPDATE SET person_id=excluded.person_id,user_id=excluded.user_id",args:[org,id,assignedPersonId,org,assignedPersonId,...auditArgs]});
   else statements.push({kind:"assignment",sql:"INSERT INTO sa_job_account_assignments(organization_id,job_id,person_id,user_id,manager_user_id) SELECT ?,?,?,"+accountSQL("worker")+","+accountSQL("manager")+" WHERE "+auditExists+" ON CONFLICT(organization_id,job_id) DO UPDATE SET person_id=excluded.person_id,user_id=excluded.user_id,manager_user_id=excluded.manager_user_id",args:[org,id,assignedPersonId??null,org,assignedPersonId??null,org,r.managerId??null,...auditArgs]});
  }
  statements.push({kind:"readback",sql:"SELECT j.id,j.address_id,j.data_json,j.status,j.scheduled_date,j.updated_at,j.archived_at,j.deleted_at,a.person_id AS assigned_person_id FROM sa_jobs j LEFT JOIN sa_job_account_assignments a ON a.organization_id=j.organization_id AND a.job_id=j.id WHERE j.organization_id=? AND j.id=? AND j.updated_at=? AND "+auditExists,args:[org,id,updatedAt,...auditArgs]});
 }
 if(statements.length>5||statements.some(s=>(s.sql.match(/\?/g)||[]).length!==s.args.length||s.args.some(v=>v===undefined)||s.args.length>100))throw Error("CORE_BATCH_INVALID");
 return statements;
}
export function validateWriteResults(statements,results){
 if(!Array.isArray(results)||results.length!==statements.length||results.some(r=>r?.success!==true))throw Error("CORE_WRITE_UNCONFIRMED");
 const a=results[0].meta?.changes,w=results[1].meta?.changes;
 if(a===0&&w===0&&results.slice(2).every((r,i)=>statements[i+2].kind==="readback"?Array.isArray(r.results)&&r.results.length===0:r.meta?.changes===0))return {conflict:true};
 if(a!==1||w!==1)throw Error("CORE_WRITE_UNCONFIRMED");
 const temporary=statements.findIndex(s=>s.kind==="temporaryPerson");if(temporary>=0&&results[temporary].meta?.changes!==1)throw Error("CORE_ASSIGNMENT_UNCONFIRMED");
 const idx=statements.findIndex(s=>s.kind==="assignment");
 if(idx>=0&&results[idx].meta?.changes!==1)throw Error("CORE_ASSIGNMENT_UNCONFIRMED");
 const c=statements.findIndex(s=>s.kind==="cascade"),affected=c<0?0:results[c].meta?.changes;
 if(!Number.isSafeInteger(affected)||affected<0)throw Error("CORE_WRITE_UNCONFIRMED");
 const rows=results.at(-1).results;if(!Array.isArray(rows)||rows.length!==1)throw Error("CORE_WRITE_UNCONFIRMED");
 return {conflict:false,row:rows[0],affectedJobs:affected};
}
