import {companyScope,companyTarget} from "./inventory-company-scope.mjs";
import {inventoryId} from "./inventory-contract.mjs";
import {hideDriverAssignments} from "./vehicle-driver.mjs";
const grants="sa_private_vehicle_grants",directory="sa_private_vehicle_directory";
const ownedTables=/\bsa_inventory_(items|categories|fuel|media|reminders|deliveries|movements|assignments)\b/g;
export const ownedSQL=sql=>sql.replace(ownedTables,"sa_owned_inventory_$1");
export const ownedDB=db=>({prepare:sql=>db.prepare(ownedSQL(sql)),batch:statements=>db.batch(statements)});
export async function vehicleSchemaReady(db){try{return (await db.prepare("SELECT version FROM sa_owned_inventory_schema WHERE version=1").first())?.version===1;}catch{return false;}}
export async function vehicleGrant(db,org,user){if(!await vehicleSchemaReady(db))return false;return (await db.prepare("SELECT 1 AS allowed WHERE "+grantExists("?","?")).bind(org,user).first())?.allowed===1;}
// The same effective permission is checked by every owner-scoped query, including reminders.
export const grantExists=(org,user)=>"EXISTS(SELECT 1 FROM sa_memberships vm LEFT JOIN "+grants+" vg ON vg.organization_id=vm.organization_id AND vg.user_id=vm.user_id WHERE vm.organization_id="+org+" AND vm.user_id="+user+" AND ((vm.role='admin' AND vm.active=1) OR vg.allowed=1))";
export function inventoryActorGuard(accessSQL,ready){
 const staff=ready?" OR (a.role IN ('worker','manager') AND "+grantExists("a.organizationId","a.userId")+" AND EXISTS(SELECT 1 FROM sa_person_accounts pa JOIN sa_people p ON p.organization_id=pa.organization_id AND p.id=pa.person_id WHERE pa.organization_id=a.organizationId AND pa.user_id=a.userId AND p.deleted_at IS NULL AND p.status IN('aktyvus','atostogos') AND json_extract(p.data_json,'$.role')=CASE a.role WHEN 'worker' THEN 'darbuotojas' ELSE 'vadybininkas' END))":"";
 return "EXISTS(SELECT 1 FROM ("+accessSQL+") a WHERE a.organizationId=? AND a.userId=? AND (a.role='admin'"+staff+"))";
}
export function legacyTarget(actor,kind=null,write=false){return actor.role==="admin"?{db:actor.db,org:actor.org,user:actor.user,auth:actor.auth,guard:actor.legacyGuard,owned:false,canManage:true,canToggle:actor.canPrivate}:companyScope(actor,kind,write);}
export async function inventoryTarget(actor,id,write=false,requested=null){
 if(!inventoryId(id))return null;
 const {db,org,user,auth,actorGuard,canPrivate,ready,role}=actor;
 if(ready){
  const row=await db.prepare("SELECT owner_id,is_private FROM "+directory+" WHERE organization_id=? AND vehicle_id=? AND "+actorGuard).bind(org,id,...auth).first();
  if(row){
   const own=row.owner_id===user;
   if(write?!(own&&canPrivate):!(own&&canPrivate||role==="admin"&&row.is_private===0))return null;
   // Permission and visibility checked atomically with every read/write. Revocation does not publish private cars.
   const condition=own&&canPrivate?" AND "+grantExists("d.organization_id","d.owner_id"):" AND d.is_private=0";
   const guard=actorGuard+" AND EXISTS(SELECT 1 FROM "+directory+" d WHERE d.organization_id=? AND d.owner_id=? AND d.vehicle_id=?"+condition+")";
   return {db:ownedDB(db),org:row.owner_id,user,auth:[...auth,org,row.owner_id,id],guard,owned:true,canManage:own&&canPrivate,canToggle:own&&canPrivate,isPrivate:row.is_private===1};
  }
 }
 return role==="admin"?legacyTarget(actor):companyTarget(actor,id,write,requested);
}
export const itemMetadata=(row,scope,realOrg)=>scope.owned?{...row,organization_id:realOrg,owned_vehicle:true,is_private:scope.isPrivate,can_manage:scope.canManage,can_toggle:scope.canToggle}:{...row,can_manage:scope.canManage,can_toggle:scope.canToggle&&row.kind==="vehicle",is_private:false};
export async function ownedInventoryList(actor){
 if(!actor.ready)return {items:[],archivedItems:[],fuel:[]};
 const {db,org,user,role,auth,actorGuard}=actor;
 const visible="(d.owner_id=? AND "+grantExists("d.organization_id","d.owner_id")+(role==="admin"?" OR d.is_private=0":"")+")";
 const base=" FROM "+directory+" d JOIN sa_owned_inventory_items i ON i.organization_id=d.owner_id AND i.id=d.vehicle_id WHERE d.organization_id=? AND "+visible+" AND "+actorGuard;
 const args=[org,user,...auth];
 const query=async(sql,bind=args)=>{const q=await db.prepare(sql).bind(...bind).all();if(q.success!==true||!Array.isArray(q.results)||q.results.length>1000)throw Error("OWNED_INVENTORY_READ");return q.results;};
 const fields="SELECT i.*,d.owner_id AS _owner,d.is_private AS _private,(SELECT p.id FROM sa_owned_inventory_media p WHERE p.organization_id=i.organization_id AND p.item_id=i.id AND p.purpose='photo' AND p.state='active' ORDER BY p.is_cover DESC,p.created_at DESC,p.id LIMIT 1) AS cover_id";
 const clean=({ _owner,_private,...row })=>({...(role==="admin"?row:hideDriverAssignments(row)),organization_id:org,owned_vehicle:true,is_private:_private===1,can_manage:_owner===user&&actor.canPrivate,can_toggle:_owner===user&&actor.canPrivate});
 const items=(await query(fields+base+" AND i.archived_at IS NULL ORDER BY i.name,i.id LIMIT 1001")).map(clean);
 const archivedItems=(await query(fields+base+" AND d.owner_id=? AND "+grantExists("d.organization_id","d.owner_id")+" AND i.archived_at IS NOT NULL ORDER BY i.archived_at DESC,i.id LIMIT 1001",[...args,user])).map(clean);
 const fuel=(await query("SELECT f.*,i.name AS vehicle_name FROM "+directory+" d JOIN sa_owned_inventory_items i ON i.organization_id=d.owner_id AND i.id=d.vehicle_id JOIN sa_owned_inventory_fuel f ON f.organization_id=i.organization_id AND f.vehicle_id=i.id WHERE d.organization_id=? AND "+visible+" AND "+actorGuard+" AND f.deleted_at IS NULL ORDER BY f.filled_on DESC,f.id LIMIT 1001")).map(r=>({...r,organization_id:org}));
 return {items,archivedItems,fuel};
}
export async function ownedReminderTarget(actor,id){
 if(!actor.ready||!actor.canPrivate)return null;
 const r=await actor.db.prepare("SELECT d.vehicle_id FROM "+directory+" d JOIN sa_owned_inventory_reminders r ON r.organization_id=d.owner_id AND r.item_id=d.vehicle_id WHERE d.organization_id=? AND d.owner_id=? AND r.owner_id=? AND r.id=? AND "+actor.actorGuard).bind(actor.org,actor.user,actor.user,id,...actor.auth).first();return r?.vehicle_id??null;
}
export async function ownedMediaTrash(actor){
 if(!actor.ready||!actor.canPrivate)return [];
 const q=await actor.db.prepare("SELECT m.id,m.item_id,m.purpose,m.fuel_id,m.description,m.bytes,m.thumb_bytes,m.width,m.height,m.state,m.is_cover,m.created_at,m.trashed_at,i.name AS item_name FROM "+directory+" d JOIN sa_owned_inventory_items i ON i.organization_id=d.owner_id AND i.id=d.vehicle_id JOIN sa_owned_inventory_media m ON m.organization_id=i.organization_id AND m.item_id=i.id WHERE d.organization_id=? AND d.owner_id=? AND "+grantExists("d.organization_id","d.owner_id")+" AND "+actor.actorGuard+" AND m.state IN ('trash','purge_pending') ORDER BY m.trashed_at DESC,m.id LIMIT 1001").bind(actor.org,actor.user,...actor.auth).all();
 if(q.success!==true||!Array.isArray(q.results)||q.results.length>1000)throw Error("OWNED_MEDIA_READ");return q.results;
}
const itemCols="id,kind,category_id,name,unit,quantity_milli,minimum_milli,location,status,icon,visual,details_json,revision,created_at,updated_at,archived_at";
const fuelCols="id,vehicle_id,vehicle_kind,actor_id,filled_on,liters_milli,cents,odometer,station,note,created_at,deleted_at";
const mediaCols="id,item_id,purpose,fuel_id,description,mime_type,bytes,thumb_bytes,width,height,full_sha256,thumb_sha256,state,is_cover,created_at,trashed_at";
const reminderCols="id,item_id,owner_id,kind,days_before,due_at,target_date,threshold_milli,push,email,enabled,revision,created_at";
const deliveryCols="reminder_id,revision,cycle,channel,destination_id,state,claimed_at,settled_at";
const fail=()=>({ok:false,status:409,code:"VEHICLE_PRIVACY_CONFLICT"});
export async function createOwnedVehicle(actor,c,details,now){
 if(!actor.ready||!actor.canPrivate||c.kind!=="vehicle"||c.revision!==0)return fail();
 const {db,org,user,auth,actorGuard}=actor,token=crypto.randomUUID();
 const allowed=actorGuard+" AND "+grantExists("?","?");
 const first=db.prepare("INSERT INTO sa_owned_inventory_items(organization_id,"+itemCols+") SELECT ?,?,'vehicle',NULL,?,'vnt.',1000,NULL,?,?,?,?,?,1,?,?,NULL WHERE "+allowed+" AND NOT EXISTS(SELECT 1 FROM sa_inventory_items WHERE organization_id=? AND id=?) AND NOT EXISTS(SELECT 1 FROM "+directory+" WHERE organization_id=? AND vehicle_id=?) RETURNING id").bind(user,c.id,c.name,c.location,c.status,c.icon,c.visual,JSON.stringify(details),now,now,...auth,org,user,org,c.id,org,c.id);
 const map=db.prepare("INSERT INTO "+directory+"(organization_id,vehicle_id,owner_id,is_private,change_token) SELECT ?,?,?,?,? WHERE changes()=1 AND EXISTS(SELECT 1 FROM sa_owned_inventory_items WHERE organization_id=? AND id=?) RETURNING vehicle_id").bind(org,c.id,user,c.privateVehicle===true?1:0,token,user,c.id);
 const out=await db.batch([first,map]);if(out.some(r=>r.success!==true)||out[0].results?.[0]?.id!==c.id||out[1].results?.[0]?.vehicle_id!==c.id)return fail();return {ok:true,id:c.id};
}
export async function changeVehiclePrivacy(actor,c,now){
 if(!actor.ready||!actor.canPrivate)return fail();
 const {db,org,user,auth,actorGuard,role}=actor,token=crypto.randomUUID(),id=c.id;
 const grant=grantExists("?","?"),args=[...auth,org,user];
 const row=await db.prepare("SELECT owner_id,is_private FROM "+directory+" WHERE organization_id=? AND vehicle_id=? AND "+actorGuard).bind(org,id,...auth).first();
 const gate="EXISTS(SELECT 1 FROM "+directory+" d WHERE d.organization_id=? AND d.vehicle_id=? AND d.owner_id=? AND d.change_token=?)",gateArgs=[org,id,user,token];
 if(row){
  if(row.owner_id!==user)return fail();
  const out=await db.batch([
   db.prepare("UPDATE "+directory+" SET is_private=?,change_token=? WHERE organization_id=? AND vehicle_id=? AND owner_id=? AND "+actorGuard+" AND "+grant+" AND EXISTS(SELECT 1 FROM sa_owned_inventory_items i WHERE i.organization_id=? AND i.id=? AND i.revision=? AND i.archived_at IS NULL) RETURNING vehicle_id").bind(c.private?1:0,token,org,id,user,...args,user,id,c.revision),
   db.prepare("UPDATE sa_owned_inventory_items SET revision=revision+1,updated_at=? WHERE organization_id=? AND id=? AND revision=? AND "+gate+" RETURNING id").bind(now,user,id,c.revision,...gateArgs)
  ]);
  if(out.some(r=>r.success!==true)||out[0].results?.[0]?.vehicle_id!==id||out[1].results?.[0]?.id!==id)return fail();
  return {ok:true,id};
 }
 if(role!=="admin"||c.private!==true)return fail();
 // Adopt one exact legacy car atomically. Preserve original IDs, bytes, receipts, timestamps and reminders.
 // No pending media/purge may be in flight during a namespace move.
 const item= db.prepare("INSERT INTO sa_owned_inventory_items(organization_id,"+itemCols+") SELECT ?,id,kind,category_id,name,unit,quantity_milli,minimum_milli,location,status,icon,visual,details_json,revision+1,created_at,?,archived_at FROM sa_inventory_items i WHERE i.organization_id=? AND i.id=? AND i.kind='vehicle' AND i.revision=? AND i.archived_at IS NULL AND json_extract(i.details_json,'$._archivePurgePending') IS NULL AND NOT EXISTS(SELECT 1 FROM sa_inventory_media m WHERE m.organization_id=i.organization_id AND m.item_id=i.id AND m.state IN('pending','purge_pending')) AND NOT EXISTS(SELECT 1 FROM "+directory+" d WHERE d.organization_id=i.organization_id AND d.vehicle_id=i.id) AND "+actor.legacyGuard+" AND "+grant+" RETURNING id").bind(user,now,org,id,c.revision,...auth,org,user);
 const map=db.prepare("INSERT INTO "+directory+"(organization_id,vehicle_id,owner_id,is_private,change_token) SELECT ?,?,?,1,? WHERE changes()=1 AND EXISTS(SELECT 1 FROM sa_owned_inventory_items WHERE organization_id=? AND id=?) RETURNING vehicle_id").bind(org,id,user,token,user,id);
 const copy=(table,cols,key)=>db.prepare("INSERT INTO sa_owned_inventory_"+table+"(organization_id,"+cols+") SELECT ?,"+cols+" FROM sa_inventory_"+table+" WHERE organization_id=? AND "+key+"=? AND "+gate).bind(user,org,id,...gateArgs);
 const copyDelivery=db.prepare("INSERT INTO sa_owned_inventory_deliveries(organization_id,"+deliveryCols+") SELECT ?,"+deliveryCols+" FROM sa_inventory_deliveries WHERE organization_id=? AND reminder_id IN(SELECT id FROM sa_inventory_reminders WHERE organization_id=? AND item_id=?) AND "+gate).bind(user,org,org,id,...gateArgs);
 const del=(table,key)=>db.prepare("DELETE FROM sa_inventory_"+table+" WHERE organization_id=? AND "+key+"=? AND "+gate).bind(org,id,...gateArgs);
 const delDelivery=db.prepare("DELETE FROM sa_inventory_deliveries WHERE organization_id=? AND reminder_id IN(SELECT id FROM sa_inventory_reminders WHERE organization_id=? AND item_id=?) AND "+gate).bind(org,org,id,...gateArgs);
 const out=await db.batch([item,map,copy("fuel",fuelCols,"vehicle_id"),copy("reminders",reminderCols,"item_id"),copyDelivery,copy("media",mediaCols,"item_id"),del("media","item_id"),delDelivery,del("reminders","item_id"),del("fuel","vehicle_id"),db.prepare("DELETE FROM sa_inventory_items WHERE organization_id=? AND id=? AND revision=? AND "+gate+" RETURNING id").bind(org,id,c.revision,...gateArgs)]);
 if(out.some(r=>r.success!==true)||out[0].results?.[0]?.id!==id||out[1].results?.[0]?.vehicle_id!==id||out.at(-1)?.results?.[0]?.id!==id)return fail();
 return {ok:true,id};
}
