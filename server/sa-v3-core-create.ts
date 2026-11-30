import {cookieValue,sha256,json,type SAContext} from "./sa-v3-access.ts";
import {sameOriginPost} from "./security/request-origin.ts";
export type CreateCollection="addresses"|"people"|"jobs";
export type CreateContext=SAContext & {env:SAContext["env"] & {SA_CORE_WRITE_ENABLED?:string}};
const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
export const CREATE_SQL={"addresses":"INSERT INTO sa_addresses(id,organization_id,data_json,status) SELECT ?,?,?,? WHERE EXISTS (SELECT 1 FROM sa_sessions s JOIN sa_users u ON u.id=s.user_id JOIN sa_memberships m ON m.user_id=u.id JOIN sa_account_directory d ON d.organization_id=m.organization_id AND d.user_id=u.id\n WHERE s.session_token_hash=? AND m.organization_id=? AND s.revoked_at IS NULL AND s.expires_at>strftime('%Y-%m-%dT%H:%M:%fZ','now')\n AND u.suspended_at IS NULL AND u.deleted_at IS NULL AND m.active=1 AND m.role IN ('admin','manager','worker')\n AND d.suspended_at IS NULL AND d.deleted_at IS NULL AND (d.activation_required=0 OR d.activation_completed_at IS NOT NULL)\n AND (m.role='admin' OR EXISTS(SELECT 1 FROM sa_user_permissions p WHERE p.organization_id=m.organization_id AND p.user_id=u.id AND p.module=? AND p.access='edit'))) RETURNING id","people":"INSERT INTO sa_people(id,organization_id,data_json,status) SELECT ?,?,?,? WHERE EXISTS (SELECT 1 FROM sa_sessions s JOIN sa_users u ON u.id=s.user_id JOIN sa_memberships m ON m.user_id=u.id JOIN sa_account_directory d ON d.organization_id=m.organization_id AND d.user_id=u.id\n WHERE s.session_token_hash=? AND m.organization_id=? AND s.revoked_at IS NULL AND s.expires_at>strftime('%Y-%m-%dT%H:%M:%fZ','now')\n AND u.suspended_at IS NULL AND u.deleted_at IS NULL AND m.active=1 AND m.role IN ('admin','manager','worker')\n AND d.suspended_at IS NULL AND d.deleted_at IS NULL AND (d.activation_required=0 OR d.activation_completed_at IS NOT NULL)\n AND (m.role='admin' OR EXISTS(SELECT 1 FROM sa_user_permissions p WHERE p.organization_id=m.organization_id AND p.user_id=u.id AND p.module=? AND p.access='edit'))) RETURNING id","jobs":"INSERT INTO sa_jobs(id,organization_id,data_json,status,address_id,scheduled_date) SELECT ?,?,?,?,?,? WHERE EXISTS (SELECT 1 FROM sa_sessions s JOIN sa_users u ON u.id=s.user_id JOIN sa_memberships m ON m.user_id=u.id JOIN sa_account_directory d ON d.organization_id=m.organization_id AND d.user_id=u.id\n WHERE s.session_token_hash=? AND m.organization_id=? AND s.revoked_at IS NULL AND s.expires_at>strftime('%Y-%m-%dT%H:%M:%fZ','now')\n AND u.suspended_at IS NULL AND u.deleted_at IS NULL AND m.active=1 AND m.role IN ('admin','manager','worker')\n AND d.suspended_at IS NULL AND d.deleted_at IS NULL AND (d.activation_required=0 OR d.activation_completed_at IS NOT NULL)\n AND (m.role='admin' OR EXISTS(SELECT 1 FROM sa_user_permissions p WHERE p.organization_id=m.organization_id AND p.user_id=u.id AND p.module=? AND p.access='edit'))) AND EXISTS(SELECT 1 FROM sa_addresses a WHERE a.organization_id=? AND a.id=? AND a.archived_at IS NULL AND a.deleted_at IS NULL AND json_extract(a.data_json,'$.archivedAt') IS NULL AND json_extract(a.data_json,'$.deletedAt') IS NULL AND COALESCE(json_extract(a.data_json,'$.gpsProtectionEnabled'),0)=0) RETURNING id"} as const;
type RecordData=Record<string,unknown>;
function object(v:unknown):v is RecordData{return !!v&&typeof v==="object"&&!Array.isArray(v)}
function str(v:unknown,max:number,nonempty=false):v is string{return typeof v==="string"&&v.length<=max&&(!nonempty||v.trim().length>0)&&!v.includes("\u0000")}
function choice(v:unknown,values:readonly string[]):v is string{return typeof v==="string"&&values.includes(v)}
function date(v:unknown):v is string{return typeof v==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v}
function integer(v:unknown,min:number,max:number):v is number{return typeof v==="number"&&Number.isInteger(v)&&v>=min&&v<=max}
const text=(r:RecordData,k:string,max=5000)=>str(r[k],max);
const optional=(r:RecordData,k:string,valid:(v:unknown)=>boolean)=>r[k]===undefined||valid(r[k]);
const keys=(r:RecordData,allowed:readonly string[])=>Object.keys(r).every(k=>allowed.includes(k));
/** Narrow manual-create candidate. Reject unsupported fields rather than
 * silently drop GPS, archive, recurrence or inspection semantics.
 */
