import {dispatch} from "../../server/sa-v4-auth.ts";
import {json,cookieValue,sha256} from "../../server/sa-v3-access.ts";
import {CURRENT_ACCESS_SQL} from "../../server/sa-v3-current-access.ts";
import {configuredAuthOrigin,sameOriginPost} from "../../server/security/request-origin.ts";
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL=/^[^@\s]{1,64}@[a-z0-9.-]+\.[a-z]{2,}$/i;
const guard="EXISTS(SELECT 1 FROM ("+CURRENT_ACCESS_SQL+") a WHERE a.userId=? AND a.organizationId=? AND a.role='admin')";
const auditGuard="EXISTS(SELECT 1 FROM sa_activity_log l WHERE l.id=? AND l.organization_id=? AND l.actor_id=? AND l.subject_type='dc_personnel_grant' AND l.subject_id=?)";
const audit="INSERT INTO sa_activity_log(id,organization_id,actor_id,action,subject_type,subject_id,details_json) SELECT ?,?,?,?,'dc_personnel_grant',?,'{}' WHERE ";
async function readCommand(request){
 if(request.headers.get("content-type")?.split(";")[0].trim().toLowerCase()!=="application/json"||!request.body)throw Error("INVALID");
 const reader=request.body.getReader(),buffer=new Uint8Array(4096);let offset=0;
 try{for(;;){const {done,value}=await reader.read();if(done)break;if(offset+value.length>buffer.length){await reader.cancel();throw Error("INVALID");}buffer.set(value,offset);offset+=value.length;}
 const c=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(buffer.subarray(0,offset)));
 if(!c||typeof c!=="object"||Array.isArray(c))throw Error("INVALID");
 if(c.action==="grant"&&Object.keys(c).sort().join(",")==="action,actorEmail,actorId,confirmation"&&c.confirmation==="SUTEIKTI DC PERSONALUI"&&typeof c.actorId==="string"&&UUID.test(c.actorId)&&typeof c.actorEmail==="string"&&c.actorEmail.length<=254&&EMAIL.test(c.actorEmail)&&c.actorEmail===c.actorEmail.trim().toLowerCase())return c;
 if(c.action==="revoke"&&Object.keys(c).sort().join(",")==="action,confirmation,id"&&c.confirmation==="ATŠAUKTI DC PERSONALĄ"&&typeof c.id==="string"&&UUID.test(c.id))return c;
 throw Error("INVALID");
 }finally{reader.releaseLock();}
}
export async function dcPersonnelGrants(ctx){
 const request=ctx.request,env=ctx.env,u=new URL(request.url);
 if(!["GET","POST"].includes(request.method)||u.search)return json(405,{ok:false,code:"METHOD_NOT_ALLOWED"});
 if(!configuredAuthOrigin(request,env.SA_V4_ORIGIN)||request.method==="POST"&&!sameOriginPost(request))return json(403,{ok:false,code:"ORIGIN_DENIED"});
 const token=cookieValue(request);if(!token)return json(401,{ok:false,code:"LOGIN_REQUIRED"});
 const access=await dispatch({...ctx,request:new Request(request.url,{method:"GET",headers:{cookie:request.headers.get("cookie")||""}})},"access");
 if(access.status!==200)return access;
 const principal=await access.json();if(principal.ok!==true||principal.role!=="admin"||principal.permissions?.people!=="edit"||!UUID.test(principal.organization?.id||"")||!UUID.test(principal.user?.id||""))return json(403,{ok:false,code:"DC_PERSONNEL_ADMIN_REQUIRED"});
 const org=principal.organization.id,actor=principal.user.id,db=env.SA_DB,auth=[await sha256(token),actor,org];
 try{
  const schema=await db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='sa_dc_personnel_grants'").first();
  if(!schema)return request.method==="GET"?json(200,{ok:true,ready:false,grants:[]}):json(503,{ok:false,code:"DC_PERSONNEL_SCHEMA_PENDING"});
  if(request.method==="GET"){
   const r=await db.prepare("SELECT id,actor_user_id AS actorId,actor_email AS actorEmail,created_at AS createdAt FROM sa_dc_personnel_grants WHERE organization_id=? AND revoked_at IS NULL AND "+guard+" ORDER BY created_at DESC,id LIMIT 101").bind(org,...auth).all();
   if(r.success!==true||!Array.isArray(r.results)||r.results.length>100)throw Error("READ");
   return json(200,{ok:true,ready:true,grants:r.results});
  }
  let c;try{c=await readCommand(request)}catch{return json(400,{ok:false,code:"DC_PERSONNEL_COMMAND_INVALID"});}
  const id=c.action==="grant"?crypto.randomUUID():c.id,now=new Date().toISOString(),auditId=crypto.randomUUID(),aa=[auditId,org,actor,id];
  const condition=c.action==="grant"?"NOT EXISTS(SELECT 1 FROM sa_dc_personnel_grants WHERE organization_id=? AND actor_user_id=? AND actor_email=? COLLATE NOCASE AND revoked_at IS NULL)":"EXISTS(SELECT 1 FROM sa_dc_personnel_grants WHERE organization_id=? AND id=? AND revoked_at IS NULL)";
  const params=c.action==="grant"?[org,c.actorId,c.actorEmail]:[org,id];
  const a=db.prepare(audit+guard+" AND "+condition).bind(auditId,org,actor,"dc.personnel."+c.action,id,...auth,...params);
  const w=c.action==="grant"?db.prepare("INSERT INTO sa_dc_personnel_grants(id,organization_id,granted_by,actor_user_id,actor_email,created_at) SELECT ?,?,?,?,?,? WHERE "+auditGuard).bind(id,org,actor,c.actorId,c.actorEmail,now,...aa):db.prepare("UPDATE sa_dc_personnel_grants SET revoked_at=? WHERE organization_id=? AND id=? AND revoked_at IS NULL AND "+auditGuard).bind(now,org,id,...aa);
  const r=db.prepare("SELECT id,revoked_at AS revokedAt FROM sa_dc_personnel_grants WHERE organization_id=? AND id=? AND "+auditGuard).bind(org,id,...aa);
  const out=await db.batch([a,w,r]);if(!Array.isArray(out)||out.length!==3||out.some(x=>x.success!==true))throw Error("WRITE");
  if(out[0].meta?.changes===0&&out[1].meta?.changes===0)return json(409,{ok:false,code:"DC_PERSONNEL_GRANT_CONFLICT"});
  if(out[0].meta?.changes!==1||out[1].meta?.changes!==1||out[2].results?.[0]?.id!==id||Boolean(out[2].results[0].revokedAt)!==(c.action==="revoke"))throw Error("WRITE");
  return json(200,{ok:true,id,revoked:c.action==="revoke"});
 }catch{return json(503,{ok:false,code:"DC_PERSONNEL_GRANT_UNCONFIRMED"});}
}
