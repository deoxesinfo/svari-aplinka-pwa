import {isAdminResponsible} from "../src/lib/task-instructions.mjs";
import {dayOutcome,canActOnDay,canCancelOnDay,isCancelledJob,undoTarget} from "../src/lib/job-day-outcomes.mjs";
import {selectedEntranceInfo,isStairJob,territoryAccessInfo} from "../src/lib/job-entrances.mjs";
import {reviewProjection} from "./job-review-contract.mjs";
import {applicationProjection} from "./application-projection.mjs";
import {overviewJobListView} from "../src/lib/application-access.mjs";
// P8 candidate: non-admin read isolation, never activated by this module alone.
const policies={"jobs":["jobs","calendar","photos","inspections","analytics"],"addresses":["addresses","analytics"],"people":["people","analytics"],"schedules":["calendar"],"overview":["overview"]};
function liveAddress(alias){return alias+".deleted_at IS NULL AND "+alias+".archived_at IS NULL AND "+alias+".status NOT IN('sustabdytas','nebeaptarnaujamas')";}
const safeFields={"jobs":["id","addressId","type","jobName","priority","status","date","startTime","instructions","gpsRequired","gpsRadiusMeters","completedAt","updatedAt","assignedPersonId","worker","managerId"],"addresses":["id","street","city","type","entrances","status","instructions","latitude","longitude","gpsLocationConfirmed","gpsProtectionEnabled","isPriority","stairwellVisitsPerWeek","territoryVisitsPerWeek","updatedAt"],"people":["id","name","role","status","position","positionTitle","employeeCode","updatedAt"],"schedules":["id","address_id","person_id","recurrence","service_types","stair_days","yard_days","single_date","start_date","start_time","active","updated_at"]};
export function canScopedRead(principal,kind,module){
 if(!principal||principal.ok!==true||!["worker","manager"].includes(principal.role)||typeof principal.user?.id!=="string"||!principal.user.id||typeof principal.organization?.id!=="string"||!principal.organization.id||!Object.hasOwn(policies,kind)||!policies[kind].includes(module)||!["view","edit"].includes(principal.permissions?.[module]))return false;
 if(module==="inspections"&&!["view","edit"].includes(principal.permissions?.jobs))return false;
 return true;
}
export function scopeRequest(entries){
 if(!Array.isArray(entries)||entries.some(e=>!Array.isArray(e)||e.length!==2||!["collection","module","after","id","presentation"].includes(e[0]))||new Set(entries.map(e=>e[0])).size!==entries.length)throw Error("SCOPE_QUERY_INVALID");
 const p=Object.fromEntries(entries),kind=p.collection,module=p.module,after=p.after??null,id=p.id??null;
 if(p.presentation!==undefined&&(p.presentation!=="shared"||!["jobs","addresses","people","schedules"].includes(kind)||module==="analytics"))throw Error("SCOPE_QUERY_INVALID");
 const valid=v=>typeof v==="string"&&/^[A-Za-z0-9_-]{1,128}$/.test(v);
 if(!Object.hasOwn(policies,kind)||!policies[kind].includes(module)||after!==null&&!valid(after)||id!==null&&!valid(id)||after!==null&&id!==null||kind==="overview"&&(after!==null||id!==null))throw Error("SCOPE_QUERY_INVALID");
 return {kind,module,after,id,...(p.presentation==="shared"?{presentation:"shared"}:{})};
}
export function scopedQuery(principal,input,sessionHash,accessSQL,today,requiredAccess="view"){
 const {kind,module,after,id}=input,shared=input.presentation==="shared";
 if(!["view","edit"].includes(requiredAccess)||requiredAccess==="edit"&&principal?.permissions?.[module]!=="edit"||!canScopedRead(principal,kind,module)||typeof sessionHash!=="string"||!sessionHash||typeof accessSQL!=="string"||!accessSQL)throw Error("SCOPE_DENIED");
 const role=principal.role,personRole=role==="worker"?"darbuotojas":"vadybininkas";
 // Recheck the session, exact role, permissions and personnel state in the very SELECT returning data.
 const dependent=module==="inspections"?" AND json_extract(x.permissions_json,'$.jobs') IN('view','edit')":"";
 const cte="WITH actor AS (SELECT x.userId AS user_id,x.organizationId AS org,pa.person_id,CASE WHEN json_extract(x.permissions_json,'$.addresses') IN('view','edit') THEN 1 ELSE 0 END AS address_visible,CASE WHEN json_extract(x.permissions_json,'$.jobs') IN('view','edit') THEN 1 ELSE 0 END AS jobs_visible,CASE WHEN json_extract(x.permissions_json,'$.calendar') IN('view','edit') THEN 1 ELSE 0 END AS calendar_visible,CASE WHEN json_extract(x.permissions_json,'$.jobs')='edit' THEN 1 ELSE 0 END AS jobs_edit,CASE WHEN json_extract(x.permissions_json,'$.calendar')='edit' THEN 1 ELSE 0 END AS calendar_edit FROM ("+accessSQL+") x JOIN sa_person_accounts pa ON pa.organization_id=x.organizationId AND pa.user_id=x.userId JOIN sa_people p ON p.organization_id=pa.organization_id AND p.id=pa.person_id WHERE x.userId=? AND x.organizationId=? AND x.role=? AND json_extract(x.permissions_json,?) "+(requiredAccess==="edit"?"='edit'":"IN('view','edit')")+" AND p.deleted_at IS NULL AND p.status IN('aktyvus','atostogos') AND json_extract(p.data_json,'$.role')=?"+dependent+") ";
 const args=[sessionHash,principal.user.id,principal.organization.id,role,"$."+module,personRole];
 let query,alias;
 if(shared){
  if(kind==="jobs"){alias="j";query="SELECT j.id,j.address_id,j.data_json,j.status,j.scheduled_date,j.updated_at,j.archived_at,j.deleted_at,a.person_id AS assigned_person_id,o.schedule_id,o.service AS schedule_service,o.work_date AS occurrence_date,CASE WHEN a.person_id=actor.person_id AND (a.user_id IS NULL OR a.user_id=actor.user_id) AND j.status=\'laukia\' THEN 1 ELSE 0 END AS own_completion_scope,CASE WHEN json_extract(j.data_json,'$.type')='patikrinimas' AND a.person_id IS NULL AND json_extract(j.data_json,'$.managerId')=actor.person_id AND (a.manager_user_id IS NULL OR a.manager_user_id=actor.user_id) AND j.status='laukia' AND j.archived_at IS NULL THEN 1 ELSE 0 END AS inspection_completion_scope,CASE WHEN d.deleted_at IS NULL AND d.archived_at IS NULL AND d.status NOT IN(\'sustabdytas\',\'nebeaptarnaujamas\') THEN 1 ELSE 0 END AS available_address,CASE WHEN actor.address_visible=1 THEN json_extract(d.data_json,\'$.street\') ELSE NULL END AS visible_street,CASE WHEN actor.address_visible=1 THEN json_extract(d.data_json,\'$.city\') ELSE NULL END AS visible_city,json_extract(d.data_json,\'$.gpsProtectionEnabled\') AS completion_gps_required,CASE WHEN actor.person_id=a.person_id AND (a.user_id IS NULL OR a.user_id=actor.user_id) AND j.status=\'laukia\' AND j.archived_at IS NULL AND actor.jobs_visible=1 THEN d.data_json ELSE NULL END AS assigned_address_json FROM actor JOIN sa_jobs j ON j.organization_id=actor.org JOIN sa_addresses d ON d.organization_id=j.organization_id AND d.id=j.address_id LEFT JOIN sa_job_account_assignments a ON a.organization_id=j.organization_id AND a.job_id=j.id LEFT JOIN sa_schedule_occurrences o ON o.organization_id=j.organization_id AND o.job_id=j.id WHERE j.deleted_at IS NULL AND d.deleted_at IS NULL AND json_extract(j.data_json,\'$._addressRemoved\') IS NULL";if(module==="photos")query+=" AND j.archived_at IS NULL AND "+liveAddress("d");if(module==="inspections")query+=" AND (json_extract(j.data_json,\'$.type\')=\'patikrinimas\' OR j.status=\'atlikta\')";}
  else if(kind==="addresses"){alias="d";query="SELECT d.id,d.data_json,d.status,d.updated_at,d.archived_at,d.deleted_at,(SELECT json_group_array(aa.person_id) FROM sa_address_assignments aa WHERE aa.organization_id=d.organization_id AND aa.address_id=d.id) AS assigned_person_ids FROM actor JOIN sa_addresses d ON d.organization_id=actor.org WHERE d.deleted_at IS NULL";}
  else if(kind==="people"){alias="p";query="SELECT p.id,p.data_json,p.status,p.updated_at,p.deleted_at FROM actor JOIN sa_people p ON p.organization_id=actor.org WHERE p.deleted_at IS NULL";}
  else if(kind==="schedules"){alias="s";query="SELECT s.id,s.address_id,s.person_id,s.recurrence,s.service_types,s.stair_days,s.yard_days,s.stair_entrance_numbers,s.single_date,s.start_date,s.start_time,s.travel_mode,s.company_pass,s.pass_valid_until,s.notes,s.active,s.created_at,s.updated_at FROM actor JOIN sa_schedule_rules s ON s.organization_id=actor.org JOIN sa_addresses d ON d.organization_id=s.organization_id AND d.id=s.address_id WHERE d.deleted_at IS NULL";}
  else throw Error("SCOPE_DENIED");
 }else if(module==="analytics"){
  if(kind==="jobs"){alias="j";query="SELECT j.id,j.address_id,j.data_json,j.status,j.scheduled_date,j.updated_at,j.archived_at,j.deleted_at,a.person_id AS assigned_person_id FROM actor JOIN sa_jobs j ON j.organization_id=actor.org LEFT JOIN sa_job_account_assignments a ON a.organization_id=j.organization_id AND a.job_id=j.id WHERE j.deleted_at IS NULL";}
  else if(kind==="addresses"){alias="d";query="SELECT d.id,d.data_json,d.status,d.updated_at,d.archived_at,d.deleted_at FROM actor JOIN sa_addresses d ON d.organization_id=actor.org WHERE d.deleted_at IS NULL";}
  else if(kind==="people"){alias="p";query="SELECT p.id,p.data_json,p.status,p.updated_at,p.deleted_at FROM actor JOIN sa_people p ON p.organization_id=actor.org WHERE p.deleted_at IS NULL";}
  else throw Error("SCOPE_DENIED");
 }else if(kind==="jobs"||kind==="overview"){
  alias="j";
  const cancelProjection=role==="manager"&&module==="calendar"&&principal.permissions.calendar==="edit"?",CASE WHEN actor.calendar_edit=1 THEN 1 ELSE 0 END AS cancel_scope":"";
  const ownCompletion=role==="worker"&&kind==="jobs"&&(module==="calendar"||module==="jobs")?",CASE WHEN a.person_id=actor.person_id AND (a.user_id IS NULL OR a.user_id=actor.user_id) AND j.status='laukia' THEN 1 ELSE 0 END AS own_completion_scope":"";
  const entranceProjection=role==="worker"&&kind==="jobs"&&module==="jobs"&&id!==null?",CASE WHEN a.person_id=actor.person_id AND (a.user_id IS NULL OR a.user_id=actor.user_id) AND j.status=\'laukia\' THEN d.data_json ELSE NULL END AS assigned_address_json":"";
  query="SELECT j.id,j.address_id,j.data_json,j.status,j.scheduled_date,j.updated_at,j.archived_at,j.deleted_at,a.person_id AS assigned_person_id,CASE WHEN actor.address_visible=1 THEN json_extract(d.data_json,'$.street') ELSE NULL END AS visible_street,CASE WHEN actor.address_visible=1 THEN json_extract(d.data_json,'$.city') ELSE NULL END AS visible_city,actor.jobs_visible AS jobs_visible,actor.calendar_visible AS calendar_visible,CASE WHEN actor.address_visible=1 THEN json_extract(d.data_json,'$.latitude') ELSE NULL END AS visible_latitude,CASE WHEN actor.address_visible=1 THEN json_extract(d.data_json,'$.longitude') ELSE NULL END AS visible_longitude,CASE WHEN actor.address_visible=1 THEN json_extract(d.data_json,'$.gpsLocationConfirmed') ELSE NULL END AS visible_pin,CASE WHEN actor.address_visible=1 THEN json_extract(d.data_json,'$.isPriority') ELSE NULL END AS visible_priority,json_extract(d.data_json,'$.gpsProtectionEnabled') AS completion_gps_required"+cancelProjection+entranceProjection+ownCompletion+" FROM actor JOIN sa_jobs j ON j.organization_id=actor.org JOIN sa_addresses d ON d.organization_id=j.organization_id AND d.id=j.address_id LEFT JOIN sa_job_account_assignments a ON a.organization_id=j.organization_id AND a.job_id=j.id WHERE j.deleted_at IS NULL AND "+(module==="calendar"?"(j.archived_at IS NULL OR EXISTS(SELECT 1 FROM json_each(COALESCE(json_extract(j.data_json,'$.history'),'[]')) h WHERE json_extract(h.value,'$.workAction')='cancelled' AND json_extract(h.value,'$.at')=j.archived_at))":"j.archived_at IS NULL")+" AND "+liveAddress("d");
  if(module==="inspections")query+=" AND (json_extract(j.data_json,'$.type')='patikrinimas' OR j.status='atlikta')";
  if(kind==="overview"){
   if(typeof today!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(today))throw Error("SCOPE_QUERY_INVALID");
   query+=" AND (j.scheduled_date=? OR (j.status='laukia' AND j.scheduled_date<?))";args.push(today,today);
  }
 }else if(kind==="addresses"){
  alias="d";
  query="SELECT d.id,d.data_json,d.status,d.updated_at,d.archived_at,d.deleted_at FROM actor JOIN sa_addresses d ON d.organization_id=actor.org WHERE "+liveAddress("d");
 }else if(kind==="people"){
  alias="p";query="SELECT p.id,p.data_json,p.status,p.updated_at,p.deleted_at FROM actor JOIN sa_people p ON p.organization_id=actor.org WHERE p.deleted_at IS NULL";
 }else if(kind==="schedules"){
  alias="s";query="SELECT s.id,s.address_id,s.person_id,s.recurrence,s.service_types,s.stair_days,s.yard_days,s.single_date,s.start_date,s.start_time,s.travel_mode,s.company_pass,s.pass_valid_until,s.notes,s.active,s.created_at,s.updated_at FROM actor JOIN sa_schedule_rules s ON s.organization_id=actor.org JOIN sa_addresses d ON d.organization_id=s.organization_id AND d.id=s.address_id WHERE s.active=1 AND "+liveAddress("d");
 }else throw Error("SCOPE_DENIED");
 if(id!==null){query+=" AND "+alias+".id=?";args.push(id);}
 if(after!==null){query+=" AND "+alias+".id COLLATE BINARY > ?";args.push(after);}
 query+=" ORDER BY "+alias+".id COLLATE BINARY LIMIT ?";args.push(kind==="overview"?1001:id!==null?2:101);
 // The actor is at most one row (current access LIMIT 1 and unique person-account).
 // Materialize it inside this SQL statement only. A scalar tenant constraint lets SQLite
 // stream the existing (organization_id,id) index instead of sorting every remaining job.
 // The actor join and all visibility, role, session, cursor and completion predicates stay.
 if(kind==="jobs"||kind==="overview"){
  const from="FROM actor JOIN sa_jobs j ON j.organization_id=actor.org";
  const where="WHERE j.deleted_at";
  if(!query.includes(from)||!query.includes(where))throw Error("SCOPE_QUERY_INVALID");
  query=query.replace(from,"FROM sa_jobs j CROSS JOIN actor ON j.organization_id=actor.org")
   .replace(where,"WHERE j.organization_id=(SELECT org FROM actor) AND j.deleted_at");
  return {sql:cte.replace("WITH actor AS (","WITH actor AS MATERIALIZED (")+query,args};
 }
 return {sql:cte+query,args};
}
export function projectAnalytics(kind,item){
 const fields={jobs:["id","addressId","type","date","status","completedAt","assignedPersonId","archivedAt"],addresses:["id","type","status","createdAt","serviceStartedAt","serviceEndedAt","archivedAt"],people:["id","name","role","status","startedAt","endedAt"]};
 if(!Object.hasOwn(fields,kind)||typeof item?.id!=="string")throw Error("SCOPE_ROW_INVALID");
 const out=Object.fromEntries(fields[kind].filter(k=>Object.hasOwn(item,k)).map(k=>[k,item[k]]));
 if(kind==="people"&&Array.isArray(item.employmentPeriods))out.employmentPeriods=item.employmentPeriods.map(p=>({startedAt:p.startedAt,endedAt:p.endedAt}));
 return out;
}
export function projectScoped(kind,item){
 if(!Object.hasOwn(safeFields,kind)||!item||typeof item.id!=="string")throw Error("SCOPE_ROW_INVALID");
 return Object.fromEntries(safeFields[kind].filter(k=>Object.hasOwn(item,k)).map(k=>[k,item[k]]));
}
export function scopePage(input,result,parseRow,today,principal=null){
 if(result?.success!==true||!Array.isArray(result.results)||typeof parseRow!=="function")throw Error("SCOPE_UNCONFIRMED");
 const {kind,after,id}=input,max=kind==="overview"?1000:id!==null?1:101;
 if(result.results.length>max)throw Error("SCOPE_UNCONFIRMED");
 let previous=after;
 for(const r of result.results){if(typeof r?.id!=="string"||!/^[A-Za-z0-9_-]{1,128}$/.test(r.id)||previous!==null&&r.id<=previous||id!==null&&r.id!==id)throw Error("SCOPE_UNCONFIRMED");previous=r.id;}
 if(kind==="overview"){
  const jobs=result.results.map(r=>parseRow("jobs",r));
  const done=jobs.filter(j=>j.status==="atlikta").length;
  const summary={all:jobs.length,done,pending:jobs.length-done,overdue:jobs.filter(j=>j.status==="laukia"&&j.date<today).length};
  const canList=overviewJobListView(principal)&&result.results.every(r=>r.jobs_visible===1||principal?.role==="manager"&&r.calendar_visible===1);
  if(!canList)return {ok:true,date:today,summary};
  const list=jobs.map((j,i)=>{const r=result.results[i],item={id:j.id,date:j.date,type:j.type,status:j.status,worker:j.worker??"",assignedPersonId:typeof j.assignedPersonId==="string"?j.assignedPersonId:undefined,managerId:typeof j.managerId==="string"?j.managerId:undefined,adminResponsible:isAdminResponsible(j)};if(["view","edit"].includes(principal?.permissions?.addresses)){if(typeof r.visible_street==="string")item.street=r.visible_street;if(typeof r.visible_city==="string")item.city=r.visible_city;}return item;});
  return {ok:true,date:today,summary,jobs:list};
 }
 const items=result.results.slice(0,100).map(r=>{const parsed=parseRow(kind,r);if(input.presentation==="shared")return applicationProjection(kind,parsed,principal,input.module,r);if(input.module==="analytics")return projectAnalytics(kind,parsed);const item=projectScoped(kind,parsed);if(kind==="jobs"&&["view","edit"].includes(principal?.permissions?.addresses)){if(typeof r.visible_street==="string"&&r.visible_street.trim())item.street=r.visible_street;if(typeof r.visible_city==="string"&&r.visible_city.trim())item.city=r.visible_city;if(typeof r.visible_latitude==="number"&&typeof r.visible_longitude==="number"){item.latitude=r.visible_latitude;item.longitude=r.visible_longitude;item.gpsLocationConfirmed=r.visible_pin===1;}item.isPriority=r.visible_priority===1;}if(kind==="people"&&principal?.permissions?.people==="edit")item.phone=parsed.phone??"";if(input.module==="inspections")item.inspection=parsed.inspection??null;if(kind==="jobs"&&moduleIsJobDetail(input)&&principal?.role==="worker"&&typeof r.assigned_address_json==="string"){const address=JSON.parse(r.assigned_address_json);if(isStairJob(parsed.type)&&Array.isArray(parsed.entranceNumbers))item.assignedEntrances=selectedEntranceInfo(address,parsed.entranceNumbers);const territory=territoryAccessInfo(address,parsed.type,parsed.entranceNumbers);if(territory)item.assignedTerritoryAccess=territory;if(typeof address.waterLocation==="string"&&address.waterLocation)item.assignedWaterLocation=address.waterLocation;if(typeof address.toolLocation==="string"&&address.toolLocation)item.assignedToolLocation=address.toolLocation;}if(kind==="jobs"&&principal?.role==="worker"&&["calendar","jobs"].includes(input.module))item.canCompleteOwn=r.own_completion_scope===1;if(kind==="jobs"&&input.module==="calendar"){if(parsed.tabelisCompletion)item.tabelisCompletion={partialEntrances:parsed.tabelisCompletion.partialEntrances===true,partialTerritory:parsed.tabelisCompletion.partialTerritory===true};if(isCancelledJob(parsed))item.archivedAt=parsed.archivedAt;item.history=(parsed.history??[]).filter(h=>["missed","undoMissed","cancelled","completed","reopened"].includes(h.workAction)).map(h=>Object.fromEntries(["at","workAction","workDay","undoOf"].filter(k=>typeof h[k]==="string").map(k=>[k,h[k]])));item.todayOutcome=dayOutcome(parsed,today,today);if(principal?.role==="manager"&&principal.permissions.calendar==="edit"){item.canCancelOverdue=r.cancel_scope===1&&canCancelOnDay(parsed,today,today);item.canManageOutcome=r.cancel_scope===1&&canActOnDay(parsed,today,today);item.canCompleteDirect=item.canManageOutcome&&r.completion_gps_required!==1&&parsed.gpsRequired!==true;item.canTransfer=r.cancel_scope===1&&parsed.status==="laukia"&&!parsed.archivedAt&&["view","edit"].includes(principal.permissions.people);item.canUndoOutcome=r.cancel_scope===1&&!parsed.archivedAt;if(r.cancel_scope===1){if(["view","edit"].includes(principal.permissions.inspections))item.inspection=parsed.inspection??null;item.entranceNumbers=Array.isArray(parsed.entranceNumbers)?parsed.entranceNumbers:[];item.canUndoScope=!parsed.archivedAt&&!(["patikrinta","taisyti"].includes(parsed.inspection)&&parsed.status==="atlikta");}}}return kind==="jobs"&&moduleIsJobDetail(input)&&principal?.role==="manager"?{...item,...reviewProjection(parsed,["view","edit"].includes(principal.permissions?.inspections))}:item;});
 return {ok:true,collection:kind,items,next:result.results.length===101?items.at(-1).id:null};
}

function moduleIsJobDetail(input){return input.module==="jobs"&&input.id!==null;}
