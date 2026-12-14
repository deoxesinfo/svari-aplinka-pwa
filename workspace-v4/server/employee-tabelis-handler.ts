import {dispatch} from "../../server/sa-v4-auth.ts";
import {json,cookieValue,sha256} from "../../server/sa-v3-access.ts";
import {CURRENT_ACCESS_SQL} from "../../server/sa-v3-current-access.ts";
import {sameOriginPost,configuredAuthOrigin} from "../../server/security/request-origin.ts";
import {staffPreviewEnabled} from "./staff-preview-guard.ts";
import {tabelisReadQueries} from "./tabelis-source.mjs";
import {employeeTabelisAccess,validAttendanceMonth,validateAttendanceCommand} from "../src/lib/employee-tabelis.mjs";
import {workDay} from "../src/lib/job-day-outcomes.mjs";
import {employeeReadQueries,employeePersonQuery,employeeLatestQuery,employeeWrite,employeeEvent,parseEmployee} from "./employee-tabelis-contract.mjs";
const fail=(s:number,code:string)=>json(s,{ok:false,code});
async function body(r:Request){if(r.headers.get("content-type")?.split(";")[0]!=="application/json"||!r.body)throw Error("INVALID");const rd=r.body.getReader(),buf=new Uint8Array(2048);let n=0;try{for(;;){const {done,value}=await rd.read();if(done)break;if(n+value.length>buf.length){await rd.cancel();throw Error("INVALID");}buf.set(value,n);n+=value.length;}}finally{rd.releaseLock()}return JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(buf.subarray(0,n)));}
export async function employeeTabelisHandler(ctx:any){
 const r=ctx.request,u=new URL(r.url);if(!["GET","POST"].includes(r.method)||!configuredAuthOrigin(r,ctx.env.SA_V4_ORIGIN)||r.method==="POST"&&!sameOriginPost(r))return fail(403,"ATTENDANCE_DENIED");
 const token=cookieValue(r);if(!token)return fail(401,"LOGIN_REQUIRED");const access=await dispatch({...ctx,request:new Request(r.url,{method:"GET",headers:{cookie:r.headers.get("cookie")||""}})},"access");if(access.status!==200)return access;
 const p=await access.json(),level=employeeTabelisAccess(p);if(p?.ok!==true||level==="none"||p.role!=="admin"&&!staffPreviewEnabled(ctx)||r.method==="POST"&&level!=="edit")return fail(403,"ATTENDANCE_DENIED");
 const today=workDay(),c={org:p.organization.id,actor:p.user.id,sessionHash:await sha256(token),accessSQL:CURRENT_ACCESS_SQL},db=ctx.env.SA_DB;let month:string,command:any;
 try{if(r.method==="GET"){if([...u.searchParams.keys()].join(",")!=="month")throw Error("INVALID");month=u.searchParams.get("month")??"";if(!validAttendanceMonth(month))throw Error("INVALID");}else{if(u.search)throw Error("INVALID");command=validateAttendanceCommand(await body(r),today);month=command.day.slice(0,7);}}catch{return fail(400,"ATTENDANCE_INVALID")}
 const read=async(q:any)=>{const a=await db.prepare(q.sql).bind(...q.args).all();if(a.success!==true||!Array.isArray(a.results))throw Error("ATTENDANCE_UNCONFIRMED");return a.results;};
 try{const q=employeeReadQueries(c,month);if((await read(q.guard))[0]?.allowed!==1)return fail(403,"ATTENDANCE_DENIED");
  if(command){const rows=await read(employeePersonQuery(c,command.personId));if(rows.length!==1)return fail(409,"ATTENDANCE_PERSON_CONFLICT");const person=parseEmployee(rows[0]),previous=(await read(employeeLatestQuery(c,command)))[0]??null;if((previous?.id??null)!==command.expectedId)return fail(409,"ATTENDANCE_CONFLICT");const id=crypto.randomUUID(),now=new Date(Math.max(Date.now(),previous?Date.parse(previous.created_at)+1:0)).toISOString();let write;try{write=employeeWrite(c,command,person,id,now,today)}catch{return fail(409,"ATTENDANCE_EMPLOYMENT_CONFLICT")}const result=await read(write);if(result.length!==1||result[0].id!==id)return fail(409,"ATTENDANCE_CONFLICT");return json(200,{ok:true,id});}
  const jobQuery=tabelisReadQueries(month,c.org,c.actor,c.sessionHash,c.accessSQL,today,false,p.role!=="admin","view").parts.find(x=>x.kind==="jobs");
  const people=await read(q.people),events=await read(q.events),jobs=await read(jobQuery);if(people.length>2000||events.length>20000||jobs.length>5000)return fail(413,"ATTENDANCE_LIMIT");if((await read(q.guard))[0]?.allowed!==1)return fail(403,"ATTENDANCE_DENIED");
  const result={ok:true,month,today,people:people.map(parseEmployee),events:events.map(x=>employeeEvent(x,month)),jobs:jobs.map(x=>{const j=JSON.parse(x.item);return {id:j.id,status:j.status,completedAt:j.completedAt,deletedAt:j.deletedAt,removed:j.removed,assignedPersonId:j.assignedPersonId,retainedPersonId:j.retainedPersonId,tabelisCompletion:j.tabelisCompletion?{personId:j.tabelisCompletion.personId}:null,history:(j.history??[]).filter(h=>h.workAction==="transfer").map(h=>({workAction:h.workAction,workDay:h.workDay,at:h.at,fromPersonId:h.fromPersonId,personId:h.personId}))};})};if(new TextEncoder().encode(JSON.stringify(result)).length>1500000)return fail(413,"ATTENDANCE_LIMIT");return json(200,result);
 }catch{return fail(503,"ATTENDANCE_UNCONFIRMED");}
}
