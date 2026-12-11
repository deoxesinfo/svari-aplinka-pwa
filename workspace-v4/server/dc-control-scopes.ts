import {dispatch} from "../../server/sa-v4-auth.ts";
import {json,cookieValue,sha256} from "../../server/sa-v3-access.ts";
import {CURRENT_ACCESS_SQL} from "../../server/sa-v3-current-access.ts";
import {configuredAuthOrigin,sameOriginPost} from "../../server/security/request-origin.ts";
import {controlUuid,normalizeScopes,scopeReviewCommand} from "./dc-control-scope-contract.mjs";
const guard="EXISTS(SELECT 1 FROM ("+CURRENT_ACCESS_SQL+") a WHERE a.userId=? AND a.organizationId=? AND a.role='admin')";
const parent="EXISTS(SELECT 1 FROM sa_dc_personnel_grants g JOIN sa_memberships m ON m.organization_id=g.organization_id AND m.user_id=g.granted_by JOIN sa_users u ON u.id=m.user_id JOIN sa_account_directory d ON d.organization_id=m.organization_id AND d.user_id=m.user_id WHERE g.id=? AND g.organization_id=? AND g.revoked_at IS NULL AND m.role='admin' AND m.active=1 AND u.suspended_at IS NULL AND u.deleted_at IS NULL AND d.suspended_at IS NULL AND d.deleted_at IS NULL AND (d.activation_required=0 OR d.activation_completed_at IS NOT NULL))";
// Reject newly added/changed expired temporary grants at the atomic write boundary.
const freshTemporary="NOT EXISTS(SELECT 1 FROM json_each(?) n WHERE n.type='object' AND (json_extract(n.value,'$.expiresAt')<=unixepoch('now') OR json_extract(n.value,'$.expiresAt')>unixepoch('now')+86400) AND NOT EXISTS(SELECT 1 FROM sa_dc_control_scopes s JOIN json_each(s.scopes_json) old ON old.key=n.key WHERE s.grant_id=? AND s.organization_id=? AND old.type='object' AND json_extract(old.value,'$.level')=json_extract(n.value,'$.level') AND json_extract(old.value,'$.expiresAt')=json_extract(n.value,'$.expiresAt')))";
const audited="EXISTS(SELECT 1 FROM sa_activity_log l WHERE l.id=? AND l.organization_id=? AND l.actor_id=? AND l.subject_type='dc_control_scope' AND l.subject_id=?)";
async function body(r){
 if(r.headers.get("content-type")?.split(";")[0].trim().toLowerCase()!=="application/json"||!r.body)throw Error("INVALID");
 const reader=r.body.getReader(),buffer=new Uint8Array(8192);let n=0;
 try{for(;;){const {done,value}=await reader.read();if(done)break;if(n+value.length>buffer.length){await reader.cancel();throw Error("INVALID");}buffer.set(value,n);n+=value.length;}return JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(buffer.subarray(0,n)));}
 finally{reader.releaseLock();}
}
export async function dcControlScopes(ctx){
 const r=ctx.request,e=ctx.env;
 if(!["GET","POST"].includes(r.method)||new URL(r.url).search)return json(405,{ok:false,code:"METHOD_NOT_ALLOWED"});
 if(!configuredAuthOrigin(r,e.SA_V4_ORIGIN)||r.method==="POST"&&!sameOriginPost(r))return json(403,{ok:false,code:"ORIGIN_DENIED"});
 const token=cookieValue(r);if(!token)return json(401,{ok:false,code:"LOGIN_REQUIRED"});
 const access=await dispatch({...ctx,request:new Request(r.url,{method:"GET",headers:{cookie:r.headers.get("cookie")||""}})},"access");
 if(access.status!==200)return access;
 const a=await access.json();if(a.ok!==true||a.role!=="admin"||a.permissions?.account!=="edit"||a.permissions?.people!=="edit"||!controlUuid(a.organization?.id)||!controlUuid(a.user?.id))return json(403,{ok:false,code:"CONTROL_ADMIN_REQUIRED"});
 const org=a.organization.id,actor=a.user.id,db=e.SA_DB,auth=[await sha256(token),actor,org];
 try{
  const schema=await db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='sa_dc_control_scopes'").first();
  if(!schema)return r.method==="GET"?json(200,{ok:true,ready:false,grants:[]}):json(503,{ok:false,code:"CONTROL_SCHEMA_PENDING"});
  const live=e.SA_V4_CORE_PRODUCTION_ENABLED==="true",preview=e.SA_V4_STAFF_PREVIEW_ENABLED==="true",reviewEnvironment=live===preview?null:live?"production":"preview";
  if(r.method==="GET"){
   const out=await db.prepare("SELECT g.id AS grantId,g.actor_email AS actorEmail,s.revision,s.scopes_json AS scopesJson FROM sa_dc_personnel_grants g LEFT JOIN sa_dc_control_scopes s ON s.grant_id=g.id AND s.organization_id=g.organization_id WHERE g.organization_id=? AND g.revoked_at IS NULL AND "+guard+" ORDER BY g.created_at DESC,g.id LIMIT 101").bind(org,...auth).all();
   if(out.success!==true||!Array.isArray(out.results)||out.results.length>100)throw Error("READ");
   return json(200,{ok:true,ready:true,reviewEnvironment,grants:out.results.map(g=>({grantId:g.grantId,actorEmail:g.actorEmail,revision:g.revision??null,scopes:g.scopesJson===null?{}:normalizeScopes(JSON.parse(g.scopesJson))}))});
  }
  let c;try{c=scopeReviewCommand(await body(r),{environment:reviewEnvironment,org,adminId:actor,now:Date.now()});}catch{return json(400,{ok:false,code:"CONTROL_SCOPE_INVALID"});}
  const id=crypto.randomUUID(),now=new Date().toISOString(),data=JSON.stringify(c.scopes),aa=[id,org,actor,c.grantId];
  const unchanged=c.expectedRevision===null?"NOT EXISTS(SELECT 1 FROM sa_dc_control_scopes WHERE grant_id=?)":"EXISTS(SELECT 1 FROM sa_dc_control_scopes WHERE grant_id=? AND organization_id=? AND revision=?)";
  const revisionArgs=c.expectedRevision===null?[c.grantId]:[c.grantId,org,c.expectedRevision];
  const log=db.prepare("INSERT INTO sa_activity_log(id,organization_id,actor_id,action,subject_type,subject_id,details_json) SELECT ?,?,?,'dc.control.scopes.replace','dc_control_scope',?,json_object('expectedRevision',?,'scopes',json(?),'before',json(COALESCE((SELECT scopes_json FROM sa_dc_control_scopes WHERE grant_id=? AND organization_id=?),'{}'))) WHERE "+guard+" AND "+parent+" AND "+unchanged+" AND "+freshTemporary).bind(id,org,actor,c.grantId,c.expectedRevision,data,c.grantId,org,...auth,c.grantId,org,...revisionArgs,data,c.grantId,org);
  const write=db.prepare("INSERT INTO sa_dc_control_scopes(grant_id,organization_id,revision,scopes_json,updated_by,updated_at) SELECT ?,?,?,?,?,? WHERE "+audited+" ON CONFLICT(grant_id) DO UPDATE SET revision=excluded.revision,scopes_json=excluded.scopes_json,updated_by=excluded.updated_by,updated_at=excluded.updated_at WHERE sa_dc_control_scopes.organization_id=excluded.organization_id").bind(c.grantId,org,id,data,actor,now,...aa);
  const read=db.prepare("SELECT revision,scopes_json AS scopesJson FROM sa_dc_control_scopes WHERE grant_id=? AND organization_id=? AND "+audited).bind(c.grantId,org,...aa);
  const out=await db.batch([log,write,read]);if(!Array.isArray(out)||out.length!==3||out.some(x=>x.success!==true))throw Error("WRITE");
  if(out[0].meta?.changes===0&&out[1].meta?.changes===0)return json(409,{ok:false,code:"CONTROL_SCOPE_CONFLICT"});
  if(out[0].meta?.changes!==1||out[1].meta?.changes!==1||out[2].results?.[0]?.revision!==id||out[2].results[0].scopesJson!==data)throw Error("WRITE");
  return json(200,{ok:true,grantId:c.grantId,revision:id,scopes:c.scopes});
 }catch{return json(503,{ok:false,code:"CONTROL_SCOPE_UNCONFIRMED"});}
}
