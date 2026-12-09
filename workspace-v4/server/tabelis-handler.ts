import {dispatch} from "../../server/sa-v4-auth.ts";
import {json,cookieValue,sha256} from "../../server/sa-v3-access.ts";
import {CURRENT_ACCESS_SQL} from "../../server/sa-v3-current-access.ts";
import {sameOriginPost,configuredAuthOrigin} from "../../server/security/request-origin.ts";
import {monthDays} from "../src/lib/tabelis-report.mjs";
import {workDay} from "../src/lib/job-day-outcomes.mjs";
import {tabelisSourceQuery,parseTabelisSource,closeAllowed,closeTabelisStatement,closedQuery} from "./tabelis-source.mjs";
const fail=(s:number,code:string)=>json(s,{ok:false,code});
async function body(r:Request){if(r.headers.get("content-type")?.split(";")[0]!=="application/json"||!r.body)throw Error("INVALID");const rd=r.body.getReader(),buf=new Uint8Array(4096);let n=0;try{for(;;){const {done,value}=await rd.read();if(done)break;if(n+value.length>buf.length){await rd.cancel();throw Error("INVALID");}buf.set(value,n);n+=value.length;}}finally{rd.releaseLock();}return JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(buf.subarray(0,n)));}
export async function tabelisHandler(ctx:any){
 const r=ctx.request,u=new URL(r.url);if(!["GET","POST"].includes(r.method)||!configuredAuthOrigin(r,ctx.env.SA_V4_ORIGIN)||r.method==="POST"&&!sameOriginPost(r))return fail(403,"TABELIS_DENIED");
 const token=cookieValue(r);if(!token)return fail(401,"LOGIN_REQUIRED");
 const access=await dispatch({...ctx,request:new Request(r.url,{method:"GET",headers:{cookie:r.headers.get("cookie")||""}})},"access");if(access.status!==200)return access;
 const p=await access.json();if(p?.ok!==true||p.role!=="admin"||!["people","addresses","jobs","calendar"].every(k=>p.permissions?.[k]==="edit"))return fail(403,"TABELIS_DENIED");
 let month,c:any=null;try{if(r.method==="GET"){if([...u.searchParams.keys()].join(",")!=="month")throw Error("INVALID");month=u.searchParams.get("month");}else{if(u.search)throw Error("INVALID");c=await body(r);if(Object.keys(c).sort().join(",")!=="action,digest,month,previousId"||c.action!=="confirm"||!(/^[a-f0-9]{64}$/).test(c.digest)||c.previousId!==null&&typeof c.previousId!=="string")throw Error("INVALID");month=c.month;}monthDays(month);}catch{return fail(400,"TABELIS_INVALID");}
 const org=p.organization.id,actor=p.user.id,sessionHash=await sha256(token),db=ctx.env.SA_DB,today=workDay();
 try{
  const q=tabelisSourceQuery(month,org,actor,sessionHash,CURRENT_ACCESS_SQL),cq=closedQuery(org,month,actor,sessionHash,CURRENT_ACCESS_SQL);
  const [a,b]=await db.batch([db.prepare(q.sql).bind(...q.args),db.prepare(cq.sql).bind(...cq.args)]);
  if(a.success!==true||b.success!==true||a.results?.length!==1)return fail(403,"TABELIS_DENIED");
  const raw=a.results[0].source,source=parseTabelisSource(raw),digest=await sha256(raw),prior=b.results?.[0]??null;
  const old=prior?JSON.parse(prior.details_json):null;
  const eligible=closeAllowed(source,month,today);
  if(r.method==="GET")return json(200,{ok:true,month,today,source,digest,eligible,closed:old?{id:prior.id,confirmedAt:old.confirmedAt,digest:old.digest,source:old.source,changed:old.digest!==digest}:null});
  if(!eligible||c.digest!==digest||c.previousId!==(prior?.id??null)||old?.digest===digest)return fail(409,"TABELIS_CONFIRM_CONFLICT");
  const id=crypto.randomUUID(),now=new Date().toISOString(),write=closeTabelisStatement(q,{id,org,actor,month,source:raw,digest,now,previousId:prior?.id??null});
  const result=await db.prepare(write.sql).bind(...write.args).all();if(result.success!==true||result.results?.[0]?.id!==id)return fail(409,"TABELIS_CONFIRM_CONFLICT");
  return json(200,{ok:true,id,confirmedAt:now});
 }catch{return fail(503,"TABELIS_UNCONFIRMED");}
}
