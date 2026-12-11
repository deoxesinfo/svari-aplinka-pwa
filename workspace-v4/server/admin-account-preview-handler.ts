import {dispatch} from "../../server/sa-v4-auth.ts";
import {json,cookieValue,sha256} from "../../server/sa-v3-access.ts";
import {CURRENT_ACCESS_SQL} from "../../server/sa-v3-current-access.ts";
import {sameOriginPost,configuredAuthOrigin} from "../../server/security/request-origin.ts";
import {staffPreviewEnabled} from "./staff-preview-guard.ts";
import {overviewDate} from "./overview-contract.mjs";
import {previewCommand,previewTargetQuery,previewReadBatch,previewResult} from "./admin-account-preview.mjs";
const fail=(status:number,code:string)=>json(status,{ok:false,code});
async function command(r:Request){
 if(r.headers.get("content-type")?.split(";")[0]!=="application/json"||!r.body)throw Error("ACCOUNT_PREVIEW_INVALID");
 const reader=r.body.getReader(),buf=new Uint8Array(1024);let offset=0;
 try{for(;;){const {done,value}=await reader.read();if(done)break;if(offset+value.length>buf.length){await reader.cancel();throw Error("ACCOUNT_PREVIEW_INVALID");}buf.set(value,offset);offset+=value.length;}return previewCommand(JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(buf.subarray(0,offset))));}finally{reader.releaseLock();}
}
export async function adminAccountPreview(ctx:any){
 const r=ctx.request;if(r.method!=="POST")return fail(405,"METHOD_NOT_ALLOWED");
 if(!staffPreviewEnabled(ctx)||!configuredAuthOrigin(r,ctx.env.SA_V4_ORIGIN)||!sameOriginPost(r)||new URL(r.url).search)return fail(403,"ACCOUNT_PREVIEW_DENIED");
 const token=cookieValue(r);if(!token)return fail(401,"LOGIN_REQUIRED");
 const access=await dispatch({...ctx,request:new Request(r.url,{method:"GET",headers:{cookie:r.headers.get("cookie")||""}})},"access");
 if(access.status!==200)return access;
 const p=await access.json();if(p?.ok!==true||p.role!=="admin"||p.permissions?.account!=="edit")return fail(403,"ACCOUNT_PREVIEW_DENIED");
 let c;try{c=await command(r)}catch{return fail(400,"ACCOUNT_PREVIEW_INVALID")}
 const scope={org:p.organization.id,actor:p.user.id,sessionHash:await sha256(token),target:c.target},db=ctx.env.SA_DB;
 try{
  const query=previewTargetQuery(CURRENT_ACCESS_SQL,scope),result=await db.prepare(query.sql).bind(...query.args).all();
  if(result?.success!==true||!Array.isArray(result.results))return fail(503,"ACCOUNT_PREVIEW_UNCONFIRMED");
  if(result.results.length!==1)return fail(403,"ACCOUNT_PREVIEW_DENIED");
  const event=crypto.randomUUID(),today=overviewDate(),batch=previewReadBatch(CURRENT_ACCESS_SQL,scope,result.results[0],c.input,event,today);
  const out=await db.batch([batch.audit,batch.read].map(q=>db.prepare(q.sql).bind(...q.args)));
  return json(200,previewResult(c.input,out,batch.principal,today,event));
 }catch(e){return fail(e instanceof Error&&e.message==="ACCOUNT_PREVIEW_DENIED"?403:503,e instanceof Error&&e.message==="ACCOUNT_PREVIEW_DENIED"?"ACCOUNT_PREVIEW_DENIED":"ACCOUNT_PREVIEW_UNCONFIRMED");}
}
