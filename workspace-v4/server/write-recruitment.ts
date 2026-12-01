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
 if(r.method!=="POST")return json(405,{ok:false,code:"METHOD_NOT_ALLOWED"});
 if(!configuredAuthOrigin(r,e.SA_V4_ORIGIN)||!sameOriginPost(r))return json(403,{ok:false,code:"ORIGIN_DENIED"});
 const token=cookieValue(r);if(!token)return json(401,{ok:false,code:"LOGIN_REQUIRED"});
 const access=await dispatch({...ctx,request:new Request(r.url,{method:"GET",headers:{cookie:r.headers.get("cookie")||""}})},"access");
 if(access.status!==200)return access;
 const p=await access.json();if(p.ok!==true||p.role!=="admin"||p.permissions?.people!=="edit"||typeof p.organization?.id!=="string"||typeof p.user?.id!=="string")return json(403,{ok:false,code:"LINK_ACCESS_DENIED"});
 let command;
 try{command=validateLinkCommand(await body(r));if(command.action==="create"){const u=new URL(command.data.url);if(u.protocol!=="https:"||u.username||u.password||!u.hostname)throw Error("LINK_URL_INVALID");command.data.url=u.href;}}catch{return json(400,{ok:false,code:"LINK_COMMAND_INVALID"});}
 const org=p.organization.id,actor=p.user.id,db=e.SA_DB,create=command.action==="create",id=create?crypto.randomUUID():command.id,log=crypto.randomUUID(),now=new Date().toISOString();
 try{
  const guard=create?"NOT EXISTS(SELECT 1 FROM sa_recruitment_links WHERE id=?)":"EXISTS(SELECT 1 FROM sa_recruitment_links WHERE organization_id=? AND id=?)";
  const a=db.prepare("INSERT INTO sa_activity_log(id,organization_id,actor_id,action,subject_type,subject_id,details_json) SELECT ?,?,?,?,'recruitment_link',?,'{}' WHERE "+auth+" AND "+guard).bind(log,org,actor,"recruitment."+command.action,id,await sha256(token),actor,org,...(create?[id]:[org,id]));
  const w=create?db.prepare("INSERT INTO sa_recruitment_links(id,organization_id,data_json,created_at) SELECT ?,?,?,? WHERE "+audit).bind(id,org,JSON.stringify(command.data),now,log,org,id):db.prepare("DELETE FROM sa_recruitment_links WHERE organization_id=? AND id=? AND "+audit).bind(org,id,log,org,id);
  const out=await db.batch([a,w]);
  if(!Array.isArray(out)||out.length!==2||out.some(x=>x.success!==true))throw Error("LINK_WRITE_UNCONFIRMED");
  const x=out[0].meta?.changes,y=out[1].meta?.changes;
  if(x===0&&y===0)return json(409,{ok:false,code:"LINK_CONFLICT"});
  if(x!==1||y!==1)throw Error("LINK_WRITE_UNCONFIRMED");
  return json(create?201:200,{ok:true,id,...(create?{item:{id,...command.data,createdAt:now}}:{})});
 }catch{return json(503,{ok:false,code:"LINK_WRITE_UNCONFIRMED"});}
}
