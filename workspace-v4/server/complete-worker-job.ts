import {dispatch} from "../../server/sa-v4-auth.ts";
import {json,cookieValue,sha256} from "../../server/sa-v3-access.ts";
import {CURRENT_ACCESS_SQL} from "../../server/sa-v3-current-access.ts";
import {sameOriginPost} from "../../server/security/request-origin.ts";
import {targetQuery} from "./media-write-sql.mjs";
import {completionCommand,completionPhotos,completionPlan,completionBatch,confirmCompletion} from "./worker-completion.mjs";
import {queueJobCompletion} from "./job-completion-push.mjs";
const fail=(s,c)=>json(s,{ok:false,code:c});
export async function completeWorkerJob(ctx){
 const r=ctx.request;if(r.method!=="POST"||new URL(r.url).search)return fail(405,"METHOD_NOT_ALLOWED");if(!sameOriginPost(r))return fail(403,"ORIGIN_DENIED");
 const token=cookieValue(r);if(!token)return fail(401,"LOGIN_REQUIRED");
 const access=await dispatch({...ctx,request:new Request(r.url,{headers:{cookie:r.headers.get("cookie")||""}})},"access");if(access.status!==200)return access;
 const a=await access.json();if(a?.ok!==true||!["worker","admin","manager"].includes(a.role)||a.permissions?.jobs!=="edit"||a.permissions?.photos!=="edit")return fail(403,"COMPLETE_DENIED");
 let c;try{
  if(r.headers.get("content-type")?.split(";")[0]!=="application/json"||!r.body)throw Error("INVALID");
  const rd=r.body.getReader(),buf=new Uint8Array(65536);let n=0;try{for(;;){const {done,value}=await rd.read();if(done)break;if(n+value.length>buf.length){await rd.cancel();throw Error("INVALID")}buf.set(value,n);n+=value.length;}}finally{rd.releaseLock();}
  c=completionCommand(JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(buf.subarray(0,n))));
 }catch{return fail(400,"COMPLETE_INVALID");}
 const s={role:a.role,org:a.organization.id,userId:a.user.id,sessionHash:await sha256(token),jobId:c.jobId,addressId:c.addressId},db=ctx.env.SA_DB;
 try{
  const tq=targetQuery(s,CURRENT_ACCESS_SQL),t=await db.prepare(tq.sql).bind(...tq.args).first();if(!t)return fail(404,"NOT_FOUND");
  const pq=completionPhotos(s),photos=await db.prepare(pq.sql).bind(...pq.args).all();if(photos.success!==true||!Array.isArray(photos.results))return fail(503,"COMPLETE_UNCONFIRMED");
  let p;try{p=completionPlan(s,c,t,photos.results,new Date().toISOString());}catch(e){const code=e instanceof Error?e.message:"COMPLETE_INVALID";return fail(409,/^(GPS_|JOB_|PHOTO_|COMPLETE_)[A-Z_]+$/.test(code)?code:"COMPLETE_INVALID");}
  const event=crypto.randomUUID();const b=completionBatch(s,p,event,CURRENT_ACCESS_SQL);
  const item=confirmCompletion(await db.batch(b.map(q=>db.prepare(q.sql).bind(...q.args))),p,s);
  if(item)queueJobCompletion(ctx,s.org,s.jobId,s.userId,event);
  return item?json(200,{ok:true,item}):fail(409,"COMPLETE_CONFLICT");
 }catch{return fail(503,"COMPLETE_UNCONFIRMED");}
}
