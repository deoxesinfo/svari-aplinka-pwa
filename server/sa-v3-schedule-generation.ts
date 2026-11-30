import {cookieValue,sha256,json,type SAContext,type PreparedD1} from "./sa-v3-access.ts";
import {sameOriginPost} from "./security/request-origin.ts";
import {planOccurrences,type ScheduleRule} from "./security/schedule-occurrences.mjs";
import {hasConfirmedPin} from "../src/lib/address-gps.ts";
import {vilniusDay} from "./sa-v3-address-lifecycle.ts";
export const SCHEDULE_SOURCE_SQL="SELECT u.id AS actor_id,json_object(\n 'id',r.id,'organization_id',r.organization_id,'address_id',r.address_id,'person_id',r.person_id,\n 'recurrence',r.recurrence,'service_types',json(r.service_types),'stair_days',json(r.stair_days),'yard_days',json(r.yard_days),\n 'single_date',r.single_date,'start_date',r.start_date,'start_time',r.start_time,'travel_mode',r.travel_mode,\n 'company_pass',r.company_pass,'pass_valid_until',r.pass_valid_until,'notes',r.notes,'active',r.active,'updated_at',r.updated_at,\n 'person',json(p.data_json),'address',json(a.data_json),'user_id',pa.user_id\n) AS snapshot\nFROM sa_sessions s JOIN sa_users u ON u.id=s.user_id\nJOIN sa_memberships m ON m.user_id=u.id JOIN sa_account_directory d ON d.organization_id=m.organization_id AND d.user_id=u.id\nJOIN sa_schedule_rules r ON r.organization_id=m.organization_id\nJOIN sa_people p ON p.organization_id=r.organization_id AND p.id=r.person_id\nJOIN sa_addresses a ON a.organization_id=r.organization_id AND a.id=r.address_id\nLEFT JOIN sa_person_accounts pa ON pa.organization_id=p.organization_id AND pa.person_id=p.id\nWHERE s.session_token_hash=? AND m.organization_id=? AND r.id=? AND m.role='admin' AND m.active=1\nAND s.revoked_at IS NULL AND s.expires_at>strftime('%Y-%m-%dT%H:%M:%fZ','now')\nAND u.suspended_at IS NULL AND u.deleted_at IS NULL AND d.suspended_at IS NULL AND d.deleted_at IS NULL\nAND (d.activation_required=0 OR d.activation_completed_at IS NOT NULL)\nAND r.active=1 AND p.deleted_at IS NULL AND p.status IN('aktyvus','atostogos')\nAND json_extract(p.data_json,'$.role')='darbuotojas' AND a.deleted_at IS NULL AND a.archived_at IS NULL\nAND a.status NOT IN('sustabdytas','nebeaptarnaujamas')\nAND json_extract(a.data_json,'$.deletedAt') IS NULL AND json_extract(a.data_json,'$.archivedAt') IS NULL";
export const SCHEDULE_GUARD_SQL="WITH eligible AS (SELECT u.id AS actor_id,json_object(\n 'id',r.id,'organization_id',r.organization_id,'address_id',r.address_id,'person_id',r.person_id,\n 'recurrence',r.recurrence,'service_types',json(r.service_types),'stair_days',json(r.stair_days),'yard_days',json(r.yard_days),\n 'single_date',r.single_date,'start_date',r.start_date,'start_time',r.start_time,'travel_mode',r.travel_mode,\n 'company_pass',r.company_pass,'pass_valid_until',r.pass_valid_until,'notes',r.notes,'active',r.active,'updated_at',r.updated_at,\n 'person',json(p.data_json),'address',json(a.data_json),'user_id',pa.user_id\n) AS snapshot\nFROM sa_sessions s JOIN sa_users u ON u.id=s.user_id\nJOIN sa_memberships m ON m.user_id=u.id JOIN sa_account_directory d ON d.organization_id=m.organization_id AND d.user_id=u.id\nJOIN sa_schedule_rules r ON r.organization_id=m.organization_id\nJOIN sa_people p ON p.organization_id=r.organization_id AND p.id=r.person_id\nJOIN sa_addresses a ON a.organization_id=r.organization_id AND a.id=r.address_id\nLEFT JOIN sa_person_accounts pa ON pa.organization_id=p.organization_id AND pa.person_id=p.id\nWHERE s.session_token_hash=? AND m.organization_id=? AND r.id=? AND m.role='admin' AND m.active=1\nAND s.revoked_at IS NULL AND s.expires_at>strftime('%Y-%m-%dT%H:%M:%fZ','now')\nAND u.suspended_at IS NULL AND u.deleted_at IS NULL AND d.suspended_at IS NULL AND d.deleted_at IS NULL\nAND (d.activation_required=0 OR d.activation_completed_at IS NOT NULL)\nAND r.active=1 AND p.deleted_at IS NULL AND p.status IN('aktyvus','atostogos')\nAND json_extract(p.data_json,'$.role')='darbuotojas' AND a.deleted_at IS NULL AND a.archived_at IS NULL\nAND a.status NOT IN('sustabdytas','nebeaptarnaujamas')\nAND json_extract(a.data_json,'$.deletedAt') IS NULL AND json_extract(a.data_json,'$.archivedAt') IS NULL) INSERT INTO sa_activity_log(id,organization_id,actor_id,action,subject_type,subject_id) SELECT CASE WHEN EXISTS(SELECT 1 FROM eligible WHERE snapshot=? AND actor_id=?) THEN ? ELSE NULL END,?,?, 'schedule_generate','schedule',?";
export const SCHEDULE_JOB_SQL="INSERT INTO sa_jobs(id,organization_id,address_id,data_json,status,scheduled_date) SELECT ?,?,?,?,'laukia',? WHERE NOT EXISTS(SELECT 1 FROM sa_schedule_occurrences WHERE organization_id=? AND schedule_id=? AND work_date=? AND service=?)";
export const SCHEDULE_OCCURRENCE_SQL="INSERT INTO sa_schedule_occurrences(organization_id,schedule_id,work_date,service,job_id) SELECT ?,?,?,?,? WHERE EXISTS(SELECT 1 FROM sa_jobs WHERE organization_id=? AND id=? AND data_json=?)";
export const SCHEDULE_ASSIGNMENT_SQL="INSERT INTO sa_job_account_assignments(organization_id,job_id,person_id,user_id) SELECT ?,?,?,? WHERE EXISTS(SELECT 1 FROM sa_schedule_occurrences WHERE organization_id=? AND job_id=?)";
const UUID=/^[a-f0-9]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
type Db={prepare(sql:string):PreparedD1;batch(statements:PreparedD1[]):Promise<{success:boolean;meta?:{changes?:number}}[]>};
type Context=SAContext & {env:SAContext["env"] & {SA_SCHEDULE_GENERATION_ENABLED?:string}};
type Source=Omit<ScheduleRule,"active"> & {id:string;organization_id:string;address_id:string;person_id:string;active:number;user_id:string|null;start_time:string|null;travel_mode:string;company_pass:number;pass_valid_until:string|null;notes:string;person:{name?:unknown};address:{street?:string;city?:string;latitude?:number;longitude?:number;gpsReference?:string;gpsLocationConfirmed?:boolean;gpsProtectionEnabled?:boolean;gpsPhotoRadiusMeters?:number;instructions?:unknown}};
/** Internal candidate. Depends on separately approved schema proposal.
 * One rule per invocation and up to ten missing slots, three writes each.
 * Guard and all writes atomic; duplicate occurrence including tombstone is
 * skipped; no automatic continuation or retry after unknown outcome.
 */
