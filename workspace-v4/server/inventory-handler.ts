import {matchesCoreSession} from "../src/lib/core-session-fence.mjs";
import {readRoutePermissions} from "./route-permissions.mjs";
import {companyScope,companyRelatedTarget,companyInventoryGranted} from "./inventory-company-scope.mjs";
import {companyInventoryAccess} from "../src/lib/inventory-permissions.mjs";
import {json,cookieValue,sha256} from "../../server/sa-v3-access.ts";
import {CURRENT_ACCESS_SQL} from "../../server/sa-v3-current-access.ts";
import {sameOriginPost} from "../../server/security/request-origin.ts";
import {reminderDue,reminderMatches} from "./inventory-reminder-contract.mjs";
import {inventoryCommand,inventoryId} from "./inventory-contract.mjs";
import {resolveMediaContext} from "./media-environment.mjs";
import {purgeArchivedInventory} from "./inventory-archive-purge.mjs";
import {nextVehicleDriver,hideDriverAssignments} from "./vehicle-driver.mjs";
import {fuelChangeStatement} from "./inventory-fuel-write.mjs";
import {vehicleDetailsWithMileageDate} from "./inventory-vehicle-details.mjs";
import {staffPreviewEnabled,STAFF_ELIGIBILITY_SQL} from "./staff-preview-guard.ts";
import {vehicleSchemaReady,vehicleGrant,inventoryActorGuard,legacyTarget,inventoryTarget,itemMetadata,ownedInventoryList,ownedReminderTarget,createOwnedVehicle,changeVehiclePrivacy} from "./private-vehicles.mjs";
const fail=(s:number,code:string)=>json(s,{ok:false,code});
const guard="EXISTS(SELECT 1 FROM ("+CURRENT_ACCESS_SQL+") a WHERE a.role='admin' AND a.organizationId=? AND a.userId=?)";
async function body(r:Request){if(r.headers.get("content-type")?.split(";")[0].trim()!=="application/json"||!r.body)throw Error("INVALID");const rd=r.body.getReader(),b=new Uint8Array(16384);let n=0;try{for(;;){const {done,value}=await rd.read();if(done)break;if(n+value.length>b.length){await rd.cancel();throw Error("INVALID");}b.set(value,n);n+=value.length;}return JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(b.subarray(0,n)));}finally{rd.releaseLock();}}
export async function inventoryActor(ctx:any){
 const token=cookieValue(ctx.request);if(!token)return null;
 const hash=await sha256(token),db=ctx.env.SA_DB;
 const a=await db.prepare(CURRENT_ACCESS_SQL).bind(hash).first();
 if(!a||!["admin","worker","manager"].includes(a.role)||!inventoryId(a.organizationId)||!inventoryId(a.userId)||!matchesCoreSession(ctx.request,{organization:{id:a.organizationId},user:{id:a.userId}}))return null;
 const ready=await vehicleSchemaReady(db),canPrivate=ready&&await vehicleGrant(db,a.organizationId,a.userId);
 let routePermissions={};if(a.role!=="admin")try{routePermissions=await readRoutePermissions(db,a.organizationId,a.userId);}catch{/* Company inventory fails closed; existing private grant remains independent. */}
 if(a.role!=="admin"){
  if((!canPrivate&&!companyInventoryGranted({role:a.role,routePermissions}))||!staffPreviewEnabled(ctx))return null;
  const eligible=await db.prepare(STAFF_ELIGIBILITY_SQL).bind(hash,a.userId,a.organizationId,a.role).first();if(!eligible?.person_id)return null;
 }
 return {db,org:a.organizationId,user:a.userId,role:a.role,routePermissions,accessSQL:CURRENT_ACCESS_SQL,auth:[hash,a.organizationId,a.userId],guard,legacyGuard:guard,actorGuard:inventoryActorGuard(CURRENT_ACCESS_SQL,ready),ready,canPrivate};
}
export async function inventoryReady(db:any){
 try{const r=await db.prepare("SELECT version FROM sa_inventory_schema WHERE version=1").first();return r?.version===1;}catch{return false;}
}
export async function inventory(ctx:any){
 const r:Request=ctx.request,u=new URL(r.url);
 if(!["GET","POST"].includes(r.method))return fail(405,"METHOD_NOT_ALLOWED");
 if(r.method==="POST"&&!sameOriginPost(r))return fail(403,"ORIGIN_DENIED");
 try{
 const a=await inventoryActor(ctx);if(!a)return fail(403,"INVENTORY_ACCESS_DENIED");
 const realOrg=a.org,user=a.user;if(!await inventoryReady(a.db))return fail(503,"INVENTORY_SCHEMA_NOT_READY");
 const ok=(v:any)=>json(200,{ok:true,organizationId:realOrg,...v});
 const selectFor=(scope:any)=>async(sql:string,args:any[]=[],cap=1000)=>{const q=await scope.db.prepare(sql).bind(...args,...scope.auth).all();if(q.success!==true||!Array.isArray(q.results)||q.results.length>cap)throw Error("INVENTORY_READ_UNCONFIRMED");return q.results;};
 if(r.method==="GET"){
  const item=u.searchParams.get("itemId");if([...u.searchParams.keys()].some(k=>k!=="itemId")||u.searchParams.getAll("itemId").length>1||item!==null&&!inventoryId(item))return fail(400,"INVENTORY_QUERY_INVALID");
  if(item){
   const scope=await inventoryTarget(a,item,false);if(!scope)return fail(404,"NOT_FOUND");const {org,guard}=scope,select=selectFor(scope);
   const rows=await select("SELECT * FROM sa_inventory_items WHERE organization_id=? AND id=? AND "+guard,[org,item],1);if(!rows.length)return fail(404,"NOT_FOUND");
   const fuelScope=scope.company?companyScope(a,"fuel",false,item):scope;
   const [movements,fuel,assignments,reminders]=await Promise.all([
    select("SELECT id,delta_milli,note,created_at FROM sa_inventory_movements WHERE organization_id=? AND item_id=? AND "+guard+" ORDER BY created_at DESC,id DESC LIMIT 100",[org,item]),
    fuelScope?selectFor(fuelScope)("SELECT * FROM sa_inventory_fuel WHERE organization_id=? AND vehicle_id=? AND deleted_at IS NULL AND "+fuelScope.guard+" ORDER BY filled_on DESC,id DESC LIMIT 100",[org,item]):[],
    select("SELECT a.id,a.item_id,a.person_id,a.quantity_milli,a.assigned_at,a.returned_at,a.note,coalesce(json_extract(p.data_json,'$.name'),a.person_name) AS person_name FROM sa_inventory_assignments a LEFT JOIN sa_people p ON p.organization_id=a.organization_id AND p.id=a.person_id WHERE a.organization_id=? AND a.item_id=? AND "+guard+" ORDER BY a.assigned_at DESC LIMIT 100",[org,item]),
    select("SELECT r.*,(SELECT count(*) FROM sa_inventory_deliveries d WHERE d.organization_id=r.organization_id AND d.reminder_id=r.id AND d.revision=r.revision AND d.state='accepted') AS accepted FROM sa_inventory_reminders r WHERE r.organization_id=? AND r.owner_id=? AND r.item_id=? AND "+guard+" ORDER BY r.created_at DESC LIMIT 100",[org,user,item])
   ]);
   return ok({item:itemMetadata(a.role==="admin"?rows[0]:hideDriverAssignments(rows[0]),scope,realOrg),movements,fuel,assignments,reminders});
  }
  const owned=a.canPrivate||a.role==="admin"?await ownedInventoryList(a):{items:[],archivedItems:[],fuel:[]},legacy=legacyTarget(a);
  if(!legacy){
   const categories:any[]=[],items:any[]=[],archivedItems:any[]=[],fuel:any[]=[],fuelVehicles:any[]=[],people:any[]=[];
   for(const kind of ["vehicle","supply","tool"]){
    const scope=companyScope(a,kind);if(!scope)continue;const select=selectFor(scope),g=scope.guard;
    const fields="SELECT i.*,(SELECT p.id FROM sa_inventory_media p WHERE p.organization_id=i.organization_id AND p.item_id=i.id AND p.purpose='photo' AND p.state='active' ORDER BY p.is_cover DESC,p.created_at DESC,p.id LIMIT 1) AS cover_id FROM sa_inventory_items i WHERE i.organization_id=? AND i.kind=? AND ";
    const clean=(i:any)=>itemMetadata(hideDriverAssignments(i),scope,realOrg);
    const [activeRows,archivedRows]=await Promise.all([select(fields+"i.archived_at IS NULL AND "+g+" ORDER BY name,id LIMIT 1001",[realOrg,kind]),select(fields+"i.archived_at IS NOT NULL AND "+g+" ORDER BY archived_at DESC,id LIMIT 1001",[realOrg,kind])]);
    items.push(...activeRows.map(clean));archivedItems.push(...archivedRows.map(clean));
    if(kind!=="vehicle")categories.push(...await select("SELECT id,kind,name,icon FROM sa_inventory_categories WHERE organization_id=? AND kind=? AND archived_at IS NULL AND "+g+" ORDER BY name,id LIMIT 1001",[realOrg,kind]));
    if(kind==="tool"&&scope.canManage)people.push(...await select("SELECT id,coalesce(json_extract(data_json,'$.name'),id) AS name FROM sa_people WHERE organization_id=? AND deleted_at IS NULL AND status IN('aktyvus','atostogos') AND "+g+" ORDER BY name LIMIT 1001",[realOrg]));
   }
   const fs=companyScope(a,"fuel");if(fs){const select=selectFor(fs);
    fuel.push(...await select("SELECT f.*,i.name AS vehicle_name FROM sa_inventory_fuel f JOIN sa_inventory_items i ON i.organization_id=f.organization_id AND i.id=f.vehicle_id WHERE f.organization_id=? AND i.kind='vehicle' AND f.deleted_at IS NULL AND "+fs.guard+" ORDER BY f.filled_on DESC,f.id LIMIT 1001",[realOrg]));
    fuelVehicles.push(...(await select("SELECT id,name FROM sa_inventory_items WHERE organization_id=? AND kind='vehicle' AND archived_at IS NULL AND "+fs.guard+" ORDER BY name,id LIMIT 1001",[realOrg])).map((v:any)=>({...v,can_manage:fs.canManage})));
   }
   return ok({categories,people,items:[...items,...owned.items.map(hideDriverAssignments)],archivedItems:[...archivedItems,...owned.archivedItems.map(hideDriverAssignments)],fuel:[...fuel,...owned.fuel],fuelVehicles:[...fuelVehicles,...owned.items.map((v:any)=>({id:v.id,name:v.name,can_manage:v.can_manage}))],privateVehicleAllowed:a.canPrivate});
  }
  const {org,guard}=legacy,select=selectFor(legacy);
  const [categories,items,fuel]=await Promise.all([
   select("SELECT id,kind,name,icon FROM sa_inventory_categories WHERE organization_id=? AND archived_at IS NULL AND "+guard+" ORDER BY name,id LIMIT 1001",[org]),
   select("SELECT i.*,(SELECT p.id FROM sa_inventory_media p WHERE p.organization_id=i.organization_id AND p.item_id=i.id AND p.purpose=\x27photo\x27 AND p.state=\x27active\x27 ORDER BY p.is_cover DESC,p.created_at DESC,p.id LIMIT 1) AS cover_id FROM sa_inventory_items i WHERE i.organization_id=? AND i.archived_at IS NULL AND "+guard+" ORDER BY name,id LIMIT 1001",[org]),
   select("SELECT f.*,i.name AS vehicle_name FROM sa_inventory_fuel f JOIN sa_inventory_items i ON i.organization_id=f.organization_id AND i.id=f.vehicle_id WHERE f.organization_id=? AND f.deleted_at IS NULL AND "+guard+" ORDER BY f.filled_on DESC,f.id DESC LIMIT 1001",[org])
  ]);
  const [people,driverPeople,archivedItems]=await Promise.all([
   select("SELECT id,coalesce(json_extract(data_json,'$.name'),id) AS name FROM sa_people WHERE organization_id=? AND deleted_at IS NULL AND status IN('aktyvus','atostogos') AND "+guard+" ORDER BY name LIMIT 1001",[org]),
   select("SELECT id,coalesce(json_extract(data_json,\'$.name\'),id) AS name,status FROM sa_people WHERE organization_id=? AND deleted_at IS NULL AND status IN(\'aktyvus\',\'atostogos\',\'nebedirba\') AND "+guard+" ORDER BY name LIMIT 1001",[org]),
   select("SELECT i.*,(SELECT p.id FROM sa_inventory_media p WHERE p.organization_id=i.organization_id AND p.item_id=i.id AND p.purpose='photo' AND p.state='active' ORDER BY p.is_cover DESC,p.created_at DESC,p.id LIMIT 1) AS cover_id FROM sa_inventory_items i WHERE i.organization_id=? AND i.archived_at IS NOT NULL AND "+guard+" ORDER BY archived_at DESC,id LIMIT 1001",[org])
  ]);
  return ok({categories,items:[...items.map((i:any)=>itemMetadata(i,legacy,realOrg)),...owned.items],archivedItems:[...archivedItems.map((i:any)=>itemMetadata(i,legacy,realOrg)),...owned.archivedItems],fuel:[...fuel,...owned.fuel],people,driverPeople,privateVehicleAllowed:a.canPrivate});
 }
 if(u.search)return fail(400,"INVENTORY_QUERY_INVALID");
 let c;try{c=inventoryCommand(await body(r));}catch{return fail(400,"INVENTORY_INVALID");}
 const now=new Date().toISOString();
 if(c.action==="vehicle_privacy"){const v=await changeVehiclePrivacy(a,c,now);return v.ok?ok({id:c.id}):fail(v.status,v.code);}
 if(c.action==="item_save"&&c.kind==="vehicle"&&c.revision===0&&a.canPrivate&&(c.privateVehicle===true||a.role!=="admin"&&companyInventoryAccess(a,"vehicle")!=="edit")){
  const v=await createOwnedVehicle(a,c,vehicleDetailsWithMileageDate(c.details,null,now),now);return v.ok?ok({id:c.id}):fail(v.status,v.code);
 }
 if(Object.hasOwn(c,"privateVehicle")&&!(c.privateVehicle===false&&a.canPrivate&&companyInventoryAccess(a,"vehicle")==="edit"))return fail(403,"PRIVATE_VEHICLE_PERMISSION_DENIED");
 const isFuel=["fuel_create","fuel_update","fuel_delete"].includes(c.action),isNew=c.action==="item_save"&&c.revision===0;
 const targetId=isFuel?c.vehicleId:["movement","assignment_create","reminder_create","reminder_update"].includes(c.action)?c.itemId:c.action==="reminder_disable"?(await ownedReminderTarget(a,c.id)??await companyRelatedTarget(a,"reminder",c.id)):c.action==="assignment_return"&&a.role!=="admin"?await companyRelatedTarget(a,"assignment",c.id):!isNew&&["item_save","item_archive","item_trash","item_untrash","item_restore","item_delete","vehicle_driver_set"].includes(c.action)?c.id:null;
 const requested=isFuel?"fuel":c.action==="item_save"||c.action==="category_create"?c.kind:c.action==="assignment_create"||c.action==="assignment_return"?"tool":null;
 const scope=targetId?await inventoryTarget(a,targetId,true,requested):isNew||c.action==="category_create"?legacyTarget(a,requested,true):a.role==="admin"?legacyTarget(a):null;
 if(!scope||scope.company&&["item_delete","vehicle_driver_set"].includes(c.action))return fail(403,"INVENTORY_ACCESS_DENIED");const {db,org,auth,guard}=scope;
 if(scope.owned&&(["category_create","movement","assignment_create","assignment_return"].includes(c.action)||c.action==="item_save"&&c.kind!=="vehicle"))return fail(403,"INVENTORY_ACCESS_DENIED");
 let sql:string,args:any[];
 if(c.action==="vehicle_driver_set"){
  if(a.role!=="admin")return fail(403,"INVENTORY_ACCESS_DENIED");
  const row=await db.prepare("SELECT details_json FROM sa_inventory_items WHERE organization_id=? AND id=? AND kind='vehicle' AND revision=? AND archived_at IS NULL AND "+guard).bind(org,c.id,c.revision,...auth).first();
  if(!row)return fail(409,"INVENTORY_CONFLICT");
  const person=c.personId===null?null:await a.db.prepare("SELECT id FROM sa_people WHERE organization_id=? AND id=? AND deleted_at IS NULL AND status='aktyvus' AND "+a.legacyGuard).bind(realOrg,c.personId,...a.auth).first();
  if(c.personId!==null&&!person)return fail(409,"DRIVER_PERSON_INVALID");
  let next;try{next=nextVehicleDriver(JSON.parse(row.details_json),c.personId,now);}catch{return fail(409,"DRIVER_HISTORY_CONFLICT");}
  sql="UPDATE sa_inventory_items SET details_json=?,updated_at=?,revision=revision+1 WHERE organization_id=? AND id=? AND kind='vehicle' AND revision=? AND archived_at IS NULL AND "+guard+" AND "+a.legacyGuard+" AND (? IS NULL OR EXISTS(SELECT 1 FROM sa_people p WHERE p.organization_id=? AND p.id=? AND p.deleted_at IS NULL AND p.status='aktyvus')) RETURNING id";args=[JSON.stringify(next),now,org,c.id,c.revision,...auth,...a.auth,c.personId,realOrg,c.personId];
 }else if(c.action==="category_create"){
  sql="INSERT INTO sa_inventory_categories(organization_id,id,kind,name,icon) SELECT ?,?,?,?,? WHERE "+guard+" RETURNING id";args=[org,c.id,c.kind,c.name,c.icon,...auth];
 }else if(c.action==="item_save"){
  let savedDetails=c.details;
  if(c.kind==="vehicle"){
   const previous=c.revision===0?null:await db.prepare("SELECT details_json FROM sa_inventory_items WHERE organization_id=? AND id=? AND kind='vehicle' AND revision=? AND archived_at IS NULL AND "+guard).bind(org,c.id,c.revision,...auth).first();
   if(c.revision!==0&&!previous)return fail(409,"INVENTORY_CONFLICT");
   savedDetails=vehicleDetailsWithMileageDate(c.details,previous?JSON.parse(previous.details_json):null,now);
  }
  const values=[c.categoryId,c.name,c.unit,c.minimumMilli,c.location,c.status,c.icon,c.visual,JSON.stringify(savedDetails),now];
  const catGuard="(? IS NULL OR EXISTS(SELECT 1 FROM sa_inventory_categories WHERE organization_id=? AND id=? AND kind=? AND archived_at IS NULL))";
  const category=[c.categoryId,org,c.categoryId,c.kind];
  if(c.revision===0){const unique=a.ready&&!scope.owned?" AND NOT EXISTS(SELECT 1 FROM sa_private_vehicle_directory WHERE organization_id=? AND vehicle_id=?)":"";sql="INSERT INTO sa_inventory_items(organization_id,id,kind,quantity_milli,category_id,name,unit,minimum_milli,location,status,icon,visual,details_json,updated_at,created_at) SELECT ?,?,?,?,?,?,?,?,?,?,?,?,?,?,? WHERE "+guard+" AND "+catGuard+unique+" RETURNING id";args=[org,c.id,c.kind,c.kind==="vehicle"?1000:0,...values,now,...auth,...category,...(unique?[realOrg,c.id]:[])];}
  else {sql="UPDATE sa_inventory_items SET category_id=?,name=?,unit=?,minimum_milli=?,location=?,status=?,icon=?,visual=?,details_json=?,updated_at=?,revision=revision+1 WHERE organization_id=? AND id=? AND kind=? AND revision=? AND archived_at IS NULL AND (unit=? OR quantity_milli=0 AND NOT EXISTS(SELECT 1 FROM sa_inventory_movements WHERE organization_id=? AND item_id=?)) AND "+guard+" AND "+catGuard+" RETURNING id";args=[...values,org,c.id,c.kind,c.revision,c.unit,org,c.id,...auth,...category];}
 }else if(c.action==="movement"){
  sql="INSERT INTO sa_inventory_movements(organization_id,id,item_id,item_kind,actor_id,delta_milli,note,created_at) SELECT i.organization_id,?,i.id,i.kind,?,?,?,? FROM sa_inventory_items i WHERE i.organization_id=? AND i.id=? AND i.kind IN('supply','tool') AND i.archived_at IS NULL AND i.quantity_milli+? BETWEEN 0 AND 1000000000000 AND "+guard+" RETURNING id";args=[c.id,user,c.deltaMilli,c.note,now,org,c.itemId,c.deltaMilli,...auth];
 }else if(c.action==="fuel_create"){
  sql="INSERT INTO sa_inventory_fuel(organization_id,id,vehicle_id,actor_id,filled_on,liters_milli,cents,odometer,station,note,created_at) SELECT i.organization_id,?,i.id,?,?,?,?,?,?,?,? FROM sa_inventory_items i WHERE i.organization_id=? AND i.id=? AND i.kind='vehicle' AND i.archived_at IS NULL AND "+guard+" RETURNING id";args=[c.id,user,c.filledOn,c.litersMilli,c.cents,c.odometer,c.station,c.note,now,org,c.vehicleId,...auth];
 }else if(c.action==="fuel_update"||c.action==="fuel_delete"){
  const change=fuelChangeStatement(c,scope,now);sql=change.sql;args=change.args;
 }else if(c.action==="assignment_create"){
  sql="INSERT INTO sa_inventory_assignments(organization_id,id,item_id,person_id,person_name,quantity_milli,assigned_at,note) SELECT i.organization_id,?,i.id,p.id,coalesce(json_extract(p.data_json,'$.name'),p.id),?,?,? FROM sa_inventory_items i JOIN sa_people p ON p.organization_id=i.organization_id AND p.id=? WHERE i.organization_id=? AND i.id=? AND i.kind='tool' AND i.archived_at IS NULL AND i.quantity_milli-coalesce((SELECT sum(x.quantity_milli) FROM sa_inventory_assignments x WHERE x.organization_id=i.organization_id AND x.item_id=i.id AND x.returned_at IS NULL),0)>=? AND EXISTS(SELECT 1 FROM sa_people p WHERE p.organization_id=i.organization_id AND p.id=? AND p.deleted_at IS NULL AND p.status IN('aktyvus','atostogos')) AND "+guard+" RETURNING id";args=[c.id,c.quantityMilli,now,c.note,c.personId,org,c.itemId,c.quantityMilli,c.personId,...auth];
 }else if(c.action==="assignment_return"){
  sql="UPDATE sa_inventory_assignments SET returned_at=? WHERE organization_id=? AND id=? AND returned_at IS NULL"+(scope.company?" AND item_id=?":"")+" AND "+guard+" RETURNING id";args=[now,org,c.id,...(scope.company?[targetId]:[]),...auth];
 }else if(c.action==="reminder_create"||c.action==="reminder_update"){
  const item=await db.prepare("SELECT * FROM sa_inventory_items WHERE organization_id=? AND id=? AND "+guard).bind(org,c.itemId,...auth).first();
  if(!reminderMatches(item,c.kind,c.date))return fail(409,"REMINDER_TARGET_INVALID");
  const due=c.kind==="low_stock"?null:reminderDue(c.date,c.days);
  if(c.action==="reminder_update"){sql="UPDATE sa_inventory_reminders SET kind=?,days_before=?,due_at=?,target_date=?,threshold_milli=?,revision=revision+1,enabled=1 WHERE organization_id=? AND id=? AND item_id=? AND owner_id=? AND revision=? AND "+guard+" AND EXISTS(SELECT 1 FROM sa_inventory_items WHERE organization_id=? AND id=? AND revision=? AND archived_at IS NULL) RETURNING id";args=[c.kind,c.days,due,c.date,c.thresholdMilli,org,c.id,c.itemId,user,c.revision,...auth,org,c.itemId,item.revision];}
  else {sql="INSERT INTO sa_inventory_reminders(organization_id,id,item_id,owner_id,kind,days_before,due_at,target_date,threshold_milli,push,email,enabled,revision,created_at) SELECT ?,?,?,?,?,?,?,?,?,?,?,1,1,? WHERE "+guard+" AND EXISTS(SELECT 1 FROM sa_inventory_items WHERE organization_id=? AND id=? AND revision=? AND archived_at IS NULL) RETURNING id";args=[org,c.id,c.itemId,user,c.kind,c.days,due,c.date,c.thresholdMilli,1,0,now,...auth,org,c.itemId,item.revision];}
 }else if(c.action==="reminder_disable"){
  sql="UPDATE sa_inventory_reminders SET enabled=0 WHERE organization_id=? AND owner_id=? AND id=? AND enabled=1"+(scope.company?" AND item_id=?":"")+" AND "+guard+" RETURNING id";args=[org,user,c.id,...(scope.company?[targetId]:[]),...auth];
 }else if(c.action==="item_archive"){
  sql="UPDATE sa_inventory_items SET archived_at=?,updated_at=?,status=\x27inactive\x27,revision=revision+1 WHERE organization_id=? AND id=? AND revision=? AND archived_at IS NULL AND NOT EXISTS(SELECT 1 FROM sa_inventory_assignments x WHERE x.organization_id=sa_inventory_items.organization_id AND x.item_id=sa_inventory_items.id AND x.returned_at IS NULL) AND "+guard+" RETURNING id";args=[now,now,org,c.id,c.revision,...auth];
 }else if(c.action==="item_trash"){
  sql="UPDATE sa_inventory_items SET archived_at=coalesce(archived_at,?),updated_at=?,status='inactive',details_json=json_set(details_json,'$._trashAt',?,'$._trashOriginArchive',archived_at,'$._trashOriginStatus',status),revision=revision+1 WHERE organization_id=? AND id=? AND revision=? AND json_type(details_json,'$._trashAt') IS NULL AND json_extract(details_json,'$._archivePurgePending') IS NULL AND NOT EXISTS(SELECT 1 FROM sa_inventory_assignments x WHERE x.organization_id=sa_inventory_items.organization_id AND x.item_id=sa_inventory_items.id AND x.returned_at IS NULL) AND "+guard+" RETURNING id";args=[now,now,now,org,c.id,c.revision,...auth];
 }else if(c.action==="item_untrash"){
  sql="UPDATE sa_inventory_items SET archived_at=json_extract(details_json,'$._trashOriginArchive'),status=json_extract(details_json,'$._trashOriginStatus'),details_json=json_remove(details_json,'$._trashAt','$._trashOriginArchive','$._trashOriginStatus'),updated_at=?,revision=revision+1 WHERE organization_id=? AND id=? AND revision=? AND json_type(details_json,'$._trashAt')='text' AND json_extract(details_json,'$._trashOriginStatus') IN ('active','service','inactive') AND json_extract(details_json,'$._archivePurgePending') IS NULL AND "+guard+" RETURNING id";args=[now,org,c.id,c.revision,...auth];
 }else if(c.action==="item_restore"){
  sql="UPDATE sa_inventory_items SET archived_at=NULL,updated_at=?,status=?,revision=revision+1 WHERE organization_id=? AND id=? AND revision=? AND archived_at IS NOT NULL AND json_extract(details_json,\x27$._archivePurgePending\x27) IS NULL AND json_type(details_json,'$._trashAt') IS NULL AND "+guard+" RETURNING id";args=[now,c.status,org,c.id,c.revision,...auth];
 }else if(c.action==="item_delete"){
  const result=await purgeArchivedInventory({db,org,mediaOrg:realOrg,auth,guard,id:c.id,revision:c.revision,media:resolveMediaContext(r,ctx.env),authorize:async()=>{const fresh=await inventoryActor(ctx);if(!fresh||fresh.org!==realOrg||fresh.user!==user)return false;const target=await inventoryTarget(fresh,c.id,true);return target?.org===org&&target?.owned===scope.owned;}});
  if(!result.ok)return fail(result.status,result.code);
  return ok({id:c.id});
 }else{return fail(400,"INVENTORY_INVALID");}
 const result=await db.prepare(sql).bind(...args).all();if(result.success!==true||result.results?.length!==1||result.results[0].id!==c.id)return fail(409,"INVENTORY_CONFLICT");
 return ok({id:c.id});
 }catch{return fail(503,"INVENTORY_UNCONFIRMED");}
}
