import {dispatch} from "../../server/sa-v4-auth.ts";
import {json,cookieValue,sha256} from "../../server/sa-v3-access.ts";
import {CURRENT_ACCESS_SQL} from "../../server/sa-v3-current-access.ts";
import {configuredAuthOrigin,sameOriginPost} from "../../server/security/request-origin.ts";
const uuid=v=>typeof v==="string"&&/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(v);
const adminGuard="EXISTS(SELECT 1 FROM ("+CURRENT_ACCESS_SQL+") a WHERE a.organizationId=? AND a.userId=? AND a.role='admin')";
const staffGuard="EXISTS(SELECT 1 FROM sa_memberships m JOIN sa_users u ON u.id=m.user_id JOIN sa_account_directory d ON d.organization_id=m.organization_id AND d.user_id=m.user_id WHERE m.organization_id=? AND m.user_id=? AND m.role IN ('worker','manager') AND u.deleted_at IS NULL AND d.deleted_at IS NULL)";
async function readGrant(db,org,user){const row=await db.prepare("SELECT allowed FROM sa_staff_share_permissions WHERE organization_id=? AND user_id=?").bind(org,user).first();return row?.allowed===1;}
async function command(r){if(r.headers.get("content-type")?.split(";")[0].trim().toLowerCase()!=="application/json"||!r.body)throw Error("INVALID");const reader=r.body.getReader(),buffer=new Uint8Array(1024);let n=0;try{for(;;){const {done,value}=await reader.read();if(done)break;if(n+value.length>buffer.length){await reader.cancel();throw Error("INVALID");}buffer.set(value,n);n+=value.length;}const x=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(buffer.subarray(0,n)));if(!x||Object.keys(x).sort().join(",")!=="allowed,userId"||!uuid(x.userId)||typeof x.allowed!=="boolean")throw Error("INVALID");return x;}finally{reader.releaseLock();}}
export async function staffSharing(ctx){
 const r=ctx.request,e=ctx.env;if(!["GET","POST"].includes(r.method))return json(405,{ok:false,code:"METHOD_NOT_ALLOWED"});
 if(!configuredAuthOrigin(r,e.SA_V4_ORIGIN)||r.method==="POST"&&!sameOriginPost(r))return json(403,{ok:false,code:"ORIGIN_DENIED"});
 const token=cookieValue(r);if(!token)return json(401,{ok:false,code:"LOGIN_REQUIRED"});
 const access=await dispatch({...ctx,request:new Request(r.url,{method:"GET",headers:{cookie:r.headers.get("cookie")||""}})},"access");if(access.status!==200)return access;
 const p=await access.json();if(p.ok!==true||!uuid(p.organization?.id)||!uuid(p.user?.id)||!["admin","worker","manager"].includes(p.role))return json(403,{ok:false,code:"ACCESS_DENIED"});
 const org=p.organization.id,actor=p.user.id,db=e.SA_DB,hash=await sha256(token),guard=[hash,org,actor];
 try{
  if(r.method==="GET"){const q=new URL(r.url).searchParams,target=q.get("userId");if([...q.keys()].some(k=>k!=="userId")||q.getAll("userId").length>1)return json(400,{ok:false,code:"SHARE_INPUT_INVALID"});
   if(target!==null){if(p.role!=="admin"||!uuid(target))return json(403,{ok:false,code:"ACCESS_DENIED"});const valid=await db.prepare("SELECT 1 AS ok WHERE "+adminGuard+" AND "+staffGuard).bind(...guard,org,target).first();if(valid?.ok!==1)return json(403,{ok:false,code:"ACCESS_DENIED"});return json(200,{ok:true,allowed:await readGrant(db,org,target)});}
   const allowed=p.role==="admin"||["view","edit"].includes(p.permissions?.photos)&&["view","edit"].includes(p.permissions?.jobs)&&await readGrant(db,org,actor);return json(200,{ok:true,allowed});
  }
  if(p.role!=="admin"||new URL(r.url).search)return json(403,{ok:false,code:"ACCESS_DENIED"});
  let c;try{c=await command(r);}catch{return json(400,{ok:false,code:"SHARE_INPUT_INVALID"});}
  const event=crypto.randomUUID(),now=new Date().toISOString();
  const out=await db.batch([
   db.prepare("INSERT INTO sa_activity_log(id,organization_id,actor_id,action,subject_type,subject_id,details_json) SELECT ?,?,?,'account.sharing_permission','account',?,? WHERE "+adminGuard+" AND "+staffGuard).bind(event,org,actor,c.userId,JSON.stringify({allowed:c.allowed}),...guard,org,c.userId),
   db.prepare("INSERT INTO sa_staff_share_permissions(organization_id,user_id,allowed,updated_by,updated_at) SELECT ?,?,?,?,? WHERE EXISTS(SELECT 1 FROM sa_activity_log WHERE id=? AND organization_id=? AND actor_id=? AND subject_id=?) ON CONFLICT(organization_id,user_id) DO UPDATE SET allowed=excluded.allowed,updated_by=excluded.updated_by,updated_at=excluded.updated_at").bind(org,c.userId,c.allowed?1:0,actor,now,event,org,actor,c.userId),
   db.prepare("SELECT allowed FROM sa_staff_share_permissions WHERE organization_id=? AND user_id=? AND EXISTS(SELECT 1 FROM sa_activity_log WHERE id=? AND organization_id=? AND actor_id=? AND subject_id=?)").bind(org,c.userId,event,org,actor,c.userId)
  ]);
  if(out.some(v=>v.success!==true)||out[0].meta?.changes!==1||out[1].meta?.changes!==1||out[2].results?.[0]?.allowed!==(c.allowed?1:0))return json(409,{ok:false,code:"SHARE_PERMISSION_UNCONFIRMED"});
  return json(200,{ok:true,allowed:c.allowed});
 }catch{return json(503,{ok:false,code:"SHARE_PERMISSION_UNAVAILABLE"});}
}