export async function generateScheduleJobs(ctx:Context,scheduleId:string,horizon=28):Promise<Response>{
 const fail=(status:number,code:string)=>json(status,{ok:false,code});
 if(!sameOriginPost(ctx.request))return fail(403,"ORIGIN_DENIED");
 const db=ctx.env?.SA_DB as Db|undefined;
 if(ctx.env?.SA_SCHEDULE_GENERATION_ENABLED!=="true"||!db||typeof db.batch!=="function")return fail(503,"GENERATOR_UNAVAILABLE");
 const token=cookieValue(ctx.request),org=ctx.request.headers.get("x-organization-id")||"";
 if(!token)return fail(401,"LOGIN_REQUIRED");
 if(!UUID.test(org)||!UUID.test(scheduleId)||!Number.isInteger(horizon)||horizon<1||horizon>42)return fail(400,"INVALID_INPUT");
 try{
 const digest=await sha256(token),clock=new Date(),today=vilniusDay(clock),now=clock.toISOString();
 const row=await db.prepare(SCHEDULE_SOURCE_SQL).bind(digest,org,scheduleId).first<{actor_id:string;snapshot:string}>();
 if(!row)return fail(403,"SCHEDULE_NOT_AVAILABLE");
 const r=JSON.parse(row.snapshot) as Source;
 if(r.id!==scheduleId||r.organization_id!==org||!UUID.test(r.address_id)||!UUID.test(r.person_id)||(r.user_id!==null&&!UUID.test(r.user_id))||typeof r.person.name!=="string"||!r.person.name.trim()||typeof r.notes!=="string"||!["self","public","company"].includes(r.travel_mode)||![0,1].includes(r.company_pass)||(r.company_pass===1&&r.travel_mode!=="public")||(r.start_time!==null&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(r.start_time)))return fail(409,"INVALID_RULE_STATE");
 const gps=r.address.gpsProtectionEnabled===true;
 const radius=r.address.gpsPhotoRadiusMeters??50;
 if(gps&&(!hasConfirmedPin(r.address)||![30,50,100].includes(radius)))return fail(409,"GPS_TARGET_NOT_READY");
 const slots=planOccurrences({...r,active:r.active===1},today,horizon);
 const existing=await db.prepare("SELECT work_date,service FROM sa_schedule_occurrences WHERE organization_id=? AND schedule_id=? AND work_date BETWEEN ? AND ?").bind(org,scheduleId,today,new Date(Date.parse(today)+horizon*86400000).toISOString().slice(0,10)).all<{work_date:string;service:string}>();
 const seen=new Set(existing.results.map(x=>x.work_date+":"+x.service));
 const missing=slots.filter(x=>!seen.has(x.date+":"+x.service));
 if(!missing.length)return json(200,{ok:true,created:0,more:false});
 const statements=[db.prepare(SCHEDULE_GUARD_SQL).bind(digest,org,scheduleId,row.snapshot,row.actor_id,crypto.randomUUID(),org,row.actor_id,scheduleId)];
 const selected=missing.slice(0,10);
 for(const slot of selected){
  const id=crypto.randomUUID();
  const data=JSON.stringify({id,addressId:r.address_id,assignedPersonId:r.person_id,scheduleId:r.id,type:slot.service,worker:r.person.name,date:slot.date,startTime:r.start_time,transportMode:r.travel_mode,companyPass:r.company_pass===1,passValidUntil:r.pass_valid_until,priority:"vidutine",instructions:typeof r.address.instructions==="string"?r.address.instructions:"",status:"laukia",inspection:null,notes:r.notes,gpsRequired:gps,gpsRadiusMeters:[30,50,100].includes(radius)?radius:50,createdAt:now,comments:[],history:[{at:now,text:"Sukurta pagal nuolatinį priskyrimą"}]});
  statements.push(db.prepare(SCHEDULE_JOB_SQL).bind(id,org,r.address_id,data,slot.date,org,scheduleId,slot.date,slot.service));
  statements.push(db.prepare(SCHEDULE_OCCURRENCE_SQL).bind(org,scheduleId,slot.date,slot.service,id,org,id,data));
  statements.push(db.prepare(SCHEDULE_ASSIGNMENT_SQL).bind(org,id,r.person_id,r.user_id,org,id));
 }
 const result=await db.batch(statements);
 if(result.length!==statements.length||result.some(x=>x.success!==true)||result[0]?.meta?.changes!==1)return fail(503,"GENERATION_UNCONFIRMED");
 let created=0;
 for(let i=1;i<result.length;i+=3){
  const n=result[i]?.meta?.changes;
  if((n!==0&&n!==1)||result[i+1]?.meta?.changes!==n||result[i+2]?.meta?.changes!==n)return fail(503,"GENERATION_UNCONFIRMED");
  created+=n;
 }
 return json(200,{ok:true,created,more:missing.length>selected.length});
 }catch{return fail(503,"GENERATION_UNCONFIRMED");}
}
