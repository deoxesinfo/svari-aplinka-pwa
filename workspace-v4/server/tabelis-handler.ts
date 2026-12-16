import {historyCutoffsQuery,clearHistoryStatement} from "./tabelis-history-reset.mjs";
import {validPeriodCommand,sharedPeriodQuery,parseSharedPeriod,sharedPeriodStatement} from "./tabelis-shared-period.mjs";
import {effectiveRouteAccess} from "../src/lib/route-permissions.mjs";
import {staffPreviewEnabled} from "./staff-preview-guard.ts";
import {staircaseSchemaReady} from "./schedule-entrances-schema.mjs";
import {dispatch} from "../../server/sa-v4-auth.ts";
import {json,cookieValue,sha256} from "../../server/sa-v3-access.ts";
import {CURRENT_ACCESS_SQL} from "../../server/sa-v3-current-access.ts";
import {sameOriginPost,configuredAuthOrigin} from "../../server/security/request-origin.ts";
import {monthDays} from "../src/lib/tabelis-report.mjs";
import {validManualWorkCommand} from "../src/lib/tabelis-manual.mjs";
import {manualWorkStatement} from "./tabelis-manual.mjs";
import {workDay} from "../src/lib/job-day-outcomes.mjs";
import {tabelisSourceQuery,parseTabelisSource,closeAllowed,closeTabelisStatement,closedQuery,closedVersionsQuery,quantityVerification,quantityVerificationBatch,tabelisReadQueries,sourceFromCollections,identityVerification,identityVerificationBatch,tabelisSnapshotFits,tabelisLimit} from "./tabelis-source.mjs";
const fail=(s:number,code:string,limit?:{kind:string,observed:number,maximum:number})=>json(s,{ok:false,code,...(limit?{limit}:{})});
async function body(r:Request){if(r.headers.get("content-type")?.split(";")[0]!=="application/json"||!r.body)throw Error("INVALID");const rd=r.body.getReader(),buf=new Uint8Array(4096);let n=0;try{for(;;){const {done,value}=await rd.read();if(done)break;if(n+value.length>buf.length){await rd.cancel();throw Error("INVALID");}buf.set(value,n);n+=value.length;}}finally{rd.releaseLock();}return JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(buf.subarray(0,n)));}
export async function tabelisHandler(ctx:any){
 const r=ctx.request,u=new URL(r.url);if(!["GET","POST"].includes(r.method)||!configuredAuthOrigin(r,ctx.env.SA_V4_ORIGIN)||r.method==="POST"&&!sameOriginPost(r))return fail(403,"TABELIS_DENIED");
 const token=cookieValue(r);if(!token)return fail(401,"LOGIN_REQUIRED");
 const access=await dispatch({...ctx,request:new Request(r.url,{method:"GET",headers:{cookie:r.headers.get("cookie")||""}})},"access");if(access.status!==200)return access;
 const p=await access.json();const staff=p?.role!=="admin",level=effectiveRouteAccess(p,"tabelis");if(p?.ok!==true||staff&&(!staffPreviewEnabled(ctx)||level==="none"||r.method==="POST"&&level!=="edit")||!staff&&!["people","addresses","jobs","calendar"].every(k=>p.permissions?.[k]==="edit"))return fail(403,"TABELIS_DENIED");
 let month,c:any=null,version:string|null=null;try{if(r.method==="GET"){const keys=[...u.searchParams.keys()].sort().join(",");if(!["month","month,version"].includes(keys))throw Error("INVALID");month=u.searchParams.get("month");version=u.searchParams.get("version");if(version&&!/^[a-f0-9-]{36}$/.test(version))throw Error("INVALID");}else{if(u.search)throw Error("INVALID");c=await body(r);const keys=Object.keys(c).sort().join(",");if(c.action==="confirm"){if(keys!=="action,digest,month,previousId"||!(/^[a-f0-9]{64}$/).test(c.digest)||c.previousId!==null&&typeof c.previousId!=="string")throw Error("INVALID");}else if(c.action==="verifyQuantity"){if(keys!=="action,confirmed,expectedUpdatedAt,id,month,quantity,reason,target"||c.confirmed!==true||typeof c.id!=="string"||c.id.length>128||!Number.isFinite(Date.parse(c.expectedUpdatedAt)))throw Error("INVALID");}else if(c.action==="manualWork"){if(!validManualWorkCommand(c,workDay()))throw Error("INVALID");}else if(c.action==="setViewPeriod"){if(!validPeriodCommand(c,workDay()))throw Error("INVALID");}else if(c.action==="clearHistory"){if(keys!=="action,confirmed,month,personId"||c.confirmed!==true||typeof c.personId!=="string"||!c.personId||c.personId.length>128)throw Error("INVALID");}else if(c.action==="linkPerson"){if(keys!=="action,confirmed,expectedUpdatedAt,id,month,personId,reason,target"||c.confirmed!==true||typeof c.id!=="string"||c.id.length>128||typeof c.personId!=="string"||c.personId.length>128||!Number.isFinite(Date.parse(c.expectedUpdatedAt)))throw Error("INVALID");}else throw Error("INVALID");month=c.month;}monthDays(month);}catch{return fail(400,"TABELIS_INVALID");}
 const org=p.organization.id,actor=p.user.id,sessionHash=await sha256(token),db=ctx.env.SA_DB,today=workDay();
 let phase="READ";
 try{
  const stairSchema=await staircaseSchemaReady(db);
  const {guard,parts}=tabelisReadQueries(month,org,actor,sessionHash,CURRENT_ACCESS_SQL,today,stairSchema,staff,r.method==="POST"?"edit":"view",false,false,true);
  const read=async(q:any,stage:string)=>{phase=stage;const result=await db.prepare(q.sql).bind(...q.args).all();if(result?.success!==true||!Array.isArray(result.results))throw Error("TABELIS_UNCONFIRMED");return result;};
  const allowed=async()=>{const r=await read(guard,"ACCESS");return r.results.length===1&&r.results[0]?.allowed===1;};
  if(!await allowed())return fail(403,"TABELIS_DENIED");
  if(c?.action==="clearHistory"){if(staff)return fail(403,"TABELIS_DENIED");phase="WRITE";const q=clearHistoryStatement({org,actor,sessionHash,accessSQL:CURRENT_ACCESS_SQL,personId:c.personId,id:crypto.randomUUID(),now:new Date().toISOString()}),result=await db.prepare(q.sql).bind(...q.args).all();if(result?.success!==true||result.results?.length!==1)return fail(409,"TABELIS_HISTORY_CLEAR_CONFLICT");return json(200,{ok:true});}
  const periodContext={org,month,actor,sessionHash,accessSQL:CURRENT_ACCESS_SQL,staff};
  if(c?.action==="setViewPeriod"){
   if(!validPeriodCommand(c,today))return fail(400,"TABELIS_PERIOD_INVALID");
   const q=sharedPeriodQuery(periodContext),previous=(await read(q,"READ_PERIOD")).results[0]??null,current=parseSharedPeriod(previous,month,today);
   if(current.id!==c.previousId)return fail(409,"TABELIS_PERIOD_CONFLICT");
   if(current.start===c.start&&current.id!==null)return fail(409,"TABELIS_PERIOD_UNCHANGED");
   const id=crypto.randomUUID(),now=new Date(Math.max(Date.now(),previous?Date.parse(previous.created_at)+1:0)).toISOString(),write=sharedPeriodStatement({...periodContext,command:c,today,id,now});
   phase="WRITE_PERIOD";const result=await db.prepare(write.sql).bind(...write.args).all();
   if(result?.success!==true||result.results?.length!==1||result.results[0]?.id!==id)return fail(409,"TABELIS_PERIOD_CONFLICT");
   const actual=parseSharedPeriod((await read(q,"READ_PERIOD")).results[0]??null,month,today);
   if(actual.id!==id||actual.start!==c.start||!await allowed())return fail(409,"TABELIS_PERIOD_UNCONFIRMED");
   return json(200,{ok:true,period:actual});
  }
  // Preserve the established provider-safe plain SELECT reads and collection-specific failure diagnostics.
  const collections=[];
  for(const part of parts)collections.push(await read(part,"READ_"+part.kind.toUpperCase()));
  const b=await read(closedQuery(org,month,actor,sessionHash,CURRENT_ACCESS_SQL,null,staff),"READ_CLOSED"),versions=await read(closedVersionsQuery(org,month,actor,sessionHash,CURRENT_ACCESS_SQL,staff),"READ_VERSIONS"),selected=version?await read(closedQuery(org,month,actor,sessionHash,CURRENT_ACCESS_SQL,version,staff),"READ_VERSION"):b;
  if(!await allowed())return fail(403,"TABELIS_DENIED");
  if(versions.results?.length>100)throw tabelisLimit("versions",versions.results.length,100);
  if(version&&selected.results?.length!==1)return fail(404,"TABELIS_VERSION_NOT_FOUND");
  phase="SOURCE";const raw=sourceFromCollections(collections),source=parseTabelisSource(raw),digest=await sha256(raw),prior=b.results?.[0]??null;
  phase="REPORT";
  const old=prior?JSON.parse(prior.details_json):null;
  const snapshotFits=tabelisSnapshotFits(raw,source),eligible=snapshotFits&&closeAllowed(source,month,today);
  if(r.method==="GET"){const sharedPeriod=month===today.slice(0,7)&&!prior?parseSharedPeriod((await read(sharedPeriodQuery(periodContext),"READ_PERIOD")).results[0]??null,month,today):{id:null,start:null};if(!await allowed())return fail(403,"TABELIS_DENIED");const cutoffs=await read(historyCutoffsQuery(org,actor,sessionHash,CURRENT_ACCESS_SQL,staff),"READ_HISTORY");if(cutoffs.results.length>2000)throw tabelisLimit("historyCutoffs",cutoffs.results.length,2000);const historyCutoffs=Object.fromEntries(cutoffs.results.map((x:any)=>[x.personId,x.cutoff])),positions=Object.fromEntries(collections[1].results.map((x:any)=>[x.id,x.position]));const row=selected.results?.[0]??null,chosen=row?JSON.parse(row.details_json):null;return json(200,{ok:true,month,today,source,digest,eligible,snapshotFits,historyCutoffs,positions,sharedPeriod,latestId:prior?.id??null,versions:versions.results??[],closed:chosen?{id:row.id,reportVersion:chosen.reportVersion??1,confirmedAt:chosen.confirmedAt,asOf:chosen.asOf??workDay(chosen.confirmedAt),digest:chosen.digest,source:chosen.source,changed:old.digest!==digest}:null});}
  phase="WRITE";if(c.action==="manualWork"){
   const id=crypto.randomUUID();let q;try{q=manualWorkStatement(source,c,{org,actor,sessionHash,accessSQL:CURRENT_ACCESS_SQL,staff,today,id,now:new Date().toISOString()});}catch(e){return fail(409,e instanceof Error&&["TABELIS_MANUAL_AUTOMATIC","TABELIS_MANUAL_TARGET","TABELIS_MANUAL_CONFLICT"].includes(e.message)?e.message:"TABELIS_MANUAL_CONFLICT");}
   const result=await read(q,"WRITE_MANUAL");if(result.results.length!==1||result.results[0]?.id!==id)return fail(409,"TABELIS_MANUAL_CONFLICT");return json(200,{ok:true,id});
  }
  if(c.action==="linkPerson"){
   let plan;try{plan=identityVerification(source,c,month,today,new Date().toISOString(),actor)}catch{return fail(409,"TABELIS_LINK_CONFLICT")}
   const batch=identityVerificationBatch(plan,{org,actor,sessionHash,event:crypto.randomUUID(),accessSQL:CURRENT_ACCESS_SQL,staff}),result=await db.batch(batch.map(s=>db.prepare(s.sql).bind(...s.args)));
   if(result.length!==batch.length||result.some(s=>s.success!==true)||result[0].meta?.changes!==1||result[1].results?.[0]?.id!==c.id||plan.assign&&result[2].meta?.changes!==1)return fail(409,"TABELIS_LINK_CONFLICT");
   return json(200,{ok:true,id:c.id,updatedAt:plan.stamp});
  }
  if(c.action==="verifyQuantity"){
   let plan;try{plan=quantityVerification(source,c,month,today,new Date().toISOString(),actor)}catch{return fail(409,"TABELIS_VERIFY_CONFLICT")}
   const batch=quantityVerificationBatch(plan,{org,actor,sessionHash,event:crypto.randomUUID(),accessSQL:CURRENT_ACCESS_SQL,staff});
   const result=await db.batch(batch.map(s=>db.prepare(s.sql).bind(...s.args)));
   if(result.length!==2||result.some(s=>s.success!==true)||result[0].meta?.changes!==1||result[1].results?.[0]?.id!==c.id)return fail(409,"TABELIS_VERIFY_CONFLICT");
   return json(200,{ok:true,id:c.id,updatedAt:plan.stamp});
  }
  if(!snapshotFits)return fail(413,"TABELIS_SNAPSHOT_LIMIT");
   if(!eligible||c.digest!==digest||c.previousId!==(prior?.id??null)||old?.digest===digest)return fail(409,"TABELIS_CONFIRM_CONFLICT");
  const q=tabelisSourceQuery(month,org,actor,sessionHash,CURRENT_ACCESS_SQL,today,false,stairSchema,staff,true),id=crypto.randomUUID(),now=new Date(Math.max(Date.now(),prior?Date.parse(prior.created_at)+1:0)).toISOString(),write=closeTabelisStatement(q,{id,org,actor,month,source:raw,digest,now,previousId:prior?.id??null});
  const result=await db.prepare(write.sql).bind(...write.args).all();if(result.success!==true||result.results?.[0]?.id!==id)return fail(409,"TABELIS_CONFIRM_CONFLICT");
  return json(200,{ok:true,id,confirmedAt:now});
 }catch(e){if(e instanceof Error&&["TABELIS_LIMIT","TABELIS_SNAPSHOT_LIMIT"].includes(e.message))return fail(413,e.message,(e as Error&{limit?:{kind:string,observed:number,maximum:number}}).limit);return fail(phase==="ACCESS"?403:503,phase==="ACCESS"?"TABELIS_DENIED":"TABELIS_"+phase+"_UNCONFIRMED");}
}
