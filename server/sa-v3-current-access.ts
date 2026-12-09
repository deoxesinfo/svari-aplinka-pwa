import {cookieValue,sha256,json,type SAContext} from "./sa-v3-access.ts";
import {SA_API_MODULES} from "./security/authorization.ts";
import {vehicleGrant} from "../workspace-v4/server/private-vehicles.mjs";
import {routePermissionsReady,readRoutePermissions} from "../workspace-v4/server/route-permissions.mjs";
export const CURRENT_ACCESS_SQL="SELECT u.id AS userId,u.email,u.display_name AS displayName,m.organization_id AS organizationId,m.role,o.name AS organizationName,\n(SELECT json_group_object(p.module,p.access) FROM sa_user_permissions p WHERE p.organization_id=m.organization_id AND p.user_id=m.user_id) AS permissions_json\nFROM sa_sessions s JOIN sa_users u ON u.id=s.user_id JOIN sa_memberships m ON m.user_id=u.id JOIN sa_organizations o ON o.id=m.organization_id\nJOIN sa_account_directory d ON d.organization_id=m.organization_id AND d.user_id=u.id\nWHERE s.session_token_hash=? AND s.revoked_at IS NULL AND s.expires_at>strftime('%Y-%m-%dT%H:%M:%fZ','now')\nAND u.suspended_at IS NULL AND u.deleted_at IS NULL AND m.active=1 AND m.role IN ('admin','manager','worker')\nAND d.suspended_at IS NULL AND d.deleted_at IS NULL AND (d.activation_required=0 OR d.activation_completed_at IS NOT NULL)\nAND (SELECT count(*) FROM sa_memberships WHERE user_id=u.id)=1 LIMIT 1";
/** Single-workspace CLEAN START snapshot. Never trust a role from the browser. */
export async function currentAccess(ctx:SAContext):Promise<Response>{
 if(ctx.request.method!=="GET")return json(405,{ok:false,code:"METHOD_NOT_ALLOWED"});
 if(!ctx.env?.SA_DB)return json(503,{ok:false,code:"ACCESS_UNAVAILABLE"});
 const token=cookieValue(ctx.request);
 if(!token)return json(401,{ok:false,code:"LOGIN_REQUIRED"});
 try{
 const row=await ctx.env.SA_DB.prepare(CURRENT_ACCESS_SQL).bind(await sha256(token)).first<{userId:string;email:string;displayName:string;organizationId:string;organizationName:string;role:string;permissions_json:string}>();
 if(!row)return json(401,{ok:false,code:"LOGIN_REQUIRED"});
 const map=JSON.parse(row.permissions_json) as Record<string,unknown>;
 const permissions=Object.fromEntries(SA_API_MODULES.map(module=>[module,row.role==="admin"||module==="account"?"edit":map[module]==="edit"?"edit":map[module]==="view"?"view":"none"]));
 let privateVehicles=false;try{privateVehicles=await vehicleGrant(ctx.env.SA_DB,row.organizationId,row.userId);}catch{}
 let routePermissions={tabelis:"none"};try{if(await routePermissionsReady(ctx.env.SA_DB))routePermissions=await readRoutePermissions(ctx.env.SA_DB,row.organizationId,row.userId);}catch{/* Subroute access fails closed independently of existing modules. */}
 return json(200,{ok:true,privateVehicles,routePermissions,user:{id:row.userId,email:row.email,displayName:row.displayName},organization:{id:row.organizationId,name:row.organizationName},role:row.role,permissions});
 }catch{return json(503,{ok:false,code:"ACCESS_UNAVAILABLE"});}
}
