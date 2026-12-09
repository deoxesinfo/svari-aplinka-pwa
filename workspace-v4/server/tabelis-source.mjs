import {monthDays,makeTabelis} from "../src/lib/tabelis-report.mjs";
import {workDay} from "../src/lib/job-day-outcomes.mjs";
// Use the same plain SELECT pattern as the existing core collections. No cross-collection CTE,
// UNION of large result sets, materialized temporary tables, or new schema is needed for reads.
// Only minimal accounting fields are returned. Archive rows are intentionally included.
const KINDS=["jobs","people","addresses","schedules"];
export function tabelisReadQueries(month,org,actor,sessionHash,accessSQL,today=workDay()){
 const includeActive=month>=today.slice(0,7),days=monthDays(month),from=days[0],to=days.at(-1),prev=new Date(Date.parse(from+"T00:00:00Z")-86400000).toISOString().slice(0,10),next=new Date(Date.parse(to+"T00:00:00Z")+2*86400000).toISOString().slice(0,10);
 const auth="EXISTS(SELECT 1 FROM ("+accessSQL+") a WHERE a.organizationId=? AND a.userId=? AND a.role='admin')",authArgs=[sessionHash,org,actor];
 const statement=(kind,projection,relation,scope,filter="",params=[],limit=2001)=>({kind,sql:projection+" FROM "+relation+" WHERE "+scope+"=? AND "+auth+filter+" ORDER BY "+(kind==="jobs"?"j.id":kind==="people"?"p.id":kind==="addresses"?"d.id":"id")+" COLLATE BINARY LIMIT "+limit,args:[org,...authArgs,...params]});
 return {guard:{sql:"SELECT 1 AS allowed WHERE "+auth,args:authArgs},parts:[
 statement("jobs","SELECT j.id AS id,json_object('id',j.id,'addressId',j.address_id,'date',j.scheduled_date,'type',json_extract(j.data_json,'$.type'),'worker',json_extract(j.data_json,'$.worker'),'assignedPersonId',a.person_id,'retainedPersonId',json_extract(j.data_json,'$.tabelisRetainedPersonId'),'scheduleId',o.schedule_id,'status',j.status,'updatedAt',j.updated_at,'archivedAt',j.archived_at,'deletedAt',j.deleted_at,'removed',json_extract(j.data_json,'$._addressRemoved'),'completedAt',json_extract(j.data_json,'$.completedAt'),'tabelisPlan',json_extract(j.data_json,'$.tabelisPlan'),'tabelisCompletion',json_extract(j.data_json,'$.tabelisCompletion'),'history',json((SELECT coalesce(json_group_array(json_object('at',json_extract(CASE WHEN h.type='object' THEN h.value ELSE '{}' END,'$.at'),'workAction',json_extract(CASE WHEN h.type='object' THEN h.value ELSE '{}' END,'$.workAction'),'workDay',json_extract(CASE WHEN h.type='object' THEN h.value ELSE '{}' END,'$.workDay'),'personId',coalesce(json_extract(CASE WHEN h.type='object' THEN h.value ELSE '{}' END,'$.personId'),json_extract(CASE WHEN h.type='object' THEN h.value ELSE '{}' END,'$.tabelis.personId')),'personName',coalesce(json_extract(CASE WHEN h.type='object' THEN h.value ELSE '{}' END,'$.personName'),json_extract(CASE WHEN h.type='object' THEN h.value ELSE '{}' END,'$.tabelis.personName')),'fromPersonId',json_extract(CASE WHEN h.type='object' THEN h.value ELSE '{}' END,'$.fromPersonId'),'fromPersonName',json_extract(CASE WHEN h.type='object' THEN h.value ELSE '{}' END,'$.fromPersonName'),'undoOf',json_extract(CASE WHEN h.type='object' THEN h.value ELSE '{}' END,'$.undoOf'),'target',json_extract(CASE WHEN h.type='object' THEN h.value ELSE '{}' END,'$.target'))),'[]') FROM json_each(j.data_json,'$.history') h WHERE json_extract(CASE WHEN h.type='object' THEN h.value ELSE '{}' END,'$.workAction') IS NOT NULL))) AS item","sa_jobs j LEFT JOIN sa_job_account_assignments a ON a.organization_id=j.organization_id AND a.job_id=j.id LEFT JOIN sa_schedule_occurrences o ON o.organization_id=j.organization_id AND o.job_id=j.id","j.organization_id"," AND "+"json_extract(j.data_json,'$.type') IN('laiptine','teritorija','abu') AND (j.scheduled_date BETWEEN ? AND ? OR substr(json_extract(j.data_json,'$.completedAt'),1,10) BETWEEN ? AND ? OR EXISTS(SELECT 1 FROM json_each(j.data_json,'$.history') h WHERE json_extract(CASE WHEN h.type='object' THEN h.value ELSE '{}' END,'$.workDay') BETWEEN ? AND ?))",[from,to,prev,next,from,to],5001),
 statement("people","SELECT p.id AS id,json_object('id',p.id,'name',json_extract(p.data_json,'$.name'),'role',json_extract(p.data_json,'$.role'),'status',p.status,'temporaryWorker',json_extract(p.data_json,'$.temporaryWorker'),'deletedAt',p.deleted_at) AS item","sa_people p","p.organization_id"),
 statement("addresses","SELECT d.id AS id,json_object('id',d.id,'name',coalesce(json_extract(d.data_json,'$.street'),'')||', '||coalesce(json_extract(d.data_json,'$.city'),''),'type',json_extract(d.data_json,'$.type'),'entrances',CASE WHEN json_type(d.data_json,'$.entranceDetails')='array' THEN json_array_length(d.data_json,'$.entranceDetails') ELSE json_extract(d.data_json,'$.entrances') END,'status',d.status,'archivedAt',d.archived_at,'deletedAt',d.deleted_at,'serviceEndedAt',json_extract(d.data_json,'$.serviceEndedAt'),'assignedPersonIds',json((SELECT coalesce(json_group_array(person_id),'[]') FROM (SELECT aa.person_id FROM sa_address_assignments aa WHERE aa.organization_id=d.organization_id AND aa.address_id=d.id ORDER BY aa.person_id)))) AS item","sa_addresses d","d.organization_id"),
 statement("schedules","SELECT id,json_object('id',id,'addressId',address_id,'personId',person_id,'recurrence',recurrence,'serviceTypes',json(service_types),'stairDays',json(stair_days),'yardDays',json(yard_days),'singleDate',single_date,'startDate',start_date,'active',active) AS item","sa_schedule_rules","organization_id"," AND active=1"+(includeActive?"":" AND 0=1"))
 ]};
}
// Only the final month-confirmation write needs an atomic SQL comparison of the full source.
// It uses the same projections, sorted identically to the independent reads.
export function tabelisSourceQuery(month,org,actor,sessionHash,accessSQL,today=workDay(),rows=false){
 const {guard,parts}=tabelisReadQueries(month,org,actor,sessionHash,accessSQL,today);
 if(rows)return {sql:"SELECT 0 AS kind,'' AS id,'' AS item WHERE EXISTS("+guard.sql+") UNION ALL "+parts.map((p,i)=>"SELECT "+(i+1)+" AS kind,id,json(item) AS item FROM ("+p.sql+")").join(" UNION ALL ")+" ORDER BY kind,id",args:[...guard.args,...parts.flatMap(p=>p.args)]};
 return {sql:"SELECT json_object("+parts.map(p=>"'"+p.kind+"',json((SELECT coalesce(json_group_array(json(item)),'[]') FROM ("+p.sql+")))").join(",")+") AS source WHERE EXISTS("+guard.sql+")",args:[...parts.flatMap(p=>p.args),...guard.args]};
}
export function sourceFromCollections(results){
 if(!Array.isArray(results)||results.length!==4)throw Error("TABELIS_SOURCE_INVALID");
 return sourceFromRows({success:true,results:[{kind:0,id:"",item:""},...results.flatMap((r,i)=>{
 if(r?.success!==true||!Array.isArray(r.results))throw Error("TABELIS_SOURCE_INVALID");
 return r.results.map(row=>({kind:i+1,id:row.id,item:row.item}));
 })]});
}
export function sourceFromRows(result){
 if(result?.success!==true||!Array.isArray(result.results)||result.results[0]?.kind!==0||result.results[0]?.id!==""||result.results[0]?.item!=="")throw Error("TABELIS_SOURCE_DENIED");
 const groups=[[],[],[],[]],limits=[5000,2000,2000,2000],last=["","","",""];let bytes=0,previousKind=0;
 for(const row of result.results.slice(1)){
  const i=row.kind-1;
  if(!Number.isInteger(i)||i<0||i>3||row.kind<previousKind||typeof row.id!=="string"||row.id<=last[i]||typeof row.item!=="string")throw Error("TABELIS_SOURCE_INVALID");
  previousKind=row.kind;last[i]=row.id;bytes+=new TextEncoder().encode(row.item).length+1;
  if(bytes>850000||groups[i].length>=limits[i])throw Error("TABELIS_LIMIT");
  groups[i].push(row.item);
 }
 // SQLite json(item) output is kept byte for byte for the existing atomic CAS.
 return '{"jobs":['+groups[0].join(",")+'],"people":['+groups[1].join(",")+'],"addresses":['+groups[2].join(",")+'],"schedules":['+groups[3].join(",")+']}';
}
export function parseTabelisSource(raw){if(typeof raw!=="string"||new TextEncoder().encode(raw).length>850000)throw Error("TABELIS_LIMIT");const s=JSON.parse(raw);if(!Array.isArray(s.jobs)||s.jobs.length>5000||!["people","addresses","schedules"].every(k=>Array.isArray(s[k])&&s[k].length<=2000))throw Error("TABELIS_LIMIT");return s;}
export function closeAllowed(source,month,today){if(month>=today.slice(0,7))return false;return ["laiptine","teritorija"].every(service=>{const r=makeTabelis(source,month,today,service);return r.stats.unknown===0&&!r.warnings.some(w=>w.includes("darbuotojo ID")||w.includes("atlikimo datos")||w.includes("neišlikęs"))&&!r.entries.some(e=>e.status==="pending");});}
// Store a single immutable business receipt in the existing activity table. Exact source equality is checked inside the write transaction.
export function closeTabelisStatement(q,{id,org,actor,month,source,digest,now,previousId=null}){
 const detail=JSON.stringify({version:1,reportVersion:2,month,digest,source:JSON.parse(source),confirmedAt:now,asOf:workDay(now),previousId});
 if(new TextEncoder().encode(detail).length>900000)throw Error("TABELIS_LIMIT");
 const current="(SELECT id FROM sa_activity_log WHERE organization_id=? AND subject_type='tabelis' AND subject_id=? AND action='tabelis.confirm' ORDER BY created_at DESC,id DESC LIMIT 1)";
 return {sql:"INSERT INTO sa_activity_log(id,organization_id,actor_id,action,subject_type,subject_id,details_json,created_at) SELECT ?,?,?,'tabelis.confirm','tabelis',?,?,? WHERE EXISTS(SELECT 1 FROM ("+q.sql+") fresh WHERE fresh.source=?) AND "+current+" IS ? RETURNING id",args:[id,org,actor,month,detail,now,...q.args,source,org,month,previousId]};
}
export function closedQuery(org,month,actor,sessionHash,accessSQL,version=null){return {sql:"SELECT l.id,l.details_json,l.created_at FROM sa_activity_log l WHERE l.organization_id=? AND l.subject_type='tabelis' AND l.subject_id=? AND l.action='tabelis.confirm' AND EXISTS(SELECT 1 FROM ("+accessSQL+") a WHERE a.organizationId=l.organization_id AND a.userId=? AND a.role='admin')"+(version?" AND l.id=?":"")+" ORDER BY l.created_at DESC,l.id DESC LIMIT 1",args:[org,month,sessionHash,actor,...(version?[version]:[])]};}

