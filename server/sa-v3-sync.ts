import {recordVersion} from "./security/record-version.ts";
import {cookieValue,sha256,json,type SAContext} from "./sa-v3-access.ts";
export type SyncCollection="addresses"|"jobs"|"people"|"recruitmentLinks"|"calendar";
export type SyncContext=SAContext & {env:SAContext["env"] & {SA_SYNC_ENABLED?:string;SA_ASSIGNMENT_SCHEMA_READY?:string}};
const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const PAGE=200;
const TEMPLATE="WITH authorized AS (\n SELECT m.organization_id\n FROM sa_sessions s JOIN sa_users u ON u.id=s.user_id\n JOIN sa_memberships m ON m.user_id=u.id\n JOIN sa_account_directory d ON d.organization_id=m.organization_id AND d.user_id=u.id\n WHERE s.session_token_hash=? AND m.organization_id=? AND s.revoked_at IS NULL\n AND s.expires_at>strftime('%Y-%m-%dT%H:%M:%fZ','now')\n AND u.suspended_at IS NULL AND u.deleted_at IS NULL AND m.active=1\n AND m.role IN ('admin','manager') AND d.suspended_at IS NULL AND d.deleted_at IS NULL\n AND (d.activation_required=0 OR d.activation_completed_at IS NOT NULL)\n AND (m.role='admin' OR (?=0 AND EXISTS (SELECT 1 FROM sa_user_permissions p\n WHERE p.organization_id=m.organization_id AND p.user_id=u.id AND p.module=? AND p.access IN ('view','edit'))\n AND (?=0 OR EXISTS (SELECT 1 FROM sa_user_permissions p WHERE p.organization_id=m.organization_id AND p.user_id=u.id AND p.module='calendar' AND p.access IN ('view','edit')))))\n)\nSELECT r.id,r.data_json,STATUS_COLUMN AS status,ARCHIVED_COLUMN AS archived_at,DELETED_COLUMN AS deleted_at,VERSION_COLUMN AS updated_at\nFROM authorized a LEFT JOIN TABLE_NAME r ON r.organization_id=a.organization_id AND r.id>? EXTRA_FILTER\nORDER BY r.id LIMIT ?";
const COLLECTIONS={
 addresses:{table:"sa_addresses",module:"addresses",admin:0,calendar:0,status:"r.status",archived:"r.archived_at",deleted:"r.deleted_at",filter:""},
 jobs:{table:"sa_jobs",module:"jobs",admin:0,calendar:0,status:"r.status",archived:"r.archived_at",deleted:"r.deleted_at",filter:""},
 people:{table:"sa_people",module:"people",admin:0,calendar:0,status:"r.status",archived:"NULL",deleted:"r.deleted_at",filter:""},
 recruitmentLinks:{table:"sa_recruitment_links",module:"people",admin:1,calendar:0,status:"NULL",archived:"NULL",deleted:"NULL",filter:""},
 calendar:{table:"sa_jobs",module:"jobs",admin:0,calendar:1,status:"r.status",archived:"r.archived_at",deleted:"r.deleted_at",filter:"AND r.scheduled_date BETWEEN ? AND ? AND r.archived_at IS NULL AND r.deleted_at IS NULL AND json_extract(r.data_json,'$.archivedAt') IS NULL AND json_extract(r.data_json,'$.deletedAt') IS NULL"},
} as const;
const WORKER_SCOPE={"addresses":"EXISTS(SELECT 1 FROM sa_address_account_access aa WHERE aa.organization_id=a.organization_id AND aa.address_id=r.id AND aa.user_id=a.user_id) OR EXISTS(SELECT 1 FROM sa_jobs j JOIN sa_job_account_assignments ja ON ja.organization_id=j.organization_id AND ja.job_id=j.id WHERE j.organization_id=a.organization_id AND j.address_id=r.id AND (ja.user_id=a.user_id OR ja.manager_user_id=a.user_id))","jobs":"EXISTS(SELECT 1 FROM sa_job_account_assignments ja WHERE ja.organization_id=a.organization_id AND ja.job_id=r.id AND (ja.user_id=a.user_id OR ja.manager_user_id=a.user_id))","calendar":"EXISTS(SELECT 1 FROM sa_job_account_assignments ja WHERE ja.organization_id=a.organization_id AND ja.job_id=r.id AND (ja.user_id=a.user_id OR ja.manager_user_id=a.user_id))","people":"EXISTS(SELECT 1 FROM sa_person_accounts pa WHERE pa.organization_id=a.organization_id AND pa.person_id=r.id AND pa.user_id=a.user_id)","recruitmentLinks":"0"} as const;
export function syncQuery(collection:SyncCollection,scoped=false){
 const c=COLLECTIONS[collection];
 const template=scoped?TEMPLATE.replace("SELECT m.organization_id","SELECT m.organization_id,m.role,u.id AS user_id").replace("m.role IN ('admin','manager')","m.role IN ('admin','manager','worker')"):TEMPLATE;
 const rowScope=scoped?" AND (a.role IN ('admin','manager') OR ("+WORKER_SCOPE[collection]+"))":"";
 return template.replace("STATUS_COLUMN",c.status).replace("ARCHIVED_COLUMN",c.archived).replace("DELETED_COLUMN",c.deleted).replace("TABLE_NAME",c.table).replace("VERSION_COLUMN",collection==="recruitmentLinks"?"r.created_at":"r.updated_at").replace("EXTRA_FILTER",c.filter+rowScope);
}
export function validCalendarRange(from:string,to:string):boolean{
 const date=(s:string)=>/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
 return date(from)&&date(to)&&from<=to&&Date.parse(to)-Date.parse(from)<=92*86400000;
}
type Row={id:string|null;data_json:string|null;status:string|null;archived_at:string|null;deleted_at:string|null;updated_at:string|null};
const fail=(status:number,code:string)=>json(status,{ok:false,code});
/** One authorized query: no time-of-check gap between permission and row read.
 * Tombstones are included for sync collections, but excluded from calendar.
 * Keyset order is stable, not a transactional snapshot across requests.
 */
