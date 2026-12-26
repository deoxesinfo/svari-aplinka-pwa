import {json,cookieValue,sha256} from "../../server/sa-v3-access.ts";
import {dispatch} from "../../server/sa-v4-auth.ts";
import {CURRENT_ACCESS_SQL} from "../../server/sa-v3-current-access.ts";
import {corePreviewAllowed,coreProductionAllowed} from "./core-preview-guard.ts";
import {staffReleaseEnabled} from "../src/lib/staff-release-contract.mjs";
export const STAFF_ELIGIBILITY_SQL="SELECT pa.person_id,json_extract(p.data_json,'$.positionTitle') AS position_title FROM ("+CURRENT_ACCESS_SQL+") x JOIN sa_person_accounts pa ON pa.organization_id=x.organizationId AND pa.user_id=x.userId JOIN sa_people p ON p.organization_id=pa.organization_id AND p.id=pa.person_id WHERE x.userId=? AND x.organizationId=? AND x.role=? AND x.role IN('worker','manager') AND p.deleted_at IS NULL AND p.status IN('aktyvus','atostogos') AND json_extract(p.data_json,'$.role')=CASE x.role WHEN 'worker' THEN 'darbuotojas' WHEN 'manager' THEN 'vadybininkas' END LIMIT 1";
export function staffPreviewEnabled(ctx){
 return staffReleaseEnabled(corePreviewAllowed(ctx.request,ctx.env),ctx.env?.SA_V4_STAFF_PREVIEW_ENABLED)||staffReleaseEnabled(coreProductionAllowed(ctx.request,ctx.env),ctx.env?.SA_V4_STAFF_PRODUCTION_ENABLED);
}
export async function staffEligibility(ctx){
 if(ctx.request.method!=="GET")return json(405,{ok:false,code:"METHOD_NOT_ALLOWED"});
 if(!staffPreviewEnabled(ctx))return json(403,{ok:false,code:"STAFF_PREVIEW_DISABLED"});
 const search=new URL(ctx.request.url).search,includeSession=search==="?session=1";
 if(search&&!includeSession)return json(400,{ok:false,code:"STAFF_QUERY_INVALID"});
 const access=await dispatch(ctx,"access");if(access.status!==200)return access;
 return staffEligibilityFromAccess(ctx,await access.json(),includeSession);
}
// Internal only: p must come from dispatch(access) for this same cookie and request.
// Never accept this object from a browser. The SQL below independently verifies live session/person/role.
export async function staffEligibilityFromAccess(ctx,p,includeSession=false){
 if(ctx.request.method!=="GET")return json(405,{ok:false,code:"METHOD_NOT_ALLOWED"});
 if(!staffPreviewEnabled(ctx))return json(403,{ok:false,code:"STAFF_PREVIEW_DISABLED"});
 if(new URL(ctx.request.url).search!==(includeSession?"?session=1":""))return json(400,{ok:false,code:"STAFF_QUERY_INVALID"});
 const token=cookieValue(ctx.request);
 if(p.ok!==true||!["worker","manager"].includes(p.role)||!token||typeof p.user?.id!=="string"||typeof p.organization?.id!=="string")return json(403,{ok:false,code:"STAFF_ACCESS_DENIED"});
 try{
  const result=await ctx.env.SA_DB.prepare(STAFF_ELIGIBILITY_SQL).bind(await sha256(token),p.user.id,p.organization.id,p.role).first();
  return result?.person_id?json(200,{ok:true,readOnly:true,role:p.role,personId:result.person_id,...(includeSession?{session:p}:{}),...(p.role==="manager"&&typeof result.position_title==="string"&&["direktorė","direktorius"].includes(result.position_title.trim().toLocaleLowerCase("lt"))?{director:true}:{})}):json(403,{ok:false,code:"STAFF_ACCESS_DENIED"});
 }catch{return json(503,{ok:false,code:"STAFF_ACCESS_UNCONFIRMED"});}
}
export function staffPreviewOnly(handler){
 return ctx=>staffPreviewEnabled(ctx)?handler(ctx):json(403,{ok:false,code:"STAFF_PREVIEW_DISABLED"});
}
