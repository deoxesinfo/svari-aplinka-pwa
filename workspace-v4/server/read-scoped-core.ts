import {matchesCoreSession} from "../src/lib/core-session-fence.mjs";
import {dispatch} from "../../server/sa-v4-auth.ts";
import {json,cookieValue,sha256} from "../../server/sa-v3-access.ts";
import {CURRENT_ACCESS_SQL} from "../../server/sa-v3-current-access.ts";
import {rowOf} from "./core-contract.mjs";
import {overviewDate} from "./overview-contract.mjs";
import {scopeRequest,canScopedRead,scopedQuery,scopePage} from "./scoped-core-contract.mjs";
// Candidate: never registered until restricted UI and integration tests are validated.
export async function readScopedCore(ctx){
 if(ctx.request.method!=="GET")return json(405,{ok:false,code:"METHOD_NOT_ALLOWED"});
 const access=await dispatch(ctx,"access");
 if(access.status!==200)return access;
 const principal=await access.json();
 if(!matchesCoreSession(ctx.request,principal))return json(403,{ok:false,code:"CORE_SESSION_CHANGED"});
 let input;try{input=scopeRequest([...new URL(ctx.request.url).searchParams.entries()]);}catch{return json(400,{ok:false,code:"SCOPE_QUERY_INVALID"});}
 if(!canScopedRead(principal,input.kind,input.module))return json(403,{ok:false,code:"SCOPE_DENIED"});
 const token=cookieValue(ctx.request);if(!token)return json(401,{ok:false,code:"LOGIN_REQUIRED"});
 try{
  const today=overviewDate(),q=scopedQuery(principal,input,await sha256(token),CURRENT_ACCESS_SQL,today);
  const out=await ctx.env.SA_DB.prepare(q.sql).bind(...q.args).all();
  const result=scopePage(input,out,rowOf,today,principal);
  if(input.id!==null&&result.items.length===0)return json(404,{ok:false,code:"NOT_FOUND"});
  return json(200,result);
 }catch{return json(503,{ok:false,code:"SCOPE_UNCONFIRMED"});}
}
