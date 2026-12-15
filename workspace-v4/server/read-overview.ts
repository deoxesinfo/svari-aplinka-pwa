import {matchesCoreSession} from "../src/lib/core-session-fence.mjs";
import {dispatch} from "../../server/sa-v4-auth.ts";
import {json} from "../../server/sa-v3-access.ts";
import {overviewDate,buildOverview,OVERVIEW_SQL} from "./overview-contract.mjs";
// Candidate endpoint. No active Pages route until separately approved workspace release.
export async function readOverview(ctx){
 if(ctx.request.method!=="GET")return json(405,{ok:false,code:"METHOD_NOT_ALLOWED"});
 const access=await dispatch(ctx,"access");
 if(access.status!==200)return access;
 const principal=await access.json();
 if(!matchesCoreSession(ctx.request,principal))return json(403,{ok:false,code:"CORE_SESSION_CHANGED"});
 if(principal.ok!==true||principal.role!=="admin"||principal.permissions?.overview!=="edit"||principal.permissions?.jobs!=="edit"||principal.permissions?.addresses!=="edit"||typeof principal.organization?.id!=="string")return json(403,{ok:false,code:"WORKSPACE_ACCESS_DENIED"});
 try{
  const date=overviewDate();
  const result=await ctx.env.SA_DB.prepare(OVERVIEW_SQL).bind(principal.organization.id,date,date,1001).all();
  return json(200,buildOverview(date,result.results));
 }catch{return json(503,{ok:false,code:"OVERVIEW_UNAVAILABLE"});}
}
