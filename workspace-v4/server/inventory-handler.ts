import {json,cookieValue,sha256} from "../../server/sa-v3-access.ts";
import {CURRENT_ACCESS_SQL} from "../../server/sa-v3-current-access.ts";
import {sameOriginPost} from "../../server/security/request-origin.ts";
import {inventoryCommand,inventoryId} from "./inventory-contract.mjs";
const fail=(s:number,code:string)=>json(s,{ok:false,code});
const guard="EXISTS(SELECT 1 FROM ("+CURRENT_ACCESS_SQL+") a WHERE a.role='admin' AND a.organizationId=? AND a.userId=?)";
async function body(r:Request){if(r.headers.get("content-type")?.split(";")[0].trim()!=="application/json"||!r.body)throw Error("INVALID");const rd=r.body.getReader(),b=new Uint8Array(16384);let n=0;try{for(;;){const {done,value}=await rd.read();if(done)break;if(n+value.length>b.length){await rd.cancel();throw Error("INVALID");}b.set(value,n);n+=value.length;}return JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(b.subarray(0,n)));}finally{rd.releaseLock();}}
export async function inventoryActor(ctx:any){
 const token=cookieValue(ctx.request);if(!token)return null;
 const hash=await sha256(token),db=ctx.env.SA_DB;
 const a=await db.prepare(CURRENT_ACCESS_SQL).bind(hash).first();
 if(a?.role!=="admin"||!inventoryId(a.organizationId)||!inventoryId(a.userId))return null;
 return {db,org:a.organizationId,user:a.userId,auth:[hash,a.organizationId,a.userId],guard};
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
 const {db,org,user,auth}=a;if(!await inventoryReady(db))return fail(503,"INVENTORY_SCHEMA_NOT_READY");
 const ok=(v:any)=>json(200,{ok:true,organizationId:org,...v});
 const select=async(sql:string,args:any[]=[],cap=1000)=>{const q=await db.prepare(sql).bind(...args,...auth).all();if(q.success!==true||!Array.isArray(q.results)||q.results.length>cap)throw Error("INVENTORY_READ_UNCONFIRMED");return q.results;};
 if(r.method==="GET"){
  const item=u.searchParams.get("itemId");if([...u.searchParams.keys()].some(k=>k!=="itemId")||u.searchParams.getAll("itemId").length>1||item!==null&&!inventoryId(item))return fail(400,"INVENTORY_QUERY_INVALID");
  if(item){
   const rows=await select("SELECT * FROM sa_inventory_items WHERE organization_id=? AND id=? AND "+guard,[org,item],1);if(!rows.length)return fail(404,"NOT_FOUND");
   const movements=await select("SELECT id,delta_milli,note,created_at FROM sa_inventory_movements WHERE organization_id=? AND item_id=? AND "+guard+" ORDER BY created_at DESC,id DESC LIMIT 100",[org,item]);
   const fuel=await select("SELECT * FROM sa_inventory_fuel WHERE organization_id=? AND vehicle_id=? AND deleted_at IS NULL AND "+guard+" ORDER BY filled_on DESC,id DESC LIMIT 100",[org,item]);
   return ok({item:rows[0],movements,fuel});
  }
  const categories=await select("SELECT id,kind,name,icon FROM sa_inventory_categories WHERE organization_id=? AND archived_at IS NULL AND "+guard+" ORDER BY name,id LIMIT 1001",[org]);
  const items=await select("SELECT i.*,(SELECT p.id FROM sa_inventory_media p WHERE p.organization_id=i.organization_id AND p.item_id=i.id AND p.purpose=\x27photo\x27 AND p.state=\x27active\x27 ORDER BY p.is_cover DESC,p.created_at DESC,p.id LIMIT 1) AS cover_id FROM sa_inventory_items i WHERE i.organization_id=? AND i.archived_at IS NULL AND "+guard+" ORDER BY name,id LIMIT 1001",[org]);
  const fuel=await select("SELECT f.*,i.name AS vehicle_name FROM sa_inventory_fuel f JOIN sa_inventory_items i ON i.organization_id=f.organization_id AND i.id=f.vehicle_id WHERE f.organization_id=? AND f.deleted_at IS NULL AND "+guard+" ORDER BY f.filled_on DESC,f.id DESC LIMIT 1001",[org]);
  return ok({categories,items,fuel});
 }
 if(u.search)return fail(400,"INVENTORY_QUERY_INVALID");
 let c;try{c=inventoryCommand(await body(r));}catch{return fail(400,"INVENTORY_INVALID");}
 const now=new Date().toISOString();let sql:string,args:any[];
 if(c.action==="category_create"){
  sql="INSERT INTO sa_inventory_categories(organization_id,id,kind,name,icon) SELECT ?,?,?,?,? WHERE "+guard+" RETURNING id";args=[org,c.id,c.kind,c.name,c.icon,...auth];
 }else if(c.action==="item_save"){
  const values=[c.categoryId,c.name,c.unit,c.minimumMilli,c.location,c.status,c.icon,c.visual,JSON.stringify(c.details),now];
  const catGuard="(? IS NULL OR EXISTS(SELECT 1 FROM sa_inventory_categories WHERE organization_id=? AND id=? AND kind=? AND archived_at IS NULL))";
  const category=[c.categoryId,org,c.categoryId,c.kind];
  if(c.revision===0){sql="INSERT INTO sa_inventory_items(organization_id,id,kind,quantity_milli,category_id,name,unit,minimum_milli,location,status,icon,visual,details_json,updated_at,created_at) SELECT ?,?,?,?,?,?,?,?,?,?,?,?,?,?,? WHERE "+guard+" AND "+catGuard+" RETURNING id";args=[org,c.id,c.kind,c.kind==="vehicle"?1000:0,...values,now,...auth,...category];}
  else {sql="UPDATE sa_inventory_items SET category_id=?,name=?,unit=?,minimum_milli=?,location=?,status=?,icon=?,visual=?,details_json=?,updated_at=?,revision=revision+1 WHERE organization_id=? AND id=? AND kind=? AND revision=? AND archived_at IS NULL AND (unit=? OR quantity_milli=0 AND NOT EXISTS(SELECT 1 FROM sa_inventory_movements WHERE organization_id=? AND item_id=?)) AND "+guard+" AND "+catGuard+" RETURNING id";args=[...values,org,c.id,c.kind,c.revision,c.unit,org,c.id,...auth,...category];}
 }else if(c.action==="movement"){
  sql="INSERT INTO sa_inventory_movements(organization_id,id,item_id,item_kind,actor_id,delta_milli,note,created_at) SELECT i.organization_id,?,i.id,i.kind,?,?,?,? FROM sa_inventory_items i WHERE i.organization_id=? AND i.id=? AND i.kind IN('supply','tool') AND i.archived_at IS NULL AND i.quantity_milli+? BETWEEN 0 AND 1000000000000 AND "+guard+" RETURNING id";args=[c.id,user,c.deltaMilli,c.note,now,org,c.itemId,c.deltaMilli,...auth];
 }else if(c.action==="fuel_create"){
  sql="INSERT INTO sa_inventory_fuel(organization_id,id,vehicle_id,actor_id,filled_on,liters_milli,cents,odometer,station,note,created_at) SELECT i.organization_id,?,i.id,?,?,?,?,?,?,?,? FROM sa_inventory_items i WHERE i.organization_id=? AND i.id=? AND i.kind='vehicle' AND i.archived_at IS NULL AND "+guard+" RETURNING id";args=[c.id,user,c.filledOn,c.litersMilli,c.cents,c.odometer,c.station,c.note,now,org,c.vehicleId,...auth];
 }else if(c.action==="item_archive"){
  sql="UPDATE sa_inventory_items SET archived_at=?,updated_at=?,status='inactive',revision=revision+1 WHERE organization_id=? AND id=? AND revision=? AND archived_at IS NULL AND "+guard+" RETURNING id";args=[now,now,org,c.id,c.revision,...auth];
 }else{return fail(400,"INVENTORY_INVALID");}
 const result=await db.prepare(sql).bind(...args).all();if(result.success!==true||result.results?.length!==1||result.results[0].id!==c.id)return fail(409,"INVENTORY_CONFLICT");
 return ok({id:c.id});
 }catch{return fail(503,"INVENTORY_UNCONFIRMED");}
}
