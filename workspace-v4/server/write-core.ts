import {dispatch} from "../../server/sa-v4-auth.ts";
import {json,cookieValue,sha256} from "../../server/sa-v3-access.ts";
import {CURRENT_ACCESS_SQL} from "../../server/sa-v3-current-access.ts";
import {configuredAuthOrigin,sameOriginPost} from "../../server/security/request-origin.ts";
import {CORE_MODULES,CORE_QUERIES,CORE_LIMIT,buildCoreSnapshot,rowOf} from "./core-contract.mjs";
import {overviewDate} from "./overview-contract.mjs";
import {prepareAddress,prepareJob} from "./address-job-contract.mjs";
import {buildWriteBatch,validateWriteResults} from "./core-write-sql.mjs";
async function readCommand(request){
 if(request.headers.get("content-type")?.split(";")[0].trim().toLowerCase()!=="application/json"||!request.body)throw Error("CORE_COMMAND_INVALID");
 const reader=request.body.getReader(),buffer=new Uint8Array(65536);let offset=0;
 try{for(;;){const {done,value}=await reader.read();if(done)break;if(offset+value.length>buffer.length){await reader.cancel();throw Error("CORE_COMMAND_INVALID");}buffer.set(value,offset);offset+=value.length;}
 return JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(buffer.subarray(0,offset)));
 }catch{throw Error("CORE_COMMAND_INVALID");}finally{reader.releaseLock();}
}
// Candidate only, no Pages route. Admin pilot until worker assignment scope is proven.
export async function writeCore(ctx,entity){
 const request=ctx.request,env=ctx.env;
 if(!["addresses","jobs"].includes(entity))return json(404,{ok:false,code:"NOT_FOUND"});
 if(request.method!=="POST")return json(405,{ok:false,code:"METHOD_NOT_ALLOWED"});
 if(!configuredAuthOrigin(request,env.SA_V4_ORIGIN)||!sameOriginPost(request))return json(403,{ok:false,code:"ORIGIN_DENIED"});
 const token=cookieValue(request);if(!token)return json(401,{ok:false,code:"LOGIN_REQUIRED"});
 const access=await dispatch({...ctx,request:new Request(request.url,{method:"GET",headers:{cookie:request.headers.get("cookie")||""}})},"access");
 if(access.status!==200)return access;
 const principal=await access.json();
 if(principal.ok!==true||principal.role!=="admin"||!["people","addresses","jobs","calendar"].every(k=>principal.permissions?.[k]==="edit")||typeof principal.organization?.id!=="string"||typeof principal.user?.id!=="string")return json(403,{ok:false,code:"CORE_ACCESS_DENIED"});
 let command;
 try{command=await readCommand(request);}catch{return json(400,{ok:false,code:"CORE_COMMAND_INVALID"});}
 const org=principal.organization.id,actor=principal.user.id,db=env.SA_DB;
 try{
  const snapshot=await db.batch(CORE_MODULES.map(kind=>db.prepare(CORE_QUERIES[kind]).bind(org,CORE_LIMIT+1)));
  const state=buildCoreSnapshot(snapshot),now=new Date().toISOString();
  let plan;
  try{plan=entity==="addresses"?prepareAddress(command,state.addresses,crypto.randomUUID(),now,overviewDate(new Date(now))):prepareJob(command,state,crypto.randomUUID(),now);}
  catch(e){const code=e instanceof Error?e.message:"CORE_COMMAND_INVALID";return json(code==="CORE_CONFLICT"?409:400,{ok:false,code:/^(CORE_|JOB_|ADDRESS_)[A-Z_]+$/.test(code)?code:"CORE_COMMAND_INVALID"});}
  const batch=buildWriteBatch(plan,{org,actor,sessionHash:await sha256(token),auditId:crypto.randomUUID(),state},CURRENT_ACCESS_SQL);
  const results=await db.batch(batch.map(s=>db.prepare(s.sql).bind(...s.args)));
  const confirmed=validateWriteResults(batch,results);
  if(confirmed.conflict)return json(409,{ok:false,code:"CORE_CONFLICT"});
  return json(command.action==="create"?201:200,{ok:true,item:rowOf(entity,confirmed.row),affectedJobs:confirmed.affectedJobs});
 }catch{return json(503,{ok:false,code:"CORE_WRITE_UNCONFIRMED"});}
}
