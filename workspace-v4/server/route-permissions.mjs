import {normalizeRoutePermissions} from "../src/lib/route-permissions.mjs";
export async function routePermissionsReady(db){
 const row=await db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='sa_user_route_permissions'").first();
 return row?.name==="sa_user_route_permissions";
}
export async function readRoutePermissions(db,org,user,ready=true){
 if(!ready)return normalizeRoutePermissions();
 const rows=await db.prepare("SELECT route_key,access FROM sa_user_route_permissions WHERE organization_id=? AND user_id=? LIMIT 2").bind(org,user).all();
 if(rows.success!==true||!Array.isArray(rows.results)||rows.results.length>1)throw Error("ROUTE_PERMISSIONS_UNCONFIRMED");
 return normalizeRoutePermissions(Object.fromEntries(rows.results.map(r=>[r.route_key,r.access])));
}
export async function listRoutePermissions(db,org,auth,args){
 const rows=await db.prepare("SELECT user_id,route_key,access FROM sa_user_route_permissions WHERE organization_id=? AND "+auth+" LIMIT 501").bind(org,...args).all();
 if(rows.success!==true||!Array.isArray(rows.results)||rows.results.length>500)throw Error("ROUTE_PERMISSIONS_UNCONFIRMED");
 const result=Object.create(null);for(const r of rows.results)result[r.user_id]=normalizeRoutePermissions({[r.route_key]:r.access});
 return result;
}
// Only the Tabelis API consumes this clause. No substitution of staff role with admin.
export function tabelisActorClause(staff=false,level="view"){
 if(!["view","edit"].includes(level))throw Error("ROUTE_PERMISSIONS_INVALID");
 if(!staff)return "a.role='admin'";
 const access=level==="edit"?"rp.access='edit'":"rp.access IN ('view','edit')";
 return "(a.role='admin' OR (a.role IN ('worker','manager') AND json_extract(a.permissions_json,'$.addresses') IN ('view','edit') AND EXISTS(SELECT 1 FROM sa_user_route_permissions rp WHERE rp.organization_id=a.organizationId AND rp.user_id=a.userId AND rp.route_key='tabelis' AND "+access+") AND EXISTS(SELECT 1 FROM sa_person_accounts pa JOIN sa_people p ON p.organization_id=pa.organization_id AND p.id=pa.person_id WHERE pa.organization_id=a.organizationId AND pa.user_id=a.userId AND p.deleted_at IS NULL AND p.status IN ('aktyvus','atostogos') AND json_extract(p.data_json,'$.role')=CASE a.role WHEN 'worker' THEN 'darbuotojas' ELSE 'vadybininkas' END)))";
}
