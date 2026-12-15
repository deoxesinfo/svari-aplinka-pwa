import {json,cookieValue,sha256} from "../../server/sa-v3-access.ts";
import {CURRENT_ACCESS_SQL} from "../../server/sa-v3-current-access.ts";
import {sameOriginPost} from "../../server/security/request-origin.ts";
import {corePreviewAllowed,coreProductionAllowed} from "./core-preview-guard.ts";
import {avatarContext} from "./person-avatar.mjs";
import {driverDocumentKey,driverDocumentQuery,readDriverDocument,driverSummary,driverImageBytes,readDriverCommand,saveDriverDocument} from "./driver-document.mjs";
const fail=(s:number,code:string)=>json(s,{ok:false,code});
export async function driverDocument(ctx:any){
 const r:Request=ctx.request,u=new URL(r.url),env=ctx.env;
 if(!["GET","POST"].includes(r.method))return fail(405,"METHOD_NOT_ALLOWED");
 const site=r.headers.get("sec-fetch-site"),origin=r.headers.get("origin");
 if(site!==null&&site!=="same-origin"||origin!==null&&origin!==u.origin||r.method==="POST"&&!sameOriginPost(r))return fail(403,"ORIGIN_DENIED");
 const id=u.searchParams.get("personId"),side=u.searchParams.get("side"),shape=[...u.searchParams.keys()].sort().join(",");
 const summary=r.method==="GET"&&shape==="summary"&&u.searchParams.get("summary")==="1";
 if(!summary&&(!id||!/^[A-Za-z0-9_-]{1,128}$/.test(id)||!(shape==="personId"||r.method==="GET"&&shape==="personId,side"&&(side==="front"||side==="back"))))return fail(400,"DRIVER_QUERY_INVALID");
 const media=avatarContext(env,corePreviewAllowed(r,env),coreProductionAllowed(r,env));if(!media)return fail(403,"DRIVER_DISABLED");
 const token=cookieValue(r);if(!token)return fail(401,"LOGIN_REQUIRED");
 try{
 const hash=await sha256(token);
 if(summary){
  const actor=()=>media.db.prepare("SELECT organizationId AS org,userId AS actor FROM ("+CURRENT_ACCESS_SQL+") a WHERE a.role='admin' LIMIT 1").bind(hash).first();
  const who=await actor();if(!who)return fail(403,"DRIVER_DENIED");
  const prefix=driverDocumentKey(media.mode,who.org,"marker").slice(0,-6),ids:string[]=[];let cursor:string|undefined,legacy=0;
  for(let page=0;;page++){if(page>=10)throw Error("DRIVER_SUMMARY_LIMIT");
   const list=await media.bucket.list({prefix,limit:1000,include:["customMetadata"],...(cursor?{cursor}:{})});
   for(const o of list.objects){const personId=o.key.slice(prefix.length);if(!/^[A-Za-z0-9_-]{1,128}$/.test(personId)||o.size===0)continue;
    const m=o.customMetadata??{};if(m.front==="true"&&m.back==="true")ids.push(personId);
    else if(!["true","false"].includes(m.front)||!["true","false"].includes(m.back)){if(++legacy>100)throw Error("DRIVER_SUMMARY_LIMIT");const d=await readDriverDocument(media.bucket,o.key);if(!d.purged&&d.value.front&&d.value.back)ids.push(personId);}
   }
   if(!list.truncated)break;if(!list.cursor||list.cursor===cursor)throw Error("DRIVER_SUMMARY_LIMIT");cursor=list.cursor;
  }
  const current=await actor();if(current?.org!==who.org||current?.actor!==who.actor)return fail(403,"DRIVER_DENIED");
  return json(200,{ok:true,organizationId:who.org,completePersonIds:ids});
 }
 if(!id)return fail(400,"DRIVER_QUERY_INVALID");
 const load=()=>media.db.prepare(driverDocumentQuery(CURRENT_ACCESS_SQL)).bind(hash,id).first(),person=await load();
 if(!person)return fail(404,"NOT_FOUND");
 const key=driverDocumentKey(media.mode,person.org,id),authorized=async()=>{const p=await load();return p?.org===person.org&&p?.actor===person.actor&&p?.id===id;};
 if(r.method==="GET"){
  const record=await readDriverDocument(media.bucket,key);if(record.purged||!await authorized())return fail(404,"NOT_FOUND");
  if(side==="front"||side==="back"){const image=record.value[side];if(!image)return fail(404,"NOT_FOUND");return new Response(driverImageBytes(image),{headers:{"content-type":image.mime,"cache-control":"private, no-store","x-content-type-options":"nosniff","cross-origin-resource-policy":"same-origin","referrer-policy":"no-referrer","content-security-policy":"default-src 'none'; frame-ancestors 'none'"}});}
  return json(200,{ok:true,personId:id,record:driverSummary(record.value)});
 }
 let command;try{command=await readDriverCommand(r);}catch{return fail(400,"DRIVER_COMMAND_INVALID");}
 const record=await saveDriverDocument(media.bucket,key,command,authorized);
 return json(200,{ok:true,personId:id,record});
 }catch(e){const code=e instanceof Error?e.message:"";return fail(code==="DRIVER_CONFLICT"?409:code==="DRIVER_DENIED"?403:503,code==="DRIVER_CONFLICT"?"DRIVER_CONFLICT":"DRIVER_UNCONFIRMED");}
}
