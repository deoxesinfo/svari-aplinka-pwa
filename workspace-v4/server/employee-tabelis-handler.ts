import {dispatch} from "../../server/sa-v4-auth.ts";
import {json,cookieValue,sha256} from "../../server/sa-v3-access.ts";
import {CURRENT_ACCESS_SQL} from "../../server/sa-v3-current-access.ts";
import {sameOriginPost,configuredAuthOrigin} from "../../server/security/request-origin.ts";
import {approvedEmployeeInitialGrant} from "./route-permissions.mjs";
import {staffPreviewEnabled} from "./staff-preview-guard.ts";
import {tabelisReadQueries} from "./tabelis-source.mjs";
import {employeeTabelisAccess,validAttendanceMonth,validateAttendanceCommand,validateAttendanceBatch} from "../src/lib/employee-tabelis.mjs";
import {workDay} from "../src/lib/job-day-outcomes.mjs";
import {employeeReadQueries,employeePersonQuery,employeeLatestQuery,employeeWrite,employeeBatchWrite,employeeBatchLatestQuery,parseEmployee,employeeTabelisReadResult} from "./employee-tabelis-contract.mjs";
const fail=(s:number,code:string,limit?:{kind:string,observed:number,maximum:number})=>json(s,{ok:false,code,...(limit?{limit}:{})});
async function body(r:Request){if(r.headers.get("content-type")?.split(";")[0]!=="application/json"||!r.body)throw Error("INVALID");const rd=r.body.getReader(),buf=new Uint8Array(16384);let n=0;try{for(;;){const {done,value}=await rd.read();if(done)break;if(n+value.length>buf.length){await rd.cancel();throw Error("INVALID");}buf.set(value,n);n+=value.length;}}finally{rd.releaseLock()}return JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(buf.subarray(0,n)));}
export async function employeeTabelisHandler(ctx:any){
 const r=ctx.request,u=new URL(r.url);if(!["GET","POST"].includes(r.method)||!configuredAuthOrigin(r,ctx.env.SA_V4_ORIGIN)||r.method==="POST"&&!sameOriginPost(r))return fail(403,"ATTENDANCE_DENIED");
 const token=cookieValue(r);if(!token)return fail(401,"LOGIN_REQUIRED");const access=await dispatch({...ctx,request:new Request(r.url,{method:"GET",headers:{cookie:r.headers.get("cookie")||""}})},"access");if(access.status!==200)return access;
 const p=await access.json(),level=employeeTabelisAccess(p);if(p?.ok!==true||level==="none"||p.role!=="admin"&&!staffPreviewEnabled(ctx)||r.method==="POST"&&level!=="edit")return fail(403,"ATTENDANCE_DENIED");
 const today=workDay(),c={org:p.organization.id,actor:p.user.id,sessionHash:await sha256(token),accessSQL:CURRENT_ACCESS_SQL,initialEmployeeGrant:await approvedEmployeeInitialGrant(p.user.id)},db=ctx.env.SA_DB;let month:string,command:any;
 try{if(r.method==="GET"){if([...u.searchParams.keys()].join(",")!=="month")throw Error("INVALID");month=u.searchParams.get("month")??"";if(!validAttendanceMonth(month))throw Error("INVALID");}else{if(u.search)throw Error("INVALID");const raw=await body(r);command=Object.hasOwn(raw??{},"commands")?{commands:validateAttendanceBatch(raw,today)}:validateAttendanceCommand(raw,today);month=(command.commands?.[0]??command).day.slice(0,7);}}catch{return fail(400,"ATTENDANCE_INVALID")}
 const read=async(q:any)=>{const a=await db.prepare(q.sql).bind(...q.args).all();if(a.success!==true||!Array.isArray(a.results))throw Error("ATTENDANCE_UNCONFIRMED");return a.results;};
 try{const q=employeeReadQueries(c,month);if((await read(q.guard))[0]?.allowed!==1)return fail(403,"ATTENDANCE_DENIED");
  if(command?.commands){const commands=command.commands,rows=await read(employeePersonQuery(c,commands[0].personId));if(rows.length!==1)return fail(409,"ATTENDANCE_PERSON_CONFLICT");const person=parseEmployee(rows[0]),ids=commands.map(()=>crypto.randomUUID());const previous=await read(employeeBatchLatestQuery(c,commands)),byDay=new Map(previous.map((r:any)=>[r.day,r]));if(previous.length!==commands.length||commands.some((x:any)=>((byDay.get(x.day) as any)?.id??null)!==x.expectedId))return fail(409,"ATTENDANCE_CONFLICT");const now=new Date(Math.max(Date.now(),...previous.map((r:any)=>r.id?Date.parse(r.created_at)+1:0))).toISOString();let write;try{write=employeeBatchWrite(c,commands,person,ids,now,today)}catch{return fail(409,"ATTENDANCE_EMPLOYMENT_CONFLICT")}const result=await read(write);if(result.length!==ids.length||ids.some(id=>!result.some(x=>x.id===id)))return fail(409,"ATTENDANCE_CONFLICT");return json(200,{ok:true,id:ids[0],ids});}
  if(command){const rows=await read(employeePersonQuery(c,command.personId));if(rows.length!==1)return fail(409,"ATTENDANCE_PERSON_CONFLICT");const person=parseEmployee(rows[0]),previous=(await read(employeeLatestQuery(c,command)))[0]??null;if((previous?.id??null)!==command.expectedId)return fail(409,"ATTENDANCE_CONFLICT");const id=crypto.randomUUID(),now=new Date(Math.max(Date.now(),previous?Date.parse(previous.created_at)+1:0)).toISOString();let write;try{write=employeeWrite(c,command,person,id,now,today)}catch{return fail(409,"ATTENDANCE_EMPLOYMENT_CONFLICT")}const result=await read(write);if(result.length!==1||result[0].id!==id)return fail(409,"ATTENDANCE_CONFLICT");return json(200,{ok:true,id});}
  const jobQuery=tabelisReadQueries(month,c.org,c.actor,c.sessionHash,c.accessSQL,today,false,p.role!=="admin","view",true,c.initialEmployeeGrant).parts.find(x=>x.kind==="jobs");
  // Keep the existing independent authorized SELECT reads; reduce the projection, not the safety checks.
  const people=await read(q.people),events=await read(q.events),jobs=await read(jobQuery);
  if((await read(q.guard))[0]?.allowed!==1)return fail(403,"ATTENDANCE_DENIED");
  return json(200,employeeTabelisReadResult(month,today,{people,events,jobs}));
 }catch(e){if(e instanceof Error&&e.message==="ATTENDANCE_LIMIT")return fail(413,e.message,(e as Error&{limit?:{kind:string,observed:number,maximum:number}}).limit);return fail(503,"ATTENDANCE_UNCONFIRMED");}
}
