import {json} from "../../server/sa-v3-access.ts";
import {sameOriginPost} from "../../server/security/request-origin.ts";
import {resolveMediaContext} from "./media-environment.mjs";
import {inventoryActor,inventoryReady} from "./inventory-handler.ts";
import {inventoryId,inventoryPhotoKey} from "./inventory-contract.mjs";
import {inventoryTarget,legacyTarget,ownedMediaTrash} from "./private-vehicles.mjs";
import {limits,verifyImagePair,inspectImage} from "../src/lib/photo-format.mjs";
const fail=(s:number,code:string)=>json(s,{ok:false,code});
const digest=async(b:Uint8Array)=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",b))).map(n=>n.toString(16).padStart(2,"0")).join("");
const MAX=limits.full+limits.thumb+65536;
async function bounded(r:Request,max:number){if(!r.body)throw Error("INVALID");const len=r.headers.get("content-length");if(len!==null&&(!/^\d+$/.test(len)||Number(len)>max))throw Error("INVALID");const rd=r.body.getReader(),b=new Uint8Array(max);let n=0;try{for(;;){const {done,value}=await rd.read();if(done)break;if(n+value.length>max){await rd.cancel();throw Error("INVALID");}b.set(value,n);n+=value.length;}return b.slice(0,n);}finally{rd.releaseLock();}}
async function readPair(r:Request){const type=r.headers.get("content-type")||"";if(!/^multipart\/form-data;\s*boundary=/i.test(type))throw Error("INVALID");const form=await new Response(await bounded(r,MAX),{headers:{"content-type":type}}).formData();if([...form.keys()].sort().join(",")!=="full,meta,thumb")throw Error("INVALID");const f=form.get("full"),t=form.get("thumb"),raw=form.get("meta");if(!(f instanceof Blob)||!(t instanceof Blob)||f.type!=="image/webp"||t.type!=="image/webp"||typeof raw!=="string"||raw.length>2048)throw Error("INVALID");const m=JSON.parse(raw);if(!m||Object.keys(m).sort().join(",")!=="description,fuelId,height,id,itemId,purpose,width"||!inventoryId(m.id)||!inventoryId(m.itemId)||!["photo","document","fuel_receipt"].includes(m.purpose)||(m.purpose==="fuel_receipt"?!inventoryId(m.fuelId):m.fuelId!==null)||typeof m.description!=="string"||m.description.length>500)throw Error("INVALID");const full=new Uint8Array(await f.arrayBuffer()),thumb=new Uint8Array(await t.arrayBuffer());verifyImagePair({bytes:full,type:f.type},{bytes:thumb,type:t.type},m);return {m,full,thumb};}
export async function inventoryMedia(ctx:any){
 const r:Request=ctx.request,u=new URL(r.url),media=resolveMediaContext(r,ctx.env);if(!media)return fail(403,"MEDIA_DISABLED");
 if(!["GET","POST"].includes(r.method))return fail(405,"METHOD_NOT_ALLOWED");
 if(r.method==="POST"&&!sameOriginPost(r))return fail(403,"ORIGIN_DENIED");
 try{
 const a=await inventoryActor(ctx);if(!a)return fail(403,"INVENTORY_ACCESS_DENIED");
 if(!await inventoryReady(a.db))return fail(503,"INVENTORY_SCHEMA_NOT_READY");const {bucket,mode}=media,realOrg=a.org;
 const ok=(v:any)=>json(200,{ok:true,organizationId:realOrg,...v});
 if(r.method==="GET"&&[...u.searchParams.keys()].join(",")==="trash"&&u.searchParams.get("trash")==="1"){
  const owned=await ownedMediaTrash(a),legacy=legacyTarget(a);if(!legacy)return ok({items:owned});
  const q=await legacy.db.prepare("SELECT m.id,m.item_id,m.purpose,m.fuel_id,m.description,m.bytes,m.thumb_bytes,m.width,m.height,m.state,m.is_cover,m.created_at,m.trashed_at,(SELECT i.name FROM sa_inventory_items i WHERE i.organization_id=m.organization_id AND i.id=m.item_id) AS item_name FROM sa_inventory_media m WHERE m.organization_id=? AND m.state IN ('trash','purge_pending') AND "+legacy.guard+" ORDER BY m.trashed_at DESC,m.id LIMIT 1001").bind(legacy.org,...legacy.auth).all();
  if(q.success!==true||!Array.isArray(q.results)||q.results.length>1000)return fail(503,"MEDIA_UNCONFIRMED");return ok({items:[...q.results,...owned]});
 }
 let targetId:string|null=null,p:any=null,c:any=null;
 if(r.method==="GET")targetId=u.searchParams.get("itemId");
 else {
  if(u.search)return fail(400,"MEDIA_QUERY_INVALID");
  if((r.headers.get("content-type")||"").startsWith("multipart/form-data")){try{p=await readPair(r);targetId=p.m.itemId;}catch{return fail(400,"MEDIA_INVALID");}}
  else {if(r.headers.get("content-type")?.split(";")[0]!=="application/json")return fail(400,"MEDIA_INVALID");
   try{c=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(await bounded(r,4096)));if(!c||Object.keys(c).sort().join(",")!=="action,confirmed,id,itemId"||!inventoryId(c.itemId)||!inventoryId(c.id)||c.confirmed!==true||!["cover","trash","restore","purge"].includes(c.action))throw Error("INVALID");targetId=c.itemId;}catch{return fail(400,"MEDIA_INVALID");}}
 }
 if(!targetId||!inventoryId(targetId))return fail(400,"MEDIA_QUERY_INVALID");
 const purposeClause=(s:any)=>s.company?(s.kind==="fuel"?" AND purpose='fuel_receipt'":" AND purpose<>'fuel_receipt'"):"";
 const mediaScope=(s:any)=>purposeClause(s)+(s.canManage?"":" AND state='active'");
 const readScopes=async()=>{const normal=await inventoryTarget(a,targetId!,false);if(normal&&!normal.company)return [normal];const fuel=await inventoryTarget(a,targetId!,false,"fuel");return [normal,fuel].filter((s:any)=>s&&(!s.company||s.kind==="fuel"||s===normal));};
 const loadScoped=async(s:any,id:string)=>s.db.prepare("SELECT * FROM sa_inventory_media WHERE organization_id=? AND item_id=? AND id=? AND "+s.guard+mediaScope(s)).bind(s.org,targetId,id,...s.auth).first();
 const key=(itemId:string,id:string,v:string)=>inventoryPhotoKey(mode,realOrg,itemId,id,v);
  const readVerified=async(row:any,variant:"full"|"thumb")=>{const obj=await bucket.get(key(row.item_id,row.id,variant));const size=variant==="full"?row.bytes:row.thumb_bytes,sha=variant==="full"?row.full_sha256:row.thumb_sha256;if(!obj||obj.size!==size||obj.httpMetadata?.contentType!=="image/webp"||size>limits[variant])throw Error("MEDIA_UNCONFIRMED");const b=new Uint8Array(await obj.arrayBuffer());if(b.length!==size||await digest(b)!==sha)throw Error("MEDIA_UNCONFIRMED");inspectImage(b,"image/webp",variant);return b;};

 const authorizedScope=async(s:any,write:boolean)=>{const fresh=await inventoryActor(ctx);if(!fresh||fresh.org!==realOrg||fresh.user!==a.user)return false;const current=await inventoryTarget(fresh,targetId!,write,s.company?s.kind:null);return current?.org===s.org&&current?.owned===s.owned&&(!s.company||current.company&&current.kind===s.kind);};
 if(r.method==="GET"){
  const item=u.searchParams.get("itemId"),id=u.searchParams.get("id"),variant=u.searchParams.get("variant");if(!inventoryId(item)||new Set(u.searchParams.keys()).size!==[...u.searchParams.keys()].length)return fail(400,"MEDIA_QUERY_INVALID");
  const scopes=await readScopes();if(!scopes.length)return fail(404,"NOT_FOUND");
  if(id===null&&variant===null&&[...u.searchParams.keys()].length===1){
   const items:any[]=[];for(const s of scopes){const q=await s.db.prepare("SELECT id,item_id,purpose,fuel_id,description,bytes,thumb_bytes,width,height,state,is_cover,created_at,trashed_at FROM sa_inventory_media WHERE organization_id=? AND item_id=? AND "+s.guard+mediaScope(s)+" ORDER BY is_cover DESC,created_at DESC,id LIMIT 501").bind(s.org,item,...s.auth).all();if(q.success!==true||q.results.length>500)return fail(503,"MEDIA_UNCONFIRMED");items.push(...q.results);}
   if(items.length>500)return fail(503,"MEDIA_UNCONFIRMED");return ok({items});
  }
  if(!inventoryId(id)||!["full","thumb"].includes(variant??"")||[...u.searchParams.keys()].length!==3)return fail(400,"MEDIA_QUERY_INVALID");
  for(const s of scopes){const row=await loadScoped(s,id!);if(!row||!["photo","document","fuel_receipt"].includes(row.purpose)||!["active","trash"].includes(row.state))continue;
   const bytes=await readVerified(row,variant as "full"|"thumb");const fresh=await loadScoped(s,id!);if(!fresh||!["active","trash"].includes(fresh.state)||fresh.full_sha256!==row.full_sha256||!await authorizedScope(s,false))return fail(404,"NOT_FOUND");
   return new Response(bytes,{headers:{"content-type":"image/webp","cache-control":"private, no-store","x-content-type-options":"nosniff","cross-origin-resource-policy":"same-origin","referrer-policy":"no-referrer","content-security-policy":"default-src 'none'; frame-ancestors 'none'"}});
  }return fail(404,"NOT_FOUND");
 }
 let purpose=p?.m.purpose;
 if(c){for(const s of await readScopes()){const row=await loadScoped(s,c.id);if(row){purpose=row.purpose;break;}}if(!purpose)return fail(404,"NOT_FOUND");}
 const scope=await inventoryTarget(a,targetId,true,purpose==="fuel_receipt"?"fuel":null);if(!scope||scope.company&&c?.action==="purge")return fail(404,"NOT_FOUND");
 const {db,org,auth,guard}=scope;
 const authorized=()=>authorizedScope(scope,true);
 const load=async(itemId:string,id:string)=>itemId===targetId?loadScoped(scope,id):null;
 if(p){
  const {m,full,thumb}=p,now=new Date().toISOString(),sh=await digest(full),th=await digest(thumb);
  // One immutable reservation per upload. An uncertain upload stays pending; never reuse an ID or overwrite an object.
  const reserve=await db.prepare("INSERT INTO sa_inventory_media(organization_id,id,item_id,purpose,fuel_id,description,mime_type,bytes,thumb_bytes,width,height,full_sha256,thumb_sha256,state,created_at) SELECT i.organization_id,?,i.id,?,?,?,'image/webp',?,?,?,?,?,?,'pending',? FROM sa_inventory_items i WHERE i.organization_id=? AND i.id=? AND i.archived_at IS NULL AND (? IS NULL OR EXISTS(SELECT 1 FROM sa_inventory_fuel f WHERE f.organization_id=i.organization_id AND f.vehicle_id=i.id AND f.id=? AND f.deleted_at IS NULL)) AND (SELECT count(*) FROM sa_inventory_media x WHERE x.organization_id=i.organization_id AND x.item_id=i.id)<500 AND "+guard+" RETURNING id").bind(m.id,m.purpose,m.fuelId,m.description,full.length,thumb.length,m.width,m.height,sh,th,now,org,m.itemId,m.fuelId,m.fuelId,...auth).all();
  if(reserve.success!==true||reserve.results?.[0]?.id!==m.id)return fail(409,"MEDIA_CONFLICT");
  for(const [v,bytes,sha] of [["full",full,sh],["thumb",thumb,th]] as const){if(!await authorized())return fail(403,"INVENTORY_ACCESS_DENIED");const written=await bucket.put(key(m.itemId,m.id,v),bytes,{onlyIf:new Headers({"If-None-Match":"*"}),sha256:sha,httpMetadata:{contentType:"image/webp",cacheControl:"private, no-store"}});if(!written)throw Error("MEDIA_CONFLICT");}
  const row=await load(m.itemId,m.id);if(!row||row.state!=="pending")throw Error("MEDIA_CONFLICT");await readVerified(row,"full");await readVerified(row,"thumb");
  const saved=await db.prepare("UPDATE sa_inventory_media SET state='active' WHERE organization_id=? AND item_id=? AND id=? AND state='pending' AND "+guard+purposeClause(scope)+" RETURNING id").bind(org,m.itemId,m.id,...auth).all();
  if(saved.success!==true||saved.results?.[0]?.id!==m.id)throw Error("MEDIA_UNCONFIRMED");return ok({id:m.id});
 }
 const row=await load(c.itemId,c.id);if(!row||!["photo","document","fuel_receipt"].includes(row.purpose))return fail(404,"NOT_FOUND");
 if(c.action==="cover"){
  if(row.state!=="active"||row.purpose!=="photo")return fail(409,"MEDIA_CONFLICT");
  const q=await db.batch([db.prepare("UPDATE sa_inventory_media SET is_cover=0 WHERE organization_id=? AND item_id=? AND is_cover=1 AND "+guard+" AND EXISTS(SELECT 1 FROM sa_inventory_media x WHERE x.organization_id=? AND x.item_id=? AND x.id=? AND x.state='active' AND x.purpose='photo')").bind(org,c.itemId,...auth,org,c.itemId,c.id),db.prepare("UPDATE sa_inventory_media SET is_cover=1 WHERE organization_id=? AND item_id=? AND id=? AND state='active' AND purpose='photo' AND "+guard+" RETURNING id").bind(org,c.itemId,c.id,...auth)]);
  if(q.some((x:any)=>x.success!==true)||q[1].results?.[0]?.id!==c.id)throw Error("MEDIA_UNCONFIRMED");return ok({id:c.id});
 }
 if(c.action==="trash"||c.action==="restore"){
  const trash=c.action==="trash",q=await db.prepare("UPDATE sa_inventory_media SET state=?,trashed_at=?,is_cover=0 WHERE organization_id=? AND item_id=? AND id=? AND state=? AND "+guard+purposeClause(scope)+" RETURNING id").bind(trash?"trash":"active",trash?new Date().toISOString():null,org,c.itemId,c.id,trash?"active":"trash",...auth).all();
  if(q.success!==true||q.results?.[0]?.id!==c.id)return fail(409,"MEDIA_CONFLICT");return ok({id:c.id});
 }
 if(!["trash","purge_pending"].includes(row.state))return fail(409,"MEDIA_CONFLICT");
 if(row.state==="trash"){const q=await db.prepare("UPDATE sa_inventory_media SET state='purge_pending' WHERE organization_id=? AND item_id=? AND id=? AND state='trash' AND "+guard+" RETURNING id").bind(org,c.itemId,c.id,...auth).all();if(q.success!==true||q.results?.[0]?.id!==c.id)return fail(409,"MEDIA_CONFLICT");}
 for(const v of ["full","thumb"]){if(!await authorized())return fail(403,"INVENTORY_ACCESS_DENIED");await bucket.delete(key(c.itemId,c.id,v));if(await bucket.head(key(c.itemId,c.id,v)))throw Error("MEDIA_UNCONFIRMED");}
 const q=await db.prepare("DELETE FROM sa_inventory_media WHERE organization_id=? AND item_id=? AND id=? AND state='purge_pending' AND "+guard+" RETURNING id").bind(org,c.itemId,c.id,...auth).all();
 if(q.success!==true||q.results?.[0]?.id!==c.id)throw Error("MEDIA_UNCONFIRMED");return ok({id:c.id});
 }catch{return fail(503,"INVENTORY_MEDIA_UNCONFIRMED");}
}
