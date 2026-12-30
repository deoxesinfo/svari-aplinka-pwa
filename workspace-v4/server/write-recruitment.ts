import {matchesCoreSession} from "../src/lib/core-session-fence.mjs";
import {dispatch} from "../../server/sa-v4-auth.ts";
import {json,cookieValue,sha256} from "../../server/sa-v3-access.ts";
import {CURRENT_ACCESS_SQL} from "../../server/sa-v3-current-access.ts";
import {configuredAuthOrigin,sameOriginPost} from "../../server/security/request-origin.ts";
import {validateLinkCommand} from "./recruitment-contract.mjs";
const auth="EXISTS(SELECT 1 FROM ("+CURRENT_ACCESS_SQL+") actor WHERE actor.userId=? AND actor.organizationId=? AND actor.role='admin')";
const audit="EXISTS(SELECT 1 FROM sa_activity_log WHERE id=? AND organization_id=? AND subject_type='recruitment_link' AND subject_id=?)";
async function body(r){
 if(r.headers.get("content-type")?.split(";")[0].trim().toLowerCase()!=="application/json"||!r.body)throw Error("LINK_COMMAND_INVALID");
 const reader=r.body.getReader(),buffer=new Uint8Array(16384);let n=0;
 try{for(;;){const {done,value}=await reader.read();if(done)break;if(n+value.length>buffer.length){await reader.cancel();throw Error("LINK_COMMAND_INVALID");}buffer.set(value,n);n+=value.length;}return JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(buffer.subarray(0,n)));}
 finally{reader.releaseLock();}
}
export async function writeRecruitment(ctx){
 const r=ctx.request,e=ctx.env;
 const u=new URL(r.url);if(!(r.method==="POST"&&!u.search||r.method==="GET"&&u.search==="?trash=1"))return json(405,{ok:false,code:"METHOD_NOT_ALLOWED"});
 if(!configuredAuthOrigin(r,e.SA_V4_ORIGIN)||r.method==="POST"&&!sameOriginPost(r))return json(403,{ok:false,code:"ORIGIN_DENIED"});
 const token=cookieValue(r);if(!token)return json(401,{ok:false,code:"LOGIN_REQUIRED"});
 const access=await dispatch({...ctx,request:new Request(r.url,{method:"GET",headers:{cookie:r.headers.get("cookie")||""}})},"access");
 if(access.status!==200)return access;
 const p=await access.json();
 if(!matchesCoreSession(r,p))return json(403,{ok:false,code:"CORE_SESSION_CHANGED"});if(p.ok!==true||p.role!=="admin"||p.permissions?.people!=="edit"||typeof p.organization?.id!=="string"||typeof p.user?.id!=="string")return json(403,{ok:false,code:"LINK_ACCESS_DENIED"});
 if(r.method==="GET"){
  try{const q=await e.SA_DB.prepare("SELECT id,json_extract(data_json,'$.title') AS title,json_extract(data_json,'$._trashedAt') AS trashedAt FROM sa_recruitment_links WHERE organization_id=? AND json_type(data_json,'$._trashedAt')='text' AND "+auth+" ORDER BY trashedAt DESC,id LIMIT 1001").bind(p.organization.id,await sha256(token),p.user.id,p.organization.id).all();if(q.success!==true||!Array.isArray(q.results)||q.results.length>1000)throw Error("LINK_READ_UNCONFIRMED");return json(200,{ok:true,organizationId:p.organization.id,items:q.results});}catch{return json(503,{ok:false,code:"LINK_READ_UNCONFIRMED"});}
 }
 let command;
 try{command=validateLinkCommand(await body(r));if(command.action==="create"){const u=new URL(command.data.url);if(u.protocol!=="https:"||u.username||u.password||!u.hostname)throw Error("LINK_URL_INVALID");command.data.url=u.href;}}catch{return json(400,{ok:false,code:"LINK_COMMAND_INVALID"});}
 const org=p.organization.id,actor=p.user.id,db=e.SA_DB,create=command.action==="create",id=create?crypto.randomUUID():command.id,log=crypto.randomUUID(),now=new Date().toISOString();
 try{
  const present="json_type(data_json,'$._trashedAt') IS NULL";
  const state=command.action==="rename"?present+" AND json_extract(data_json,'$.title')=?":command.action==="deactivate"?present+" AND json_type(data_json,'$._inactiveAt') IS NULL":command.action==="activate"?present+" AND json_type(data_json,'$._inactiveAt')='text'":["delete","deletePermanent"].includes(command.action)?present:"json_type(data_json,'$._trashedAt')='text'";
  const renameArgs=command.action==="rename"?[command.expectedTitle]:[];
  const guard=create?"NOT EXISTS(SELECT 1 FROM sa_recruitment_links WHERE id=?)":"EXISTS(SELECT 1 FROM sa_recruitment_links WHERE organization_id=? AND id=? AND "+state+")";
  const a=db.prepare("INSERT INTO sa_activity_log(id,organization_id,actor_id,action,subject_type,subject_id,details_json) SELECT ?,?,?,?,'recruitment_link',?,'{}' WHERE "+auth+" AND "+guard).bind(log,org,actor,"recruitment."+command.action,id,await sha256(token),actor,org,...(create?[id]:[org,id,...renameArgs]));
  const auditArgs=[log,org,id];
  const scoped="organization_id=? AND id=? AND "+state+" AND "+audit;
  let statements,wIndex;
  if(create){statements=[a,db.prepare("INSERT INTO sa_recruitment_links(id,organization_id,data_json,created_at) SELECT ?,?,?,? WHERE "+audit).bind(id,org,JSON.stringify(command.data),now,...auditArgs)];wIndex=1;}
  else if(command.action==="rename"){statements=[a,db.prepare("UPDATE sa_recruitment_links SET data_json=json_set(data_json,'$.title',?) WHERE "+scoped).bind(command.title,org,id,...renameArgs,...auditArgs)];wIndex=1;}
  else if(command.action==="deactivate"){
   // Record only previously enabled accounts; never create or transfer subscriptions.
   statements=[a,db.prepare("UPDATE sa_recruitment_links SET data_json=json_set(data_json,'$._inactiveAt',?,'$._inactiveEnabledUsers',json((SELECT json_group_array(user_id) FROM sa_ad_reminders WHERE organization_id=? AND link_id=? AND enabled=1))) WHERE "+scoped).bind(now,org,id,org,id,...auditArgs),db.prepare("UPDATE sa_ad_reminders SET enabled=0 WHERE organization_id=? AND link_id=? AND "+audit).bind(org,id,...auditArgs)];wIndex=1;
  }else if(command.action==="activate"){
   // Preserve history/last update. Overdue cycles resume from now, without a backlog burst.
   statements=[a,db.prepare("UPDATE sa_ad_reminders SET enabled=1,revision=revision+1,notified_at=NULL,updated_at=?,next_due_at=CASE WHEN next_due_at IS NOT NULL AND next_due_at<=? THEN strftime('%Y-%m-%dT%H:%M:%fZ',?, '+'||(interval_minutes+reserve_minutes)||' minutes') ELSE next_due_at END WHERE organization_id=? AND link_id=? AND enabled=0 AND user_id IN (SELECT j.value FROM sa_recruitment_links l JOIN json_each(l.data_json,'$._inactiveEnabledUsers') j WHERE l.organization_id=? AND l.id=? AND json_type(l.data_json,'$._inactiveAt')='text') AND "+audit).bind(now,now,now,org,id,org,id,...auditArgs),db.prepare("UPDATE sa_recruitment_links SET data_json=json_remove(data_json,'$._inactiveAt','$._inactiveEnabledUsers') WHERE "+scoped).bind(org,id,...auditArgs)];wIndex=2;
  }else if(command.action==="delete"){
   statements=[a,db.prepare("UPDATE sa_recruitment_links SET data_json=json_set(data_json,'$._trashedAt',?,'$._trashEnabledUsers',json((SELECT json_group_array(user_id) FROM sa_ad_reminders WHERE organization_id=? AND link_id=? AND enabled=1))) WHERE "+scoped).bind(now,org,id,org,id,...auditArgs),db.prepare("UPDATE sa_ad_reminders SET enabled=0 WHERE organization_id=? AND link_id=? AND "+audit).bind(org,id,...auditArgs)];wIndex=1;
  }else if(command.action==="restore"){
   statements=[a,db.prepare("UPDATE sa_ad_reminders SET enabled=1 WHERE organization_id=? AND link_id=? AND user_id IN (SELECT j.value FROM sa_recruitment_links l JOIN json_each(l.data_json,'$._trashEnabledUsers') j WHERE l.organization_id=? AND l.id=? AND json_type(l.data_json,'$._trashedAt')='text') AND "+audit).bind(org,id,org,id,...auditArgs),db.prepare("UPDATE sa_recruitment_links SET data_json=json_remove(data_json,'$._trashedAt','$._trashEnabledUsers') WHERE "+scoped).bind(org,id,...auditArgs)];wIndex=2;
  }else{statements=[a,db.prepare("DELETE FROM sa_recruitment_links WHERE "+scoped).bind(org,id,...auditArgs)];wIndex=1;}
  const out=await db.batch(statements);
  if(!Array.isArray(out)||out.length!==statements.length||out.some(x=>x.success!==true))throw Error("LINK_WRITE_UNCONFIRMED");
  const x=out[0].meta?.changes,y=out[wIndex].meta?.changes;
  if(x===0&&y===0)return json(409,{ok:false,code:"LINK_CONFLICT"});
  if(x!==1||y!==1)throw Error("LINK_WRITE_UNCONFIRMED");
  return json(create?201:200,{ok:true,id,...(create?{item:{id,...command.data,active:true,createdAt:now}}:command.action==="activate"||command.action==="deactivate"?{active:command.action==="activate"}:command.action==="rename"?{title:command.title}:{})});
 }catch{return json(503,{ok:false,code:"LINK_WRITE_UNCONFIRMED"});}
}
