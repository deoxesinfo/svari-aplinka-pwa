import {recordVersion,RECORD_VERSION} from "./security/record-version.ts";
import {cookieValue,sha256,json,type SAContext} from "./sa-v3-access.ts";
import {sameOriginPost} from "./security/request-origin.ts";
const GUARD="EXISTS (SELECT 1 FROM sa_sessions s JOIN sa_users u ON u.id=s.user_id JOIN sa_memberships m ON m.user_id=u.id JOIN sa_account_directory d ON d.organization_id=m.organization_id AND d.user_id=u.id WHERE s.session_token_hash=? AND m.organization_id=? AND m.role='admin' AND m.active=1 AND s.revoked_at IS NULL AND s.expires_at>strftime('%Y-%m-%dT%H:%M:%fZ','now') AND u.suspended_at IS NULL AND u.deleted_at IS NULL AND d.suspended_at IS NULL AND d.deleted_at IS NULL AND (d.activation_required=0 OR d.activation_completed_at IS NOT NULL))";
const TABLES={addresses:"sa_addresses",people:"sa_people",jobs:"sa_jobs"} as const;
const TEXT={addresses:{notes:5000,instructions:5000,accessCode:200},people:{notes:5000,phone:100,positionTitle:160,employeeCode:100},jobs:{notes:5000,instructions:5000}} as const;
type Collection=keyof typeof TABLES;
type Context=SAContext & {env:SAContext["env"] & {SA_CORE_WRITE_ENABLED?:string}};
const UUID=/^[a-f0-9]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const date=(v:unknown):v is string=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
const choice=(v:unknown,values:string[])=>typeof v==='string'&&values.includes(v);
const int=(v:unknown,max:number)=>typeof v==='number'&&Number.isInteger(v)&&v>=0&&v<=max;
type Patch=Record<string,string|number|boolean>;
export function validateDetailPatch(collection:Collection,patch:unknown):Patch|null{
 if(!Object.hasOwn(TEXT,collection)||!patch||typeof patch!=="object"||Array.isArray(patch))return null;
 const fields=TEXT[collection] as Readonly<Record<string,number>>;
 const entries=Object.entries(patch);
 if(!entries.length)return null;
 for(const [key,value] of entries){
  if(Object.hasOwn(fields,key)){if(typeof value!=="string"||value.includes("\u0000")||value.length>fields[key]!)return null;continue;}
  const valid=collection==='addresses'?(key==='isPriority'?typeof value==='boolean':key==='entrances'?int(value,10000):key==='stairwellVisitsPerWeek'||key==='territoryVisitsPerWeek'?int(value,7):key==='type'?choice(value,['laiptine','teritorija','abu']):key==='serviceStartedAt'||key==='serviceEndedAt'?date(value):false):collection==='people'?(key==='showPersonnelGroup'?typeof value==='boolean':key==='position'?choice(value,['valytojas','kiemsargis','vadybininkas','kita','']):false):(key==='priority'?choice(value,['zema','vidutine','auksta']):false);
  if(!valid)return null;
 }
 return Object.fromEntries(entries) as Patch;
}
/** Changes with cross-record consequences are still rejected, never silently dropped.
 * Address identity, GPS, employment lifecycle, assignment, scheduling, completion
 * and inspection have dedicated rules and are not ordinary field edits.
 */
export function mergeDetailPatch(collection:Collection,prior:Record<string,unknown>,values:Patch,id:string,now:string):Record<string,unknown>|null{
 if(prior['deletedAt']||prior['archivedAt'])return null;
 const next:Record<string,unknown>={...prior,...values,id};
 if(collection==='addresses'&&date(next['serviceStartedAt'])&&date(next['serviceEndedAt'])&&next['serviceEndedAt']<next['serviceStartedAt'])return null;
 if(collection==='jobs'){
  // Making a completed job urgent reopens it in legacy UI. Until the
  // fresh-GPS reopening path is ported, reject this status transition.
  if(prior['status']==='atlikta'&&prior['priority']!=='auksta'&&values['priority']==='auksta')return null;
  if(!Array.isArray(next['history']))return null;
  next['history']=[...next['history'],{at:now,text:'Redaguota'}];
 }
 return next;
}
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
 const active=collection==='people'?'':' AND archived_at IS NULL';
 try{
 const digest=await sha256(token);
 const row=await db.prepare("SELECT data_json,updated_at,status FROM "+table+" WHERE organization_id=? AND id=? AND deleted_at IS NULL"+active+" AND "+GUARD).bind(org,id,digest,org).first<{data_json:string;updated_at:string;status:string}>();
 if(!row)return fail(403,"WRITE_DENIED_OR_TARGET_UNAVAILABLE");
 if(await recordVersion(row.updated_at,row.data_json)!==expectedVersion)return fail(409,"VERSION_CONFLICT");
 const prior:unknown=JSON.parse(row.data_json);
 if(!prior||typeof prior!=="object"||Array.isArray(prior))return fail(409,"INVALID_RECORD_STATE");
 const now=new Date(Math.max(Date.now(),Date.parse(row.updated_at)+1)).toISOString();
 const next=mergeDetailPatch(collection,{...prior,status:row.status},values,id,now);
 if(!next)return fail(409,"UNSUPPORTED_STATE_TRANSITION");
 const changed=await db.prepare("UPDATE "+table+" SET data_json=?,updated_at=? WHERE organization_id=? AND id=? AND deleted_at IS NULL"+active+" AND updated_at=? AND data_json=? AND status=? AND "+GUARD+" RETURNING id").bind(JSON.stringify(next),now,org,id,row.updated_at,row.data_json,row.status,digest,org).first<{id:string}>();
 if(changed?.id!==id)return fail(409,"VERSION_CONFLICT_OR_ACCESS_CHANGED");
 return json(200,{ok:true,item:{...next,recordVersion:await recordVersion(now,JSON.stringify(next))},updatedAt:now});
 }catch{return fail(503,"WRITE_UNCONFIRMED");}
}
