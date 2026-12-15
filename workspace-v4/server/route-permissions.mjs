import {normalizeRoutePermissions} from "../src/lib/route-permissions.mjs";
import {INVENTORY_PERMISSION_KEYS,INVENTORY_MODULES,inventoryRights} from "../src/lib/inventory-permissions.mjs";
// Migration 0022 constrains route_key to 'tabelis'. The employee grant is stored in
// the existing atomic account lifecycle permission snapshot, not an incompatible row.
const levels=["none","view","edit"];
const approvedInitialFingerprint="07dcdcf9b827a062e3e192608985d098275123e7e2630c5df05ca06ef8be8238";
// Owner-approved initial grant for one existing account, with no raw identity in public source.
// A persisted explicit none always overrides it; no other worker receives a default.
export async function approvedEmployeeInitialGrant(userId){
 if(typeof userId!=="string"||!(/^[a-f0-9-]{36}$/i.test(userId)))return false;
 const bytes=new TextEncoder().encode("sa-employee-tabelis-v4579:"+userId);
 const digest=await crypto.subtle.digest("SHA-256",bytes);
 return Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,"0")).join("")===approvedInitialFingerprint;
}
const employeeGrantSQL=(org,user)=>"(SELECT json_extract(e.details_json,'$.employeeTabelisAccess') FROM sa_account_lifecycle_events e WHERE e.organization_id="+org+" AND e.subject_user_id="+user+" AND e.event_type IN ('account_prepare','account_permissions') AND json_type(e.details_json,'$.employeeTabelisAccess') IS NOT NULL ORDER BY e.rowid DESC LIMIT 1)";
// Existing atomic account lifecycle snapshot, as for employeeTabelis. Legacy events do not erase grants.
export const inventorySnapshotSQL=(org,user)=>"(SELECT json_extract(e.details_json,'$.inventoryAccess') FROM sa_account_lifecycle_events e WHERE e.organization_id="+org+" AND e.subject_user_id="+user+" AND e.event_type IN ('account_prepare','account_permissions') AND json_type(e.details_json,'$.inventoryAccess') IS NOT NULL ORDER BY e.rowid DESC LIMIT 1)";
export function inventoryGrantSQL(org,user,key){if(!INVENTORY_PERMISSION_KEYS.includes(key))throw Error("ROUTE_PERMISSIONS_INVALID");return "json_extract("+inventorySnapshotSQL(org,user)+",'$."+key+"')";}
export const inventoryAnyReminderEditSQL=(org,user)=>"("+INVENTORY_MODULES.filter(m=>m.kind!=="fuel").map(m=>inventoryGrantSQL(org,user,m.key)+"='edit'").join(" OR ")+")";
export const inventoryReminderKindEditSQL=(org,user,kind)=>"(CASE "+kind+INVENTORY_MODULES.filter(m=>m.kind!=="fuel").map(m=>" WHEN '"+m.kind+"' THEN "+inventoryGrantSQL(org,user,m.key)).join("")+" ELSE 'none' END)='edit'";
const projection="SELECT m.user_id,m.role,rp.access AS tabelis,(SELECT p.access FROM sa_user_permissions p WHERE p.organization_id=m.organization_id AND p.user_id=m.user_id AND p.module='addresses') AS addressAccess,"+employeeGrantSQL("m.organization_id","m.user_id")+" AS employeeAccess,"+inventorySnapshotSQL("m.organization_id","m.user_id")+" AS inventoryAccess FROM sa_memberships m LEFT JOIN sa_user_route_permissions rp ON rp.organization_id=m.organization_id AND rp.user_id=m.user_id AND rp.route_key='tabelis'";
export function resolveEmployeeGrant(row,initial=false){
 if(row.employeeAccess!=null)return levels.includes(row.employeeAccess)?row.employeeAccess:"none";
 if(initial)return "edit";
 // Preserve precisely the old manager access until an explicit new grant is saved.
 return row.role==="manager"&&["view","edit"].includes(row.addressAccess)&&levels.includes(row.tabelis)?row.tabelis:"none";
}
async function fromRow(row){let extra={};if(row.inventoryAccess!=null){try{extra=inventoryRights(JSON.parse(row.inventoryAccess));}catch{extra=inventoryRights();}}return normalizeRoutePermissions({tabelis:row.tabelis??"none",employeeTabelis:resolveEmployeeGrant(row,row.employeeAccess==null&&await approvedEmployeeInitialGrant(row.user_id)),...extra});}
export async function routePermissionsReady(db){
 const row=await db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='sa_user_route_permissions'").first();
 return row?.name==="sa_user_route_permissions";
}
export async function readRoutePermissions(db,org,user,ready=true){
 if(!ready)return normalizeRoutePermissions();
 const rows=await db.prepare(projection+" WHERE m.organization_id=? AND m.user_id=? LIMIT 2").bind(org,user).all();
 if(rows.success!==true||!Array.isArray(rows.results)||rows.results.length!==1)throw Error("ROUTE_PERMISSIONS_UNCONFIRMED");
 return fromRow(rows.results[0]);
}
export async function listRoutePermissions(db,org,auth,args){
 const rows=await db.prepare(projection+" WHERE m.organization_id=? AND "+auth+" LIMIT 501").bind(org,...args).all();
 if(rows.success!==true||!Array.isArray(rows.results)||rows.results.length>500)throw Error("ROUTE_PERMISSIONS_UNCONFIRMED");
 const result=Object.create(null);for(const r of rows.results)result[r.user_id]=await fromRow(r);
 return result;
}
export function employeeActorClause(level="view",initial=false){
 if(!["view","edit"].includes(level))throw Error("ROUTE_PERMISSIONS_INVALID");
 const people=level==="edit"?"='edit'":"IN ('view','edit')",access=level==="edit"?"='edit'":"IN ('view','edit')";
 const legacy="CASE WHEN a.role='manager' AND json_extract(a.permissions_json,'$.addresses') IN ('view','edit') THEN (SELECT rp.access FROM sa_user_route_permissions rp WHERE rp.organization_id=a.organizationId AND rp.user_id=a.userId AND rp.route_key='tabelis') ELSE 'none' END";
 const grant="coalesce("+employeeGrantSQL("a.organizationId","a.userId")+","+(initial===true?"'edit'":legacy)+",'none')";
 return "(a.role='admin' OR (a.role IN ('worker','manager') AND json_extract(a.permissions_json,'$.people') "+people+" AND json_extract(a.permissions_json,'$.jobs') IN ('view','edit') AND "+grant+" "+access+" AND EXISTS(SELECT 1 FROM sa_person_accounts pa JOIN sa_people p ON p.organization_id=pa.organization_id AND p.id=pa.person_id WHERE pa.organization_id=a.organizationId AND pa.user_id=a.userId AND p.deleted_at IS NULL AND p.status IN ('aktyvus','atostogos') AND json_extract(p.data_json,'$.role')=CASE a.role WHEN 'worker' THEN 'darbuotojas' ELSE 'vadybininkas' END)))";
}
// Only the Tabelis API consumes this clause. No substitution of staff role with admin.
export function tabelisActorClause(staff=false,level="view"){
 if(!["view","edit"].includes(level))throw Error("ROUTE_PERMISSIONS_INVALID");
 if(!staff)return "a.role='admin'";
 const access=level==="edit"?"rp.access='edit'":"rp.access IN ('view','edit')";
 return "(a.role='admin' OR (a.role IN ('worker','manager') AND json_extract(a.permissions_json,'$.addresses') IN ('view','edit') AND EXISTS(SELECT 1 FROM sa_user_route_permissions rp WHERE rp.organization_id=a.organizationId AND rp.user_id=a.userId AND rp.route_key='tabelis' AND "+access+") AND EXISTS(SELECT 1 FROM sa_person_accounts pa JOIN sa_people p ON p.organization_id=pa.organization_id AND p.id=pa.person_id WHERE pa.organization_id=a.organizationId AND pa.user_id=a.userId AND p.deleted_at IS NULL AND p.status IN ('aktyvus','atostogos') AND json_extract(p.data_json,'$.role')=CASE a.role WHEN 'worker' THEN 'darbuotojas' ELSE 'vadybininkas' END)))";
}
