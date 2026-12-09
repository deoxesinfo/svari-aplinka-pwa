import {planPrefix,parsePlanMeta} from "./object-plan-contract.mjs";
import {mediaId} from "./media-environment.mjs";
// Permanent removal is permitted only for an exact trashed record with no surviving
// independent dependencies. Never cascade to another job, schedule, person or account.
const types={
 jobs:{table:"sa_jobs",subject:"job",refs:[["sa_photo_metadata","job_id"],["sa_photo_upload_intents","job_id"],["sa_v4_media_uploads","job_id"],["sa_schedule_occurrences","job_id"]],owned:[["sa_inspections","job_id"],["sa_job_account_assignments","job_id"]]},
 addresses:{table:"sa_addresses",subject:"address",refs:[["sa_jobs","address_id"],["sa_schedule_rules","address_id"],["sa_photo_metadata","address_id"],["sa_photo_upload_intents","address_id"],["sa_v4_media_uploads","address_id"]],owned:[["sa_address_assignments","address_id"],["sa_address_account_access","address_id"]]}
};
export function corePurgeGuard(entity,today=null,allowOwnedMedia=false){
 if(today!==null&&(typeof today!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(today)))throw Error("CORE_PURGE_INVALID");
 if(!Object.hasOwn(types,entity))throw Error("CORE_PURGE_INVALID");
 const t=types[entity];
 const accounting=entity==="jobs"&&today!==null?["NOT (coalesce(json_extract(p.data_json,'$.type'),'') IN('laiptine','teritorija','abu') AND (p.status='atlikta' OR json_extract(p.data_json,'$.completedAt') IS NOT NULL OR p.scheduled_date<'"+today+"' OR json_array_length(p.data_json,'$.history')>0 OR EXISTS(SELECT 1 FROM json_each(p.data_json,'$.history') h WHERE json_extract(h.value,'$.workAction') IN('missed','completed','reopened','cancelled','undoMissed'))))"]:[];
 return t.refs.filter(([table])=>!(entity==="jobs"&&allowOwnedMedia&&["sa_photo_metadata","sa_v4_media_uploads"].includes(table))).map(([table,col])=>"NOT EXISTS(SELECT 1 FROM "+table+" x WHERE x.organization_id=p.organization_id AND x."+col+"=p.id"+(entity==="jobs"&&table==="sa_schedule_occurrences"&&today!==null?" AND x.work_date>=\'"+today+"\'":"")+")").concat(entity==="jobs"?["NOT EXISTS(SELECT 1 FROM sa_jobs x WHERE x.organization_id=p.organization_id AND x.id<>p.id AND json_extract(x.data_json,'$.parentJobId')=p.id)"]:[]).concat(accounting).join(" AND ");
}
export async function planPayloadsAbsent(media,org,id){
 if(!media||!mediaId(org)||!mediaId(id)||typeof media.bucket?.list!=="function")return false;
 const prefix=planPrefix(media.mode,org,id),seen=new Set();let cursor;
 for(let page=0;page<20;page++){
  const q=await media.bucket.list({prefix,limit:500,include:["customMetadata"],...(cursor?{cursor}:{})});
  if(!Array.isArray(q?.objects)||typeof q.truncated!=="boolean")return false;
  for(const o of q.objects){
   if(typeof o.key!=="string"||!o.key.startsWith(prefix+"meta/")||seen.has(o.key))return false;
   seen.add(o.key);const id=o.key.slice((prefix+"meta/").length);
   try{if(parsePlanMeta(id,o.customMetadata).state!=="deleted")return false;}catch{return false;}
  }
  if(!q.truncated)return true;if(typeof q.cursor!=="string"||!q.cursor||q.cursor===cursor)return false;cursor=q.cursor;
 }
 return false;
}
export async function purgeCoreRecord({db,entity,command,org,actor,sessionHash,accessSQL,media,auditId,today=null,allowArchive=false}){
 const fail=(status,code)=>({status,body:{ok:false,code}});
 if(!Object.hasOwn(types,entity)||!command||Object.keys(command).sort().join(",")!=="action,confirmed,expectedUpdatedAt,id"||command.action!=="purge"||command.confirmed!==true||typeof command.id!=="string"||!command.id||command.id.length>128||!Number.isFinite(Date.parse(command.expectedUpdatedAt)))return fail(400,"CORE_PURGE_INVALID");
 const t=types[entity],id=command.id,auth="EXISTS(SELECT 1 FROM ("+accessSQL+") a WHERE a.organizationId=? AND a.userId=? AND a.role='admin')",state=allowArchive?"(deleted_at IS NOT NULL OR archived_at IS NOT NULL)":"deleted_at IS NOT NULL",guard="p.organization_id=? AND p.id=? AND p.updated_at=? AND "+state+" AND "+corePurgeGuard(entity,today)+" AND "+auth,args=[org,id,command.expectedUpdatedAt,sessionHash,org,actor];
 const row=await db.prepare("SELECT p.id FROM "+t.table+" p WHERE "+guard).bind(...args).first();
 if(row?.id!==id)return fail(409,"CORE_PURGE_LINKED");
 if(entity==="addresses"&&!await planPayloadsAbsent(media,org,id))return fail(409,"CORE_PURGE_PLAN_LINKED");
 const audit="EXISTS(SELECT 1 FROM sa_activity_log l WHERE l.id=? AND l.organization_id=? AND l.actor_id=? AND l.subject_type=? AND l.subject_id=? AND l.action=?)",aa=[auditId,org,actor,t.subject,id,t.subject+".purge"];
 const statement=db.prepare("INSERT INTO sa_activity_log(id,organization_id,actor_id,subject_type,subject_id,action,details_json) SELECT ?,?,?,?,?,?,'{}' WHERE EXISTS(SELECT 1 FROM "+t.table+" p WHERE "+guard+")").bind(...aa,...args);
 const children=t.owned.map(([table,col])=>db.prepare("DELETE FROM "+table+" WHERE organization_id=? AND "+col+"=? AND "+audit).bind(org,id,...aa));
 if(entity==="jobs"&&today!==null)children.push(db.prepare("DELETE FROM sa_schedule_occurrences WHERE organization_id=? AND job_id=? AND work_date<? AND "+audit).bind(org,id,today,...aa));
 const remove=db.prepare("DELETE FROM "+t.table+" WHERE organization_id=? AND id=? AND updated_at=? AND "+state+" AND "+audit+" RETURNING id").bind(org,id,command.expectedUpdatedAt,...aa);
 const out=await db.batch([statement,...children,remove]);
 if(!Array.isArray(out)||out.length!==children.length+2||out.some(r=>r.success!==true))throw Error("CORE_PURGE_UNCONFIRMED");
 if(out[0].meta?.changes===0&&out.slice(1).every(r=>r.meta?.changes===0))return fail(409,"CORE_PURGE_LINKED");
 if(out[0].meta?.changes!==1||out.at(-1).results?.[0]?.id!==id)throw Error("CORE_PURGE_UNCONFIRMED");
 return {status:200,body:{ok:true,id,removed:true}};
}
