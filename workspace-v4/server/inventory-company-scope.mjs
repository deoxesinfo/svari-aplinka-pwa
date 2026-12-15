import {companyInventoryAccess,inventoryModuleForKind,INVENTORY_MODULES} from "../src/lib/inventory-permissions.mjs";
import {inventoryGrantSQL} from "./route-permissions.mjs";
import {inventoryId} from "./inventory-contract.mjs";
// The authenticated current-session SQL and live grant are rechecked inside every scoped query/write.
// Exact kind and optional target are checked in the same statement; no role substitution.
export function inventoryStaffEligibilitySQL(alias){if(!["a","x"].includes(alias))throw Error("INVENTORY_SCOPE_INVALID");return "EXISTS(SELECT 1 FROM sa_person_accounts pa JOIN sa_people p ON p.organization_id=pa.organization_id AND p.id=pa.person_id WHERE pa.organization_id="+alias+".organizationId AND pa.user_id="+alias+".userId AND p.deleted_at IS NULL AND p.status IN ('aktyvus','atostogos') AND json_extract(p.data_json,'$.role')=CASE "+alias+".role WHEN 'worker' THEN 'darbuotojas' ELSE 'vadybininkas' END)";}
export function companyScope(actor,kind,write=false,targetId=null){
 const mod=inventoryModuleForKind(kind),level=companyInventoryAccess(actor,kind);
 if(!mod||!actor||!["worker","manager"].includes(actor.role)||typeof actor.accessSQL!=="string"||level==="none"||write&&level!=="edit"||targetId!==null&&!inventoryId(targetId))return null;
 const eligible=inventoryStaffEligibilitySQL("a");
 const grant=inventoryGrantSQL("a.organizationId","a.userId",mod.key);
 const itemKind=kind==="fuel"?"vehicle":kind;
 let guard="EXISTS(SELECT 1 FROM ("+actor.accessSQL+") a WHERE a.organizationId=? AND a.userId=? AND a.role IN ('worker','manager') AND "+eligible+" AND "+grant+(write||level==="edit"?"='edit'":" IN ('view','edit')")+")",auth=[...actor.auth];
 if(targetId!==null){guard+=" AND EXISTS(SELECT 1 FROM sa_inventory_items scoped_item WHERE scoped_item.organization_id=? AND scoped_item.id=? AND scoped_item.kind=?)";auth.push(actor.org,targetId,itemKind);}
 return {db:actor.db,org:actor.org,user:actor.user,auth,guard,owned:false,company:true,kind,canManage:level==="edit",canToggle:false};
}
export async function companyTarget(actor,id,write=false,requested=null){
 if(!inventoryId(id))return null;
 for(const kind of requested?[requested]:["vehicle","supply","tool"]){
  const scope=companyScope(actor,kind,write,id);if(!scope)continue;
  const row=await scope.db.prepare("SELECT 1 AS allowed WHERE "+scope.guard).bind(...scope.auth).first();if(row?.allowed===1)return scope;
 }
 return null;
}
export async function companyRelatedTarget(actor,table,id){
 if(!inventoryId(id)||!["assignment","reminder"].includes(table))return null;
 const kinds=table==="assignment"?["tool"]:["vehicle","supply","tool"];
 for(const kind of kinds){
  const scope=companyScope(actor,kind,true);if(!scope)continue;
  const target=table==="assignment"?"sa_inventory_assignments":"sa_inventory_reminders";
  const owner=table==="reminder"?" AND r.owner_id=?":"",args=[actor.org,id,kind,...(table==="reminder"?[actor.user]:[])];
  const row=await scope.db.prepare("SELECT r.item_id FROM "+target+" r JOIN sa_inventory_items i ON i.organization_id=r.organization_id AND i.id=r.item_id WHERE r.organization_id=? AND r.id=? AND i.kind=?"+owner+" AND "+scope.guard).bind(...args,...scope.auth).first();if(inventoryId(row?.item_id))return row.item_id;
 }
 return null;
}
export const companyInventoryGranted=actor=>INVENTORY_MODULES.some(m=>companyInventoryAccess(actor,m.kind)!=="none");
