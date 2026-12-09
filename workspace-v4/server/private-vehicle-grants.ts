import {json,cookieValue,sha256} from "../../server/sa-v3-access.ts";
import {CURRENT_ACCESS_SQL} from "../../server/sa-v3-current-access.ts";
import {sameOriginPost} from "../../server/security/request-origin.ts";
import {inventoryId} from "./inventory-contract.mjs";
import {vehicleSchemaReady,vehicleGrant} from "./private-vehicles.mjs";
const fail=(s:number,code:string)=>json(s,{ok:false,code});
const admin="EXISTS(SELECT 1 FROM ("+CURRENT_ACCESS_SQL+") a WHERE a.organizationId=? AND a.userId=? AND a.role='admin')";
const target="EXISTS(SELECT 1 FROM sa_memberships m JOIN sa_users u ON u.id=m.user_id JOIN sa_account_directory d ON d.organization_id=m.organization_id AND d.user_id=m.user_id WHERE m.organization_id=? AND m.user_id=? AND u.deleted_at IS NULL AND d.deleted_at IS NULL)";
export async function privateVehicleGrants(ctx:any){
 const r:Request=ctx.request,u=new URL(r.url);if(!["GET","POST"].includes(r.method))return fail(405,"METHOD_NOT_ALLOWED");if(r.method==="POST"&&!sameOriginPost(r))return fail(403,"ORIGIN_DENIED");
 try{
 const token=cookieValue(r);if(!token)return fail(401,"LOGIN_REQUIRED");const db=ctx.env.SA_DB,hash=await sha256(token),a=await db.prepare(CURRENT_ACCESS_SQL).bind(hash).first();
 if(!a||a.role!=="admin"||!inventoryId(a.organizationId)||!inventoryId(a.userId))return fail(403,"ACCESS_DENIED");
 if(!await vehicleSchemaReady(db))return fail(503,"PRIVATE_VEHICLE_SCHEMA_NOT_READY");
 const org=a.organizationId,user=a.userId,auth=[hash,org,user];
 if(r.method==="GET"){const id=u.searchParams.get("userId");if(!inventoryId(id)||[...u.searchParams.keys()].join(",")!=="userId")return fail(400,"INVALID");const ok=await db.prepare("SELECT 1 AS ok WHERE "+admin+" AND "+target).bind(...auth,org,id).first();if(!ok)return fail(404,"NOT_FOUND");return json(200,{ok:true,allowed:await vehicleGrant(db,org,id)});}
 if(u.search||r.headers.get("content-type")?.split(";")[0]!=="application/json"||!r.body)return fail(400,"INVALID");const reader=r.body.getReader(),buffer=new Uint8Array(1024);let n=0;try{for(;;){const {done,value}=await reader.read();if(done)break;if(n+value.length>buffer.length){await reader.cancel();return fail(400,"INVALID");}buffer.set(value,n);n+=value.length;}}finally{reader.releaseLock();}
 let c;try{c=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(buffer.subarray(0,n)));}catch{return fail(400,"INVALID");}if(!c||Object.keys(c).sort().join(",")!=="allowed,userId"||!inventoryId(c.userId)||typeof c.allowed!=="boolean")return fail(400,"INVALID");
 const configurableTarget=target.replace("AND u.deleted_at IS NULL","AND m.role<>'admin' AND u.deleted_at IS NULL");
 const now=new Date().toISOString(),event=crypto.randomUUID(),gate="EXISTS(SELECT 1 FROM sa_activity_log WHERE id=? AND organization_id=? AND actor_id=? AND subject_id=?)";
 const result=await db.batch([db.prepare("INSERT INTO sa_activity_log(id,organization_id,actor_id,action,subject_type,subject_id,details_json) SELECT ?,?,?,'account.private_vehicle_permission','account',?,? WHERE "+admin+" AND "+configurableTarget).bind(event,org,user,c.userId,JSON.stringify({allowed:c.allowed}),...auth,org,c.userId),db.prepare("INSERT INTO sa_private_vehicle_grants(organization_id,user_id,allowed,updated_by,updated_at) SELECT ?,?,?,?,? WHERE "+gate+" ON CONFLICT(organization_id,user_id) DO UPDATE SET allowed=excluded.allowed,updated_by=excluded.updated_by,updated_at=excluded.updated_at").bind(org,c.userId,c.allowed?1:0,user,now,event,org,user,c.userId)]);
 if(result.some((v:any)=>v.success!==true)||result[0].meta?.changes!==1||result[1].meta?.changes!==1||await vehicleGrant(db,org,c.userId)!==c.allowed)return fail(409,"PERMISSION_UNCONFIRMED");return json(200,{ok:true,allowed:c.allowed});
 }catch{return fail(503,"PRIVATE_VEHICLE_PERMISSION_UNCONFIRMED");}
}
