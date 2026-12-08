import {dispatch} from "../../server/sa-v4-auth.ts";
import {json,cookieValue} from "../../server/sa-v3-access.ts";
import {configuredAuthOrigin,sameOriginPost} from "../../server/security/request-origin.ts";
import {loadImportSnapshot} from "./bulk-import-snapshot.mjs";
import {buildImportPlan} from "./bulk-import-plan.mjs";
import {reviewSourceManifest} from "../src/lib/bulk-import-preview.mjs";
import {overviewDate} from "./overview-contract.mjs";
const MAX=2*1024*1024;
async function body(request:Request){
 if(request.headers.get("content-type")?.split(";")[0].trim().toLowerCase()!=="application/json"||!request.body)throw Error("IMPORT_BODY_INVALID");
 const reader=request.body.getReader(),buffer=new Uint8Array(MAX);let offset=0;
 try{for(;;){const {done,value}=await reader.read();if(done)break;if(offset+value.length>MAX){await reader.cancel();throw Error("IMPORT_BODY_INVALID");}buffer.set(value,offset);offset+=value.length;}
 return JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(buffer.subarray(0,offset)));
 }finally{reader.releaseLock();}
}
// Read-only planning; never writes data, accepts backup claims or issues an execution grant.
export async function reviewBulkImport(ctx){
 const request=ctx.request,env=ctx.env;
 if(request.method!=="POST"||new URL(request.url).search)return json(405,{ok:false,code:"METHOD_NOT_ALLOWED"});
 if(!configuredAuthOrigin(request,env.SA_V4_ORIGIN)||!sameOriginPost(request))return json(403,{ok:false,code:"ORIGIN_DENIED"});
 if(!cookieValue(request))return json(401,{ok:false,code:"LOGIN_REQUIRED"});
 const access=await dispatch({...ctx,request:new Request(request.url,{method:"GET",headers:{cookie:request.headers.get("cookie")||""}})},"access");
 if(access.status!==200)return access;
 const principal=await access.json();
 if(principal.ok!==true||principal.role!=="admin"||typeof principal.organization?.id!=="string"||!["people","addresses","jobs","calendar"].every(k=>principal.permissions?.[k]==="edit"))return json(403,{ok:false,code:"CORE_ACCESS_DENIED"});
 let input;try{input=await body(request);if(!input||Object.keys(input).sort().join(",")!=="manifest,options")throw Error("IMPORT_BODY_INVALID");}catch{return json(400,{ok:false,code:"IMPORT_BODY_INVALID"});}
 let state;try{state=await loadImportSnapshot(env.SA_DB,principal.organization.id);}catch{return json(503,{ok:false,code:"IMPORT_SNAPSHOT_UNCONFIRMED"});}
 try{
  const review=reviewSourceManifest(input.manifest,state);
  if(review.errors.length)return json(409,{ok:false,code:"IMPORT_REVIEW_ERRORS",review});
  const now=new Date(),ids=new Map<string,string>(),plan=buildImportPlan(input.manifest,state,input.options,{today:overviewDate(now),now:now.toISOString()},(kind,key)=>{const k=JSON.stringify([kind,key]);if(!ids.has(k))ids.set(k,crypto.randomUUID());return ids.get(k);});
  const skipped=Object.create(null);for(const row of plan.skipped)skipped[row.reason]=(skipped[row.reason]||0)+1;
  return json(200,{ok:true,readOnly:true,executable:false,organizationId:principal.organization.id,counts:plan.counts,skipped,review});
 }catch{return json(400,{ok:false,code:"IMPORT_PLAN_INVALID"});}
}
