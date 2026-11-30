import {recordVersion,RECORD_VERSION} from "./security/record-version.ts";
import {cookieValue,sha256,json,type SAContext} from "./sa-v3-access.ts";
import {sameOriginPost} from "./security/request-origin.ts";
const GUARD="EXISTS (SELECT 1 FROM sa_sessions s JOIN sa_users u ON u.id=s.user_id JOIN sa_memberships m ON m.user_id=u.id JOIN sa_account_directory d ON d.organization_id=m.organization_id AND d.user_id=u.id WHERE s.session_token_hash=? AND m.organization_id=? AND m.role='admin' AND m.active=1 AND s.revoked_at IS NULL AND s.expires_at>strftime('%Y-%m-%dT%H:%M:%fZ','now') AND u.suspended_at IS NULL AND u.deleted_at IS NULL AND d.suspended_at IS NULL AND d.deleted_at IS NULL AND (d.activation_required=0 OR d.activation_completed_at IS NOT NULL))";
const TABLES={addresses:"sa_addresses",people:"sa_people",jobs:"sa_jobs"} as const;
const FIELDS={addresses:{notes:5000,instructions:5000,accessCode:200},people:{notes:5000,phone:100,positionTitle:160,employeeCode:100},jobs:{notes:5000,instructions:5000}} as const;
type Collection=keyof typeof TABLES;
type Context=SAContext & {env:SAContext["env"] & {SA_CORE_WRITE_ENABLED?:string}};
const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][0-9a-f]{3}-[a-f0-9]{12}$/i;
export function validateDetailPatch(collection:Collection,patch:unknown):Record<string,string>|null{
 if(!Object.hasOwn(FIELDS,collection)||!patch||typeof patch!=="object"||Array.isArray(patch))return null;
 const fields=FIELDS[collection] as Readonly<Record<string,number>>;
 const entries=Object.entries(patch);
 if(!entries.length||entries.some(([key,value])=>!Object.hasOwn(fields,key)||typeof value!=="string"||value.includes("\u0000")||value.length>fields[key]!))return null;
 return Object.fromEntries(entries) as Record<string,string>;
}
/** Staged administrator-only detail editing, not full structural edit.
 * Exact original JSON and updated_at checked in UPDATE to prevent lost writes.
 * Caller-supplied snapshot timestamp is not trusted as authorization.
 * Name, address, GPS, assignment, employment dates, status and scheduling
 * transitions are deliberately excluded until their cross-record rules exist.
 */
export async function editCoreDetails(ctx:Context,collection:Collection,id:string,expectedVersion:string,patch:unknown):Promise<Response>{
 const fail=(status:number,code:string)=>json(status,{ok:false,code});
 if(!sameOriginPost(ctx.request))return fail(403,"ORIGIN_DENIED");
 if(ctx.env?.SA_CORE_WRITE_ENABLED!=="true"||!ctx.env.SA_DB)return fail(503,"WRITE_UNAVAILABLE");
 const token=cookieValue(ctx.request),org=ctx.request.headers.get("x-organization-id")||"";
 if(!token)return fail(401,"LOGIN_REQUIRED");
 if(!UUID.test(org)||!UUID.test(id)||!Object.hasOwn(TABLES,collection)||typeof expectedVersion!=="string"||!RECORD_VERSION.test(expectedVersion))return fail(400,"INVALID_INPUT");
 const values=validateDetailPatch(collection,patch);
 if(!values)return fail(400,"UNSUPPORTED_OR_INVALID_PATCH");
 const table=TABLES[collection],db=ctx.env.SA_DB;
 try{
 const digest=await sha256(token);
 const row=await db.prepare("SELECT data_json,updated_at FROM "+table+" WHERE organization_id=? AND id=? AND deleted_at IS NULL AND "+GUARD).bind(org,id,digest,org).first<{data_json:string;updated_at:string}>();
 if(!row)return fail(403,"WRITE_DENIED_OR_TARGET_UNAVAILABLE");
 if(await recordVersion(row.updated_at,row.data_json)!==expectedVersion)return fail(409,"VERSION_CONFLICT");
 const prior:unknown=JSON.parse(row.data_json);
 if(!prior||typeof prior!=="object"||Array.isArray(prior)||Object.hasOwn(prior,"deletedAt"))return fail(409,"INVALID_RECORD_STATE");
 const now=new Date(Math.max(Date.now(),Date.parse(row.updated_at)+1)).toISOString();
 const next:Record<string,unknown>={...prior,...values,id};
 if(collection==="jobs"){
  if(!Array.isArray(next["history"]))return fail(409,"INVALID_RECORD_STATE");
  next["history"]=[...next["history"],{at:now,text:"Redaguota"}];
 }
 const changed=await db.prepare("UPDATE "+table+" SET data_json=?,updated_at=? WHERE organization_id=? AND id=? AND deleted_at IS NULL AND updated_at=? AND data_json=? AND "+GUARD+" RETURNING id").bind(JSON.stringify(next),now,org,id,row.updated_at,row.data_json,digest,org).first<{id:string}>();
 if(changed?.id!==id)return fail(409,"VERSION_CONFLICT_OR_ACCESS_CHANGED");
 return json(200,{ok:true,item:{...next,recordVersion:await recordVersion(now,JSON.stringify(next))},updatedAt:now});
 }catch{return fail(503,"WRITE_UNCONFIRMED");}
}
