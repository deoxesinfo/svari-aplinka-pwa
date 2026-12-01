import {dispatch} from "../../server/sa-v4-auth.ts";
import {json} from "../../server/sa-v3-access.ts";
import {CORE_MODULES,CORE_QUERIES,CORE_LIMIT,buildCoreSnapshot} from "./core-contract.mjs";
// Staged only. No public Pages Function until the original UI and write services are validated.
export async function readCoreWorkspace(ctx){
 if(ctx.request.method!=="GET")return json(405,{ok:false,code:"METHOD_NOT_ALLOWED"});
 const response=await dispatch(ctx,"access");
 if(response.status!==200)return response;
 const principal=await response.json();
 if(principal.ok!==true||principal.role!=="admin"||!["people","addresses","jobs","calendar"].every(k=>principal.permissions?.[k]==="edit")||typeof principal.organization?.id!=="string")return json(403,{ok:false,code:"CORE_ACCESS_DENIED"});
 try{
  const statements=CORE_MODULES.map(kind=>ctx.env.SA_DB.prepare(CORE_QUERIES[kind]).bind(principal.organization.id,CORE_LIMIT+1));
  const results=await ctx.env.SA_DB.batch(statements);
  return json(200,buildCoreSnapshot(results));
 }catch{return json(503,{ok:false,code:"CORE_DATA_UNAVAILABLE"});}
}
