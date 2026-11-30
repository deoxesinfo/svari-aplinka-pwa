import {cookieValue,sha256,json,type SAContext,type PreparedD1} from "./sa-v3-access.ts";
import {sameOriginPost} from "./security/request-origin.ts";
export const ADDRESS_GUARD_SQL={"archive":"WITH actor AS (SELECT u.id FROM sa_sessions s JOIN sa_users u ON u.id=s.user_id JOIN sa_memberships m ON m.user_id=u.id JOIN sa_account_directory d ON d.organization_id=m.organization_id AND d.user_id=u.id WHERE s.session_token_hash=? AND m.organization_id=? AND m.role='admin' AND m.active=1 AND s.revoked_at IS NULL AND s.expires_at>strftime('%Y-%m-%dT%H:%M:%fZ','now') AND u.suspended_at IS NULL AND u.deleted_at IS NULL AND d.suspended_at IS NULL AND d.deleted_at IS NULL AND (d.activation_required=0 OR d.activation_completed_at IS NOT NULL)) INSERT INTO sa_activity_log(id,organization_id,actor_id,action,subject_type,subject_id) SELECT CASE WHEN EXISTS(SELECT 1 FROM actor) AND EXISTS(SELECT 1 FROM sa_addresses WHERE organization_id=? AND id=? AND archived_at IS NULL AND deleted_at IS NULL AND json_extract(data_json,'$.archivedAt') IS NULL AND json_extract(data_json,'$.deletedAt') IS NULL) THEN ? ELSE NULL END,?,(SELECT id FROM actor),?,'address',?","restore":"WITH actor AS (SELECT u.id FROM sa_sessions s JOIN sa_users u ON u.id=s.user_id JOIN sa_memberships m ON m.user_id=u.id JOIN sa_account_directory d ON d.organization_id=m.organization_id AND d.user_id=u.id WHERE s.session_token_hash=? AND m.organization_id=? AND m.role='admin' AND m.active=1 AND s.revoked_at IS NULL AND s.expires_at>strftime('%Y-%m-%dT%H:%M:%fZ','now') AND u.suspended_at IS NULL AND u.deleted_at IS NULL AND d.suspended_at IS NULL AND d.deleted_at IS NULL AND (d.activation_required=0 OR d.activation_completed_at IS NOT NULL)) INSERT INTO sa_activity_log(id,organization_id,actor_id,action,subject_type,subject_id) SELECT CASE WHEN EXISTS(SELECT 1 FROM actor) AND EXISTS(SELECT 1 FROM sa_addresses WHERE organization_id=? AND id=? AND archived_at IS NOT NULL AND deleted_at IS NULL AND json_extract(data_json,'$.deletedAt') IS NULL) THEN ? ELSE NULL END,?,(SELECT id FROM actor),?,'address',?","delete":"WITH actor AS (SELECT u.id FROM sa_sessions s JOIN sa_users u ON u.id=s.user_id JOIN sa_memberships m ON m.user_id=u.id JOIN sa_account_directory d ON d.organization_id=m.organization_id AND d.user_id=u.id WHERE s.session_token_hash=? AND m.organization_id=? AND m.role='admin' AND m.active=1 AND s.revoked_at IS NULL AND s.expires_at>strftime('%Y-%m-%dT%H:%M:%fZ','now') AND u.suspended_at IS NULL AND u.deleted_at IS NULL AND d.suspended_at IS NULL AND d.deleted_at IS NULL AND (d.activation_required=0 OR d.activation_completed_at IS NOT NULL)) INSERT INTO sa_activity_log(id,organization_id,actor_id,action,subject_type,subject_id) SELECT CASE WHEN EXISTS(SELECT 1 FROM actor) AND EXISTS(SELECT 1 FROM sa_addresses WHERE organization_id=? AND id=? AND deleted_at IS NULL AND json_extract(data_json,'$.deletedAt') IS NULL) THEN ? ELSE NULL END,?,(SELECT id FROM actor),?,'address',?"} as const;
export const ADDRESS_UPDATE_SQL={"archive":"UPDATE sa_addresses SET data_json=json_set(data_json,'$.preArchiveStatus',status,'$.status','sustabdytas','$.archivedAt',?),status='sustabdytas',archived_at=?,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE organization_id=? AND id=?","delete":"UPDATE sa_addresses SET data_json=json_set(data_json,'$.status','sustabdytas','$.deletedAt',?),status='sustabdytas',deleted_at=?,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE organization_id=? AND id=?","restore":"UPDATE sa_addresses SET data_json=json_remove(json_set(data_json,'$.status',CASE WHEN json_extract(data_json,'$.preArchiveStatus') IN ('aktyvus','naujas','sustabdytas','nebeaptarnaujamas') THEN json_extract(data_json,'$.preArchiveStatus') ELSE 'aktyvus' END),'$.archivedAt','$.preArchiveStatus'),status=CASE WHEN json_extract(data_json,'$.preArchiveStatus') IN ('aktyvus','naujas','sustabdytas','nebeaptarnaujamas') THEN json_extract(data_json,'$.preArchiveStatus') ELSE 'aktyvus' END,archived_at=NULL,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE organization_id=? AND id=?"} as const;
export const SUSPEND_ADDRESS_JOBS_SQL="UPDATE sa_jobs SET data_json=json_insert(json_set(data_json,'$.archivedAt',?,'$.archivedByAddressAt',?),'$.history[#]',json_object('at',?,'text','Būsimas darbas sustabdytas kartu su adresu')),archived_at=?,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE organization_id=? AND address_id=? AND status='laukia' AND scheduled_date>=? AND archived_at IS NULL AND deleted_at IS NULL AND json_extract(data_json,'$.archivedAt') IS NULL AND json_extract(data_json,'$.deletedAt') IS NULL";
export const RESTORE_ADDRESS_JOBS_SQL="UPDATE sa_jobs SET data_json=json_insert(json_remove(data_json,'$.archivedAt','$.archivedByAddressAt'),'$.history[#]',json_object('at',?,'text','Būsimas darbas grąžintas atkūrus adresą')),archived_at=NULL,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE organization_id=? AND address_id=? AND deleted_at IS NULL AND json_extract(data_json,'$.deletedAt') IS NULL AND archived_at IS NOT NULL AND archived_at=json_extract(data_json,'$.archivedByAddressAt') AND archived_at=json_extract(data_json,'$.archivedAt')";
type Action=keyof typeof ADDRESS_GUARD_SQL;
type BatchDB={prepare(sql:string):PreparedD1;batch(statements:PreparedD1[]):Promise<{success:boolean;meta?:{changes?:number}}[]>};
type Context=SAContext & {env:SAContext["env"] & {SA_CORE_WRITE_ENABLED?:string}};
const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][0-9a-f]{3}-[a-f0-9]{12}$/i;
export function vilniusDay(now:Date):string{
 const parts=new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Vilnius",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(now);
 const part=(k:string)=>parts.find(p=>p.type===k)?.value;
 return [part("year"),part("month"),part("day")].join("-");
}
/** Internal only. D1 transactional batch: failed guard inserts NULL primary
 * key into existing NOT NULL activity log, aborting all mutations.
 */