export function closedVersionsQuery(org,month,actor,sessionHash,accessSQL){return {sql:"SELECT l.id,l.created_at AS confirmedAt FROM sa_activity_log l WHERE l.organization_id=? AND l.subject_type='tabelis' AND l.subject_id=? AND l.action='tabelis.confirm' AND EXISTS(SELECT 1 FROM ("+accessSQL+") a WHERE a.organizationId=l.organization_id AND a.userId=? AND a.role='admin') ORDER BY l.created_at DESC,l.id DESC LIMIT 101",args:[org,month,sessionHash,actor]};}
// Explicit administrator verification of a missing historical quantity. Never replaces a known number.
export function quantityVerification(source,c,month,today,now,actor){
 const j=source.jobs.find(x=>x.id===c.id);
 if(!j||j.updatedAt!==c.expectedUpdatedAt||!["laiptine","abu"].includes(j.type)||!["plan","completion"].includes(c.target)||!Number.isSafeInteger(c.quantity)||c.quantity<1||c.quantity>10000||c.confirmed!==true||typeof c.reason!=="string"||c.reason.trim().length<5||c.reason.length>500)throw Error("TABELIS_VERIFY_CONFLICT");
 const day=c.target==="plan"?j.date:j.status==="atlikta"&&j.completedAt?workDay(j.completedAt):null;
 if(!day||!day.startsWith(month+"-")||day>today)throw Error("TABELIS_VERIFY_CONFLICT");
 const key=c.target==="plan"?"tabelisPlan":"tabelisCompletion",old=j[key];
 if(Number.isSafeInteger(old?.stairs)&&old.stairs>0)throw Error("TABELIS_VERIFY_CONFLICT");
 const history=j.history??[],transfer=history.find(h=>h.workAction==="transfer"),firstMiss=history.find(h=>h.workAction==="missed"&&h.workDay===j.date),completed=history.filter(h=>h.workAction==="completed").at(-1);
 const linked=history.filter(h=>h.workAction==="tabelisLinked"&&h.target===c.target).at(-1);
 const id=old?.personId??linked?.personId??(c.target==="plan"&&transfer?transfer.fromPersonId??null:(c.target==="plan"?firstMiss?.personId:completed?.personId)??j.assignedPersonId??j.retainedPersonId??null);
 const name=linked?.personName||old?.personName||(c.target==="plan"?transfer?.fromPersonName||firstMiss?.personName:completed?.personName)||j.worker||"";
 const stamp=new Date(Math.max(Date.parse(now),Date.parse(j.updatedAt)+1)).toISOString();
 const fact={version:1,addressId:j.addressId,addressName:old?.addressName||source.addresses.find(a=>a.id===j.addressId)?.name||"",type:j.type,personId:id,personName:name,stairs:c.quantity,territory:j.type==="abu"?1:null,capturedAt:old?.capturedAt??stamp,verifiedAt:stamp,verifiedBy:actor};
 return {key,fact,stamp,job:j,reason:c.reason.trim()};
}
export function quantityVerificationBatch(plan,{org,actor,sessionHash,event,accessSQL}){
 const {key,fact,stamp,job,reason}=plan;
 if(!["tabelisPlan","tabelisCompletion"].includes(key))throw Error("TABELIS_VERIFY_INVALID");
 const path="$."+key,guard="organization_id=? AND id=? AND updated_at=? AND json_extract(data_json,'$._jobPurgePending') IS NULL AND (json_extract(data_json,'"+path+".stairs') IS NULL OR json_extract(data_json,'"+path+".stairs')<=0) AND json_array_length(data_json,'$.history')<2000",auth="EXISTS(SELECT 1 FROM ("+accessSQL+") a WHERE a.organizationId=? AND a.userId=? AND a.role='admin')",args=[org,job.id,job.updatedAt],gate="EXISTS(SELECT 1 FROM sa_activity_log l WHERE l.id=? AND l.organization_id=? AND l.subject_type='job' AND l.subject_id=? AND l.action='tabelis.verifyQuantity')",ga=[event,org,job.id];
 const history={at:stamp,text:"Tabelio istorinis kiekis patvirtintas",workAction:"tabelisVerified",actorId:actor,tabelis:fact};
 return [{sql:"INSERT INTO sa_activity_log(id,organization_id,actor_id,action,subject_type,subject_id,details_json) SELECT ?,?,?,'tabelis.verifyQuantity','job',?,? WHERE "+auth+" AND EXISTS(SELECT 1 FROM sa_jobs WHERE "+guard+")",args:[event,org,actor,job.id,JSON.stringify({target:key,quantity:fact.stairs,reason}),sessionHash,org,actor,...args]},
 {sql:"UPDATE sa_jobs SET data_json=json_set(data_json,'"+path+"',json(?),'$.history',json_insert(coalesce(json_extract(data_json,'$.history'),json('[]')),'$[#]',json(?))),updated_at=? WHERE "+guard+" AND "+gate+" RETURNING id",args:[JSON.stringify(fact),JSON.stringify(history),stamp,...args,...ga]}];
}

