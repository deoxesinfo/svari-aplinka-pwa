import {dispatch} from "../../server/sa-v4-auth.ts";
import {json,cookieValue} from "../../server/sa-v3-access.ts";
import {configuredAuthOrigin,sameOriginPost} from "../../server/security/request-origin.ts";
import {loadImportEvidence} from "./bulk-import-snapshot.mjs";
import {prepareImportApproval,validateImportApproval,verifyImportBackup} from "./bulk-import-approval.mjs";
import {importBatch,confirmImportBatch} from "./bulk-import-sql.mjs";
import {CURRENT_ACCESS_SQL} from "../../server/sa-v3-current-access.ts";
import {sha256} from "../../server/sa-v3-access.ts";
import {corePreviewAllowed,coreProductionAllowed} from "./core-preview-guard.ts";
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
// Server recomputes the exact approved plan against fresh organization data.
// No browser-supplied SQL, backup assertion, organization or actor is accepted.
export async function reviewBulkImport(ctx){
 const request=ctx.request,env=ctx.env;
 if(request.method!=="POST"||new URL(request.url).search)return json(405,{ok:false,code:"METHOD_NOT_ALLOWED"});
 if(!configuredAuthOrigin(request,env.SA_V4_ORIGIN)||!sameOriginPost(request))return json(403,{ok:false,code:"ORIGIN_DENIED"});
 const token=cookieValue(request);if(!token)return json(401,{ok:false,code:"LOGIN_REQUIRED"});
 const access=await dispatch({...ctx,request:new Request(request.url,{method:"GET",headers:{cookie:request.headers.get("cookie")||""}})},"access");
 if(access.status!==200)return access;
 const principal=await access.json();
 if(principal.ok!==true||principal.role!=="admin"||typeof principal.organization?.id!=="string"||!["people","addresses","jobs","calendar"].every(k=>principal.permissions?.[k]==="edit"))return json(403,{ok:false,code:"CORE_ACCESS_DENIED"});
 const org=principal.organization.id,actor=principal.user?.id;
 if(typeof actor!=="string")return json(403,{ok:false,code:"CORE_ACCESS_DENIED"});
 const mode=corePreviewAllowed(request,env)?"preview":coreProductionAllowed(request,env)?"production":null;
 if(!mode)return json(403,{ok:false,code:"CORE_ACCESS_DENIED"});
 let input,execute=false;try{input=await body(request);const keys=Object.keys(input).sort().join(",");
  execute=keys==="confirmation,digest,issuedAt,manifest,nonce,options";
  if(!execute&&keys!=="manifest,options")throw Error("IMPORT_BODY_INVALID");
 }catch{return json(400,{ok:false,code:"IMPORT_BODY_INVALID"});}
 // The existing private backup bucket must be explicitly bound before production execution.
 // Preview accepts only its isolated test bucket. No fallback to the production photo bucket.
 const bucket=mode==="preview"?env.SA_TEST_R2:env.SA_IMPORT_BACKUPS;
 const executionEnabled=env.SA_IMPORT_EXECUTE_ENABLED==="true"&&!!bucket&&
  (mode==="preview"?!env.SA_PHOTOS:!env.SA_TEST_R2&&!!env.SA_PHOTOS&&bucket!==env.SA_PHOTOS);
 if(execute&&!executionEnabled)return json(503,{ok:false,code:"IMPORT_EXECUTION_DISABLED"});
 let evidence;try{evidence=await loadImportEvidence(env.SA_DB,org);}catch{return json(503,{ok:false,code:"IMPORT_SNAPSHOT_UNCONFIRMED"});}
 const now=new Date(),issuedAt=execute?input.issuedAt:now.toISOString(),nonce=execute?input.nonce:crypto.randomUUID();
 let approval,review;
 try{
  review=reviewSourceManifest(input.manifest,evidence.state);
  if(review.errors.length)return json(409,{ok:false,code:"IMPORT_REVIEW_ERRORS",review});
  approval=await prepareImportApproval({manifest:input.manifest,options:input.options,evidence,org,actor,mode,issuedAt,nonce,today:overviewDate(now),now:now.toISOString()});
  if(execute)validateImportApproval(input,approval);
 }catch{return json(409,{ok:false,code:"IMPORT_PLAN_INVALID_OR_CHANGED"});}
 const plan=approval.plan,skipped=Object.create(null);for(const row of plan.skipped)skipped[row.reason]=(skipped[row.reason]||0)+1;
 if(!execute)return json(200,{ok:true,readOnly:true,executable:executionEnabled,organizationId:org,counts:plan.counts,skipped,review,issuedAt,nonce,digest:approval.digest});
 if(!plan.people.length&&!plan.addresses.length&&!plan.schedules.length)return json(409,{ok:false,code:"IMPORT_EMPTY"});
 let backup;try{backup=await verifyImportBackup(bucket,{org,mode,nonce,approval,evidence,issuedAt});}catch{return json(503,{ok:false,code:"IMPORT_BACKUP_UNVERIFIED"});}
 try{
  const auditId=nonce,sessionHash=await sha256(token);
  const batch=importBatch(plan,evidence.state,{org,actor,sessionHash,auditId,approvedDigest:approval.digest,backupVerified:true,now:now.toISOString(),rawPeople:evidence.raw.people,backupHash:backup.hash},CURRENT_ACCESS_SQL);
  const confirmed=confirmImportBatch(plan,await env.SA_DB.batch(batch.map(s=>env.SA_DB.prepare(s.sql).bind(...s.args))));
  if(confirmed.conflict)return json(409,{ok:false,code:"IMPORT_CONFLICT"});
  return json(200,{ok:true,readOnly:false,organizationId:org,auditId,counts:confirmed});
 }catch{return json(503,{ok:false,code:"IMPORT_WRITE_UNCONFIRMED",auditId:nonce});}
}