export async function readV3Sync(ctx:SyncContext):Promise<Response>{
 if(ctx.request.method!=="GET")return fail(405,"METHOD_NOT_ALLOWED");
 if(ctx.env?.SA_SYNC_ENABLED!=="true"||!ctx.env.SA_DB)return fail(503,"SYNC_UNAVAILABLE");
 const token=cookieValue(ctx.request);if(!token)return fail(401,"LOGIN_REQUIRED");
 const org=ctx.request.headers.get("x-organization-id")||"";
 if(!UUID.test(org))return fail(400,"ORGANIZATION_REQUIRED");
 const params=new URL(ctx.request.url).searchParams;
 const key=params.get("collection")||"";
 if(!Object.hasOwn(COLLECTIONS,key))return fail(400,"COLLECTION_INVALID");
 const collection=key as SyncCollection,c=COLLECTIONS[collection];
 const allowed=collection==="calendar"?["collection","after","from","to"]:["collection","after"];
 if([...params.keys()].some(k=>!allowed.includes(k)||params.getAll(k).length!==1))return fail(400,"QUERY_INVALID");
 const after=params.get("after")||"",from=params.get("from")||"",to=params.get("to")||"";
 if(after&&!UUID.test(after))return fail(400,"CURSOR_INVALID");
 if(collection==="calendar"&&!validCalendarRange(from,to))return fail(400,"RANGE_INVALID");
 try{
 const args=[await sha256(token),org,c.admin,c.module,c.calendar,after,...(collection==="calendar"?[from,to]:[]),PAGE+1];
 const {results}=await ctx.env.SA_DB.prepare(syncQuery(collection,ctx.env.SA_ASSIGNMENT_SCHEMA_READY==="true")).bind(...args).all<Row>();
 if(!results.length)return fail(403,"ACCESS_DENIED");
 if(results.length===1&&results[0]?.id===null)return json(200,{ok:true,items:[],nextCursor:null});
 const items=await Promise.all(results.slice(0,PAGE).map(async row=>{
  if(!row.id||!UUID.test(row.id)||typeof row.data_json!=="string"||typeof row.updated_at!=="string")throw Error("INVALID_RECORD");
  const parsed:unknown=JSON.parse(row.data_json);
  if(!parsed||typeof parsed!=="object"||Array.isArray(parsed))throw Error("INVALID_RECORD");
  return {...parsed,id:row.id,recordVersion:await recordVersion(row.updated_at,row.data_json),...(row.status!==null?{status:row.status}:{}),...(row.archived_at?{archivedAt:row.archived_at}:{}),...(row.deleted_at?{deletedAt:row.deleted_at}:{})};
 }));
 return json(200,{ok:true,items,nextCursor:results.length>PAGE?items.at(-1)?.id??null:null});
 }catch{return fail(503,"SYNC_UNAVAILABLE");}
}