export function prepareCreate(collection:CreateCollection,input:unknown,id:string,now:string):RecordData|null{
 if(!object(input)||!UUID.test(id)||!Object.hasOwn(CREATE_SQL,collection))return null;
 const r=input;
 if(collection==="addresses"){
  if(!keys(r,["street","city","type","entrances","stairwellVisitsPerWeek","territoryVisitsPerWeek","instructions","accessCode","notes","status","isPriority","serviceStartedAt","serviceEndedAt"])||
   !str(r["street"],300,true)||!str(r["city"],160,true)||!choice(r["type"],["laiptine","teritorija","abu"])||
   !integer(r["entrances"],0,10000)||!text(r,"instructions")||!text(r,"accessCode",200)||!text(r,"notes")||
   !optional(r,"status",v=>choice(v,["aktyvus","naujas","sustabdytas","nebeaptarnaujamas"]))||
   !optional(r,"isPriority",v=>typeof v==="boolean")||!optional(r,"stairwellVisitsPerWeek",v=>integer(v,0,7))||!optional(r,"territoryVisitsPerWeek",v=>integer(v,0,7))||
   !optional(r,"serviceStartedAt",date)||!optional(r,"serviceEndedAt",date))return null;
  if(date(r["serviceStartedAt"])&&date(r["serviceEndedAt"])&&r["serviceEndedAt"]<r["serviceStartedAt"])return null;
  return {...r,id,createdAt:now,status:r["status"]??"naujas"};
 }
 if(collection==="people"){
  if(!keys(r,["name","role","showPersonnelGroup","position","positionTitle","employeeCode","status","notes","phone","startedAt","endedAt"])||
   !str(r["name"],160,true)||!choice(r["role"],["darbuotojas","vadybininkas","kandidatas"])||!choice(r["status"],["aktyvus","atostogos","nebedirba","kandidatas"])||
   !text(r,"notes")||!optional(r,"showPersonnelGroup",v=>typeof v==="boolean")||!optional(r,"position",v=>choice(v,["valytojas","kiemsargis","vadybininkas","kita",""]))||
   !optional(r,"positionTitle",v=>str(v,160))||!optional(r,"employeeCode",v=>str(v,100))||!optional(r,"phone",v=>str(v,100))||
   !optional(r,"startedAt",date)||!optional(r,"endedAt",date))return null;
  if(date(r["startedAt"])&&date(r["endedAt"])&&r["endedAt"]<r["startedAt"])return null;
  const periods=r["role"]!=="kandidatas"&&(r["status"]==="aktyvus"||r["status"]==="atostogos")&&date(r["startedAt"])?[{startedAt:r["startedAt"]}]:[];
  return {...r,id,createdAt:now,employmentPeriods:periods};
 }
 if(!keys(r,["addressId","type","worker","managerId","date","priority","instructions","status","notes"])||
  typeof r["addressId"]!=="string"||!UUID.test(r["addressId"])||!choice(r["type"],["laiptine","teritorija","patikrinimas"])||
  !text(r,"worker",160)||!optional(r,"managerId",v=>typeof v==="string"&&UUID.test(v))||!date(r["date"])||
  !choice(r["priority"],["zema","vidutine","auksta"])||!text(r,"instructions")||!text(r,"notes")||
  (r["status"]!==undefined&&r["status"]!=="laukia"))return null;
 return {...r,id,createdAt:now,status:"laukia",inspection:null,comments:[],history:[{at:now,text:"Darbas sukurtas"}]};
}
/** No HTTP route yet. Caller must parse bounded JSON; this service only
 * supports manual creation. Job completion, GPS, notifications, recurrence,
 * update, archive, delete and full client integration remain release blockers.
 */
export async function createCoreRecord(ctx:CreateContext,collection:CreateCollection,input:unknown):Promise<Response>{
 const fail=(status:number,code:string)=>json(status,{ok:false,code});
 if(!sameOriginPost(ctx.request))return fail(403,"ORIGIN_DENIED");
 if(ctx.env?.SA_CORE_WRITE_ENABLED!=="true"||!ctx.env.SA_DB)return fail(503,"WRITE_UNAVAILABLE");
 const token=cookieValue(ctx.request),org=ctx.request.headers.get("x-organization-id")||"";
 if(!token)return fail(401,"LOGIN_REQUIRED");
 if(!UUID.test(org)||!Object.hasOwn(CREATE_SQL,collection))return fail(400,"INVALID_INPUT");
 const id=crypto.randomUUID(),record=prepareCreate(collection,input,id,new Date().toISOString());
 if(!record)return fail(400,"UNSUPPORTED_OR_INVALID_RECORD");
 try{
 const args:unknown[]=[id,org,JSON.stringify(record),record["status"],...(collection==="jobs"?[record["addressId"],record["date"]]:[]),await sha256(token),org,collection,...(collection==="jobs"?[org,record["addressId"]]:[])];
 const result=await ctx.env.SA_DB.prepare(CREATE_SQL[collection]).bind(...args).first<{id:string}>();
 if(result?.id!==id)return fail(403,"WRITE_DENIED_OR_TARGET_UNAVAILABLE");
 return json(201,{ok:true,item:record});
 }catch{return fail(503,"WRITE_UNCONFIRMED");}
}
