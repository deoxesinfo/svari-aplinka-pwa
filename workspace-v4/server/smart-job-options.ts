import {dispatch} from "../../server/sa-v4-auth.ts";
import {json,cookieValue,sha256} from "../../server/sa-v3-access.ts";
import {CURRENT_ACCESS_SQL} from "../../server/sa-v3-current-access.ts";
import {sameOriginPost,configuredAuthOrigin} from "../../server/security/request-origin.ts";
import {applicationScheduleEdit,applicationJobAction} from "../src/lib/application-access.mjs";
import {normalizePreferences,normalizeTag,PUSH_CATEGORIES} from "../src/lib/smart-job-options.mjs";
const fail=(s,c)=>json(s,{ok:false,code:c});
export async function smartJobOptions(ctx){
 const r=ctx.request,e=ctx.env;if(!["GET","POST"].includes(r.method)||new URL(r.url).search)return fail(405,"METHOD_NOT_ALLOWED");
 if(r.method==="POST"&&(!sameOriginPost(r)||!configuredAuthOrigin(r,e.SA_V4_ORIGIN)))return fail(403,"ORIGIN_DENIED");
 const token=cookieValue(r);if(!token)return fail(401,"LOGIN_REQUIRED");
 const access=await dispatch({...ctx,request:new Request(r.url,{method:"GET",headers:{cookie:r.headers.get("cookie")||""}})},"access");if(access.status!==200)return access;
 const a=await access.json();if(a?.ok!==true||!a.organization?.id||!a.user?.id)return fail(403,"ACCESS_DENIED");
 const db=e.SA_DB,org=a.organization.id,user=a.user.id,hash=await sha256(token),canTag=applicationScheduleEdit(a)||applicationJobAction(a,"create");
 const guard="EXISTS(SELECT 1 FROM ("+CURRENT_ACCESS_SQL+") a WHERE a.organizationId=? AND a.userId=?)";
 try{
  if(r.method==="POST"){
   if(r.headers.get("content-type")?.split(";")[0]!=="application/json")return fail(400,"INVALID");
   const text=await r.text();if(text.length>2048)return fail(400,"INVALID");const c=JSON.parse(text),now=new Date().toISOString();
   if(c.action==="push"&&(c.key==="enabled"||Object.hasOwn(PUSH_CATEGORIES,c.key))&&typeof c.value==="boolean"){
    const result=await db.prepare("INSERT INTO sa_activity_log(id,organization_id,actor_id,action,subject_type,subject_id,details_json,created_at) SELECT ?,?,?,'push.preference','push_preference',?,?,? WHERE "+guard).bind(crypto.randomUUID(),org,user,c.key,JSON.stringify({value:c.value}),now,hash,org,user).run();
    if(result.success!==true||result.meta?.changes!==1)return fail(409,"UNCONFIRMED");
   }else if(canTag&&["addTag","removeTag"].includes(c.action)){
    const tag=normalizeTag(c.label);const result=c.action==="addTag"?await db.prepare("INSERT INTO sa_custom_job_tags(organization_id,tag_key,label,created_at) SELECT ?,?,?,? WHERE "+guard+" ON CONFLICT(organization_id,tag_key) DO NOTHING").bind(org,tag.key,tag.label,now,hash,org,user).run():await db.prepare("DELETE FROM sa_custom_job_tags WHERE organization_id=? AND tag_key=? AND "+guard).bind(org,tag.key,hash,org,user).run();
    if(result.success!==true)return fail(409,"UNCONFIRMED");
   }else return fail(400,"INVALID");
  }
  const prefs=await db.prepare("SELECT subject_id,json_extract(details_json,'$.value') AS value FROM sa_activity_log l WHERE organization_id=? AND actor_id=? AND subject_type='push_preference' AND action='push.preference' AND "+guard+" AND NOT EXISTS(SELECT 1 FROM sa_activity_log n WHERE n.organization_id=l.organization_id AND n.actor_id=l.actor_id AND n.subject_type=l.subject_type AND n.action=l.action AND n.subject_id=l.subject_id AND (n.created_at>l.created_at OR n.created_at=l.created_at AND n.id>l.id))").bind(org,user,hash,org,user).all();if(prefs.success!==true)return fail(503,"UNCONFIRMED");const values=Object.fromEntries(prefs.results.map(t=>[t.subject_id,t.value!==0]));
  const tags=canTag?await db.prepare("SELECT label FROM sa_custom_job_tags WHERE organization_id=? AND "+guard+" ORDER BY label COLLATE NOCASE LIMIT 500").bind(org,hash,org,user).all():{success:true,results:[]};
  if(tags.success!==true)return fail(503,"UNCONFIRMED");
  return json(200,{ok:true,preferences:normalizePreferences({enabled:values.enabled,categories:values}),tags:tags.results.map(t=>t.label)});
 }catch{return fail(503,"SMART_OPTIONS_UNCONFIRMED")}
}
