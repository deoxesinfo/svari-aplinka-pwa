import {dispatch} from "../../server/sa-v4-auth.ts";
import {json,cookieValue} from "../../server/sa-v3-access.ts";
import {sameOriginPost} from "../../server/security/request-origin.ts";
import {readJobs,updateJobs,writeJobs} from "./web-jobs.mjs";
const fail=(s,c)=>json(s,{ok:false,code:c});
async function body(r){if(r.headers.get("content-type")?.split(";")[0].trim()!=="application/json"||!r.body)throw Error("INVALID");const reader=r.body.getReader(),buffer=new Uint8Array(8192);let n=0;try{for(;;){const {done,value}=await reader.read();if(done)break;if(n+value.length>buffer.length){await reader.cancel();throw Error("INVALID")}buffer.set(value,n);n+=value.length;}return JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(buffer.subarray(0,n)));}finally{reader.releaseLock();}}
export async function webJobManagement(ctx){
 const r=ctx.request,e=ctx.env;
 const search=new URL(r.url).search; if(!["GET","POST"].includes(r.method)||(search&&!(r.method==="GET"&&/^\?fresh=\d+-[a-z0-9]+$/.test(search))))return fail(405,"METHOD_NOT_ALLOWED");
 if(r.method==="POST"&&!sameOriginPost(r))return fail(403,"ORIGIN_DENIED");
 if(!cookieValue(r))return fail(401,"LOGIN_REQUIRED");
 const access=await dispatch({...ctx,request:new Request(r.url,{method:"GET",headers:{cookie:r.headers.get("cookie")||""}})},"access");
 if(access.status!==200)return access;
 const p=await access.json();
 if(p?.ok!==true||p.role!=="admin"||p.permissions?.people!=="edit"||!e.SA_WEB_JOBS_ORG_ID||p.organization?.id!==e.SA_WEB_JOBS_ORG_ID)return fail(403,"ACCESS_DENIED");
 try{
 const old=await readJobs(e.WEB_JOBS_DB);
 if(r.method==="GET")return json(200,{ok:true,...old});
 const next=updateJobs(old,await body(r));
 return json(200,{ok:true,...await writeJobs(e.WEB_JOBS_DB,old,next)});
 }catch(err){const c=err instanceof Error?err.message:"UNAVAILABLE";return c==="CONFLICT"?fail(409,c):["INVALID","INVALID_JOB","INVALID_SALARY"].includes(c)?fail(400,c):fail(503,"UNAVAILABLE");}
}