// Repair only an unresolved accounting identity, never replace a known employee.
// Historical correction is an append-only event; an actually unassigned open job is assigned atomically.
export function identityVerification(source,c,month,today,now,actor){
 const j=source.jobs.find(x=>x.id===c.id),p=source.people.find(x=>x.id===c.personId);
 if(!j||!p||p.role!=="darbuotojas"||p.deletedAt||j.updatedAt!==c.expectedUpdatedAt||!["plan","completion","assignment"].includes(c.target)||c.confirmed!==true||typeof c.reason!=="string"||c.reason.trim().length<5||c.reason.length>500)throw Error("TABELIS_LINK_CONFLICT");
 const service=j.type==="teritorija"?"teritorija":"laiptine",r=makeTabelis(source,month,today,service);
 if(!r.unlinked.some(e=>e.id===j.id&&e.linkTarget===c.target))throw Error("TABELIS_LINK_CONFLICT");
 const assign=["plan","assignment"].includes(c.target)&&j.status==="laukia"&&!j.assignedPersonId&&!j.retainedPersonId&&!j.archivedAt&&!j.deletedAt;
 const address=source.addresses.find(a=>a.id===j.addressId);
 if(c.target==="assignment"&&!assign||assign&&(p.status!=="aktyvus"||!address||address.archivedAt||address.deletedAt||["sustabdytas","nebeaptarnaujamas"].includes(address.status)))throw Error("TABELIS_LINK_CONFLICT");
 const stamp=new Date(Math.max(Date.parse(now),Date.parse(j.updatedAt)+1)).toISOString();
 return {job:j,person:p,assign,stamp,reason:c.reason.trim(),event:{at:stamp,text:"Tabelio darbuotojas susietas pagal patvirtintus duomenis",workAction:"tabelisLinked",target:c.target,workDay:workDay(stamp),personId:p.id,personName:p.name,actorId:actor,originalDate:j.date}};
}
export function identityVerificationBatch(plan,{org,actor,sessionHash,event,accessSQL}){
 const {job,person,assign,stamp,reason}=plan,auth="EXISTS(SELECT 1 FROM ("+accessSQL+") a WHERE a.organizationId=? AND a.userId=? AND a.role='admin')",guard="organization_id=? AND id=? AND updated_at=? AND json_extract(data_json,'$._jobPurgePending') IS NULL AND coalesce(json_array_length(data_json,'$.history'),0)<2000 AND (json_type(data_json,'$.history') IS NULL OR json_type(data_json,'$.history')='array')"+(assign?" AND status='laukia' AND archived_at IS NULL AND deleted_at IS NULL AND NOT EXISTS(SELECT 1 FROM sa_job_account_assignments a WHERE a.organization_id=sa_jobs.organization_id AND a.job_id=sa_jobs.id AND a.person_id IS NOT NULL) AND EXISTS(SELECT 1 FROM sa_addresses d WHERE d.organization_id=sa_jobs.organization_id AND d.id=sa_jobs.address_id AND d.archived_at IS NULL AND d.deleted_at IS NULL AND d.status NOT IN('sustabdytas','nebeaptarnaujamas'))":""),
 personGuard="EXISTS(SELECT 1 FROM sa_people WHERE organization_id=? AND id=? AND deleted_at IS NULL AND json_extract(data_json,'$.role')='darbuotojas' AND json_extract(data_json,'$.name')=?"+(assign?" AND status='aktyvus'":"")+")",args=[org,job.id,job.updatedAt],gate="EXISTS(SELECT 1 FROM sa_activity_log l WHERE l.id=? AND l.organization_id=? AND l.subject_type='job' AND l.subject_id=? AND l.action='tabelis.linkPerson')",ga=[event,org,job.id];
 const history="json_insert(coalesce(json_extract(data_json,'$.history'),json('[]')),'$[#]',json(?))";
 const out=[{sql:"INSERT INTO sa_activity_log(id,organization_id,actor_id,action,subject_type,subject_id,details_json) SELECT ?,?,?,'tabelis.linkPerson','job',?,? WHERE "+auth+" AND EXISTS(SELECT 1 FROM sa_jobs WHERE "+guard+") AND "+personGuard,args:[event,org,actor,job.id,JSON.stringify({target:plan.event.target,personId:person.id,reason}),sessionHash,org,actor,...args,org,person.id,person.name]},
 {sql:"UPDATE sa_jobs SET data_json=json_set(data_json,'$.history',"+history+(assign?",'$.worker',?":"")+"),updated_at=? WHERE "+guard+" AND "+gate+" RETURNING id",args:[JSON.stringify(plan.event),...(assign?[person.name]:[]),stamp,...args,...ga]}];
 if(assign){const account="(SELECT pa.user_id FROM sa_person_accounts pa JOIN sa_memberships m ON m.organization_id=pa.organization_id AND m.user_id=pa.user_id JOIN sa_account_directory d ON d.organization_id=m.organization_id AND d.user_id=m.user_id JOIN sa_users u ON u.id=m.user_id WHERE pa.organization_id=? AND pa.person_id=? AND m.role='worker' AND m.active=1 AND d.suspended_at IS NULL AND d.deleted_at IS NULL AND (d.activation_required=0 OR d.activation_completed_at IS NOT NULL) AND u.suspended_at IS NULL AND u.deleted_at IS NULL LIMIT 1)";out.push({sql:"INSERT INTO sa_job_account_assignments(organization_id,job_id,person_id,user_id) SELECT ?,?,?,"+account+" WHERE "+gate+" ON CONFLICT(organization_id,job_id) DO UPDATE SET person_id=excluded.person_id,user_id=excluded.user_id",args:[org,job.id,person.id,org,person.id,...ga]});}
 return out;
}