export async function changeAddressLifecycle(ctx:Context,id:string,action:Action,confirmed=false):Promise<Response>{
 const fail=(status:number,code:string)=>json(status,{ok:false,code});
 if(!sameOriginPost(ctx.request))return fail(403,"ORIGIN_DENIED");
 const db=ctx.env?.SA_DB as BatchDB|undefined;
 if(ctx.env?.SA_CORE_WRITE_ENABLED!=="true"||!db||typeof db.batch!=="function")return fail(503,"WRITE_UNAVAILABLE");
 const token=cookieValue(ctx.request),org=ctx.request.headers.get("x-organization-id")||"";
 if(!token)return fail(401,"LOGIN_REQUIRED");
 if(!UUID.test(org)||!UUID.test(id)||!Object.hasOwn(ADDRESS_GUARD_SQL,action)||(action==="delete"&&confirmed!==true))return fail(400,"INVALID_INPUT");
 const clock=new Date(),now=clock.toISOString();
 try{
 const statements=[
  db.prepare(ADDRESS_GUARD_SQL[action]).bind(await sha256(token),org,org,id,crypto.randomUUID(),org,"address_"+action,id),
  db.prepare(ADDRESS_UPDATE_SQL[action]).bind(...(action==="restore"?[org,id]:[now,now,org,id])),
  action==="restore"?db.prepare(RESTORE_ADDRESS_JOBS_SQL).bind(now,org,id):db.prepare(SUSPEND_ADDRESS_JOBS_SQL).bind(now,now,now,now,org,id,vilniusDay(clock)),
 ];
 const results=await db.batch(statements);
 if(results.length!==3||results.some(r=>r.success!==true)||results[0]?.meta?.changes!==1||results[1]?.meta?.changes!==1)return fail(503,"WRITE_UNCONFIRMED");
 return json(200,{ok:true,id,action,affectedJobs:results[2]?.meta?.changes??0});
 }catch{return fail(503,"WRITE_UNCONFIRMED");}
}
