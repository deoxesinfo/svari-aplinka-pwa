import {json,cookieValue,sha256} from "../../server/sa-v3-access.ts";
import {CURRENT_ACCESS_SQL} from "../../server/sa-v3-current-access.ts";
import {staffPreviewEnabled} from "./staff-preview-guard.ts";
import {scopedQuery} from "./scoped-core-contract.mjs";
import {sameOriginPost} from "../../server/security/request-origin.ts";
import {resolveMediaContext,mediaId} from "./media-environment.mjs";
import {planPrefix,planOrgPrefix,planKeys,parsePlanMetaKey,parsePlanMeta,planMeta,planPublic,planCanPurge,planCanTrash,planCanRestore,retainedPlanTrash} from "./object-plan-contract.mjs";
import {limits,verifyImagePair,inspectImage} from "../src/lib/photo-format.mjs";
const fail=(s:number,code:string)=>json(s,{ok:false,code});
const digest=async(b:Uint8Array)=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",b))).map(n=>n.toString(16).padStart(2,"0")).join("");
async function bounded(r:Request,max:number){
 if(!r.body)throw Error("INVALID");const rd=r.body.getReader(),b=new Uint8Array(max);let n=0;
 try{for(;;){const {done,value}=await rd.read();if(done)break;if(n+value.length>max){await rd.cancel();throw Error("INVALID");}b.set(value,n);n+=value.length;}return b.slice(0,n);}finally{rd.releaseLock();}
}
async function readPair(r:Request){
 const type=r.headers.get("content-type")||"";if(!/^multipart\/form-data;\s*boundary=/i.test(type))throw Error("INVALID");
 const f=await new Response(await bounded(r,limits.full+limits.thumb+65536),{headers:{"content-type":type}}).formData();
 if([...f.keys()].sort().join(",")!=="full,meta,thumb")throw Error("INVALID");
 const a=f.get("full"),b=f.get("thumb"),raw=f.get("meta");
 if(!(a instanceof Blob)||!(b instanceof Blob)||a.type!=="image/webp"||b.type!=="image/webp"||typeof raw!=="string"||raw.length>2048)throw Error("INVALID");
 const m=JSON.parse(raw);if(!m||Object.keys(m).sort().join(",")!=="addressId,height,id,width"||!mediaId(m.id)||!mediaId(m.addressId))throw Error("INVALID");
 const full=new Uint8Array(await a.arrayBuffer()),thumb=new Uint8Array(await b.arrayBuffer());
 verifyImagePair({bytes:full,type:a.type},{bytes:thumb,type:b.type},m);return {m,full,thumb};
}
export async function objectPlanMedia(ctx:any){
 const r:Request=ctx.request,u=new URL(r.url),media=resolveMediaContext(r,ctx.env);if(!media)return fail(403,"MEDIA_DISABLED");
 if(!["GET","POST"].includes(r.method))return fail(405,"METHOD_NOT_ALLOWED");
 if(r.method==="POST"&&!sameOriginPost(r))return fail(403,"ORIGIN_DENIED");
 try{
 const token=cookieValue(r);if(!token)return fail(401,"LOGIN_REQUIRED");
 const hash=await sha256(token),{db,bucket,mode}=media;
 const principal=await db.prepare(CURRENT_ACCESS_SQL).bind(hash).first();
 if(!principal||!mediaId(principal.organizationId)||!mediaId(principal.userId))return fail(403,"PLAN_ACCESS_DENIED");
 const admin=principal.role==="admin";
 if(!admin&&(u.searchParams.has("trash")||!staffPreviewEnabled(ctx)||!["worker","manager"].includes(principal.role)))return fail(403,"PLAN_ACCESS_DENIED");
 const staff=admin?null:{ok:true,role:principal.role,user:{id:principal.userId},organization:{id:principal.organizationId},permissions:JSON.parse(principal.permissions_json??"{}")};
 if(staff&&(!["view","edit"].includes(staff.permissions.addresses)||r.method==="POST"&&staff.permissions.addresses!=="edit"))return fail(403,"PLAN_ACCESS_DENIED");
 const org=principal.organizationId,user=principal.userId;
 const ok=(v:any)=>json(200,{ok:true,organizationId:org,...v});
 const authorized=async(address:string,write=false,trash=false)=>{
  if(!mediaId(address))return false;
  if(staff){if(trash)return false;const q=scopedQuery(staff,{kind:"addresses",module:"addresses",presentation:"shared",id:address,after:null},hash,CURRENT_ACCESS_SQL,"",write?"edit":"view");const row=await db.prepare(q.sql).bind(...q.args).first();return row?.id===address&&(!write||row.archived_at===null);}
  const row=await db.prepare("SELECT d.id FROM sa_addresses d WHERE d.organization_id=? AND d.id=? "+(trash?"":"AND d.deleted_at IS NULL ")+(write&&!trash?"AND d.archived_at IS NULL ":"")+"AND EXISTS(SELECT 1 FROM ("+CURRENT_ACCESS_SQL+") a WHERE a.organizationId=d.organization_id AND a.userId=? AND a.role='admin')").bind(org,address,hash,user).first();
  return row?.id===address;
 };
 const removedAt=async(address:string)=>{const row=await db.prepare("SELECT d.deleted_at AS removedAt FROM sa_addresses d WHERE d.organization_id=? AND d.id=? AND d.deleted_at IS NOT NULL AND json_extract(d.data_json,'$._addressRemoved')=1 AND EXISTS(SELECT 1 FROM ("+CURRENT_ACCESS_SQL+") a WHERE a.organizationId=d.organization_id AND a.userId=? AND a.role='admin')").bind(org,address,hash,user).first();return typeof row?.removedAt==="string"?row.removedAt:null;};
 const keys=(address:string,id:string)=>planKeys(mode,org,address,id);
 const getMeta=async(address:string,id:string)=>{const object=await bucket.head(keys(address,id).meta);return object?{object,row:parsePlanMeta(id,object.customMetadata)}:null;};
 const verify=async(address:string,row:any,variant:"full"|"thumb")=>{
  const object=await bucket.get(keys(address,row.id)[variant]),size=variant==="full"?row.byteSize:row.thumbByteSize,sha=variant==="full"?row.fullHash:row.thumbHash;
  if(!object||object.size!==size||object.httpMetadata?.contentType!=="image/webp")throw Error("PLAN_MEDIA_UNCONFIRMED");
  const b=new Uint8Array(await object.arrayBuffer());if(b.length!==size||await digest(b)!==sha)throw Error("PLAN_MEDIA_UNCONFIRMED");
  inspectImage(b,"image/webp",variant);return b;
 };
 if(r.method==="GET"){
  const p=u.searchParams,address=p.get("addressId"),id=p.get("id"),kind=p.get("kind"),shape=[...p.keys()].sort().join(",");
  const trash=p.get("trash")==="1";
  if(shape==="trash"&&trash){
   const prefix=planOrgPrefix(mode,org),items:any[]=[],seen=new Set<string>();let cursor:string|undefined;
   for(let page=0;;page++){
    if(page>=20)throw Error("PLAN_LIST_LIMIT");
    const result=await bucket.list({prefix,limit:500,include:["customMetadata"],...(cursor?{cursor}:{})});
    if(!Array.isArray(result?.objects)||typeof result.truncated!=="boolean")throw Error("PLAN_LIST_UNCONFIRMED");
    for(const obj of result.objects){const key=obj.key;if(typeof key!=="string"||!key.startsWith(prefix)||seen.has(key))throw Error("PLAN_LIST_UNCONFIRMED");seen.add(key);const target=parsePlanMetaKey(prefix,key);if(!target)continue;const original=parsePlanMeta(target.id,obj.customMetadata),removed=await removedAt(target.addressId),row=retainedPlanTrash(original,removed);if(planCanPurge(row))items.push({...planPublic(row),...(removed?{restorable:false,viewable:planCanRestore(row)}:{}),addressId:target.addressId});}
    if(!result.truncated)break;if(typeof result.cursor!=="string"||!result.cursor||result.cursor===cursor)throw Error("PLAN_LIST_UNCONFIRMED");cursor=result.cursor;
   }
   const current=await db.prepare(CURRENT_ACCESS_SQL).bind(hash).first();if(current?.role!=="admin"||current.organizationId!==org||current.userId!==user)return fail(403,"PLAN_ACCESS_DENIED");
   return ok({items:items.sort((a,b)=>(b.trashedAt??b.createdAt).localeCompare(a.trashedAt??a.createdAt)||a.id.localeCompare(b.id))});
  }
  if(!mediaId(address)||!(shape==="addressId"||["addressId,id,kind","addressId,id,kind,trash"].includes(shape)&&(!p.has("trash")||trash)&&mediaId(id)&&["full","thumb"].includes(kind??"")))return fail(400,"PLAN_QUERY_INVALID");
  if(!await authorized(address!,false,trash))return fail(404,"NOT_FOUND");
  if(shape==="addressId"){
   const prefix=planPrefix(mode,org,address!)+"meta/",items:any[]=[],seen=new Set<string>();let cursor:string|undefined;
   for(let page=0;;page++){
    if(page>=8)throw Error("PLAN_LIST_LIMIT");
    const result=await bucket.list({prefix,limit:500,include:["customMetadata"],...(cursor?{cursor}:{})});
    if(!Array.isArray(result?.objects)||typeof result.truncated!=="boolean")throw Error("PLAN_LIST_UNCONFIRMED");
    for(const obj of result.objects){const key=obj.key;if(typeof key!=="string"||!key.startsWith(prefix)||seen.has(key))throw Error("PLAN_LIST_UNCONFIRMED");seen.add(key);const row=parsePlanMeta(key.slice(prefix.length),obj.customMetadata);if(row.state==="active"||admin&&row.state==="pending"&&planCanTrash(row))items.push(planPublic(row));}
    if(!result.truncated)break;if(typeof result.cursor!=="string"||!result.cursor||result.cursor===cursor)throw Error("PLAN_LIST_UNCONFIRMED");cursor=result.cursor;
   }
   if(!await authorized(address!,false,trash))return fail(404,"NOT_FOUND");
   return ok({items:items.sort((a,b)=>a.createdAt.localeCompare(b.createdAt)||a.id.localeCompare(b.id))});
  }
  const meta=await getMeta(address!,id!),removed=trash?await removedAt(address!):null;if(!meta||(trash?!planCanRestore(retainedPlanTrash(meta.row,removed)):meta.row.state!=="active"))return fail(404,"NOT_FOUND");
  const bytes=await verify(address!,meta.row,kind as "full"|"thumb"),fresh=await getMeta(address!,id!);
  if(!fresh||fresh.object.etag!==meta.object.etag||(trash?!planCanRestore(retainedPlanTrash(fresh.row,await removedAt(address!))):fresh.row.state!=="active")||!await authorized(address!,false,trash))return fail(404,"NOT_FOUND");
  return new Response(bytes,{headers:{"content-type":"image/webp","cache-control":"private, no-store","x-content-type-options":"nosniff","cross-origin-resource-policy":"same-origin","referrer-policy":"no-referrer","content-security-policy":"default-src 'none'; frame-ancestors 'none'"}});
 }
 if(u.search)return fail(400,"PLAN_QUERY_INVALID");
 if((r.headers.get("content-type")||"").startsWith("multipart/form-data")){
  let pair;try{pair=await readPair(r);}catch{return fail(400,"PLAN_MEDIA_INVALID");}
  const {m,full,thumb}=pair,address=m.addressId,id=m.id,k=keys(address,id);
  if(!await authorized(address,true))return fail(404,"NOT_FOUND");
  const row={id,state:"pending",width:m.width,height:m.height,byteSize:full.length,thumbByteSize:thumb.length,createdAt:new Date().toISOString(),fullHash:await digest(full),thumbHash:await digest(thumb)};
  const reservation=await bucket.put(k.meta,JSON.stringify(planMeta(row)),{onlyIf:new Headers({"If-None-Match":"*"}),customMetadata:planMeta(row)});
  if(!reservation)return fail(409,"PLAN_MEDIA_CONFLICT");
  for(const [variant,bytes,sha] of [["full",full,row.fullHash],["thumb",thumb,row.thumbHash]] as const){
   if(!await authorized(address,true))return fail(403,"PLAN_ACCESS_DENIED");
   if(!await bucket.put(k[variant],bytes,{onlyIf:new Headers({"If-None-Match":"*"}),sha256:sha,httpMetadata:{contentType:"image/webp",cacheControl:"private, no-store"}}))throw Error("PLAN_MEDIA_CONFLICT");
   await verify(address,row,variant);
  }
  if(!await authorized(address,true))return fail(403,"PLAN_ACCESS_DENIED");
  const active=planMeta(row,"active"),saved=await bucket.put(k.meta,JSON.stringify(active),{onlyIf:{etagMatches:reservation.etag},customMetadata:active});
  if(!saved)throw Error("PLAN_MEDIA_UNCONFIRMED");
  const fresh=await getMeta(address,id);if(fresh?.row.state!=="active"||fresh.object.etag!==saved.etag)throw Error("PLAN_MEDIA_UNCONFIRMED");
  return ok({id});
 }
 if(r.headers.get("content-type")?.split(";")[0]!=="application/json")return fail(400,"PLAN_MEDIA_INVALID");
 let c;try{c=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(await bounded(r,4096)));if(!c||Object.keys(c).sort().join(",")!=="action,addressId,confirmed,id"||!["trash","restore","purge"].includes(c.action)||c.confirmed!==true||!mediaId(c.addressId)||!mediaId(c.id))throw Error("INVALID");}catch{return fail(400,"PLAN_MEDIA_INVALID");}
 if(staff&&c.action!=="trash")return fail(403,"PLAN_ACCESS_DENIED");
 if(!await authorized(c.addressId,c.action!=="restore",!staff&&c.action!=="restore"))return fail(404,"NOT_FOUND");
 const k=keys(c.addressId,c.id);let meta=await getMeta(c.addressId,c.id);if(!meta)return fail(404,"NOT_FOUND");
 // Explicit purge is the first R2 metadata mutation for an implicitly trashed plan.
 if(c.action==="purge"&&meta.row.state==="active"){
  const removed=await removedAt(c.addressId);if(!removed)return fail(409,"PLAN_MEDIA_CONFLICT");
  const next=planMeta(retainedPlanTrash(meta.row,removed));
  if(!await bucket.put(k.meta,JSON.stringify(next),{onlyIf:{etagMatches:meta.object.etag},customMetadata:next}))return fail(409,"PLAN_MEDIA_CONFLICT");
  meta=await getMeta(c.addressId,c.id);if(!meta||meta.row.state!=="trash")return fail(503,"PLAN_MEDIA_UNCONFIRMED");
 }
 if(c.action==="trash"){
  if(meta.row.state==="trash")return ok({id:c.id});
  if(!planCanTrash(meta.row))return fail(409,"PLAN_MEDIA_CONFLICT");
  if(!await authorized(c.addressId,true,!staff))return fail(403,"PLAN_ACCESS_DENIED");
  const next=planMeta({...meta.row,trashedAt:new Date().toISOString(),previousState:meta.row.state},"trash");
  if(!await bucket.put(k.meta,JSON.stringify(next),{onlyIf:{etagMatches:meta.object.etag},customMetadata:next}))return fail(409,"PLAN_MEDIA_CONFLICT");
  return ok({id:c.id});
 }
 if(c.action==="restore"){
  if(!planCanRestore(meta.row))return fail(409,"PLAN_MEDIA_CONFLICT");
  await verify(c.addressId,meta.row,"full");await verify(c.addressId,meta.row,"thumb");
  if(!await authorized(c.addressId))return fail(403,"PLAN_ACCESS_DENIED");
  const next=planMeta(meta.row,"active");if(!await bucket.put(k.meta,JSON.stringify(next),{onlyIf:{etagMatches:meta.object.etag},customMetadata:next}))return fail(409,"PLAN_MEDIA_CONFLICT");
  return ok({id:c.id});
 }
 if(meta.row.state==="deleted")return ok({id:c.id});
 if(!planCanPurge(meta.row))return fail(409,"PLAN_MEDIA_CONFLICT");
 if(meta.row.state!=="purge_pending"){const next=planMeta(meta.row,"purge_pending");if(!await bucket.put(k.meta,JSON.stringify(next),{onlyIf:{etagMatches:meta.object.etag},customMetadata:next}))return fail(409,"PLAN_MEDIA_CONFLICT");}
 for(const v of ["full","thumb"] as const){if(!await authorized(c.addressId,true,true))return fail(403,"PLAN_ACCESS_DENIED");await bucket.delete(k[v]);if(await bucket.head(k[v]))throw Error("PLAN_MEDIA_UNCONFIRMED");}
 if(!await authorized(c.addressId,true,true))return fail(403,"PLAN_ACCESS_DENIED");
 const final=await getMeta(c.addressId,c.id);if(final?.row.state==="deleted")return ok({id:c.id});if(final?.row.state!=="purge_pending")throw Error("PLAN_MEDIA_UNCONFIRMED");const deleted=planMeta(final.row,"deleted");if(!await bucket.put(k.meta,JSON.stringify(deleted),{onlyIf:{etagMatches:final.object.etag},customMetadata:deleted}))throw Error("PLAN_MEDIA_UNCONFIRMED");return ok({id:c.id});
 }catch{return fail(503,"PLAN_MEDIA_UNCONFIRMED");}
}
