import {matchesCoreSession} from "../src/lib/core-session-fence.mjs";
import {dispatch} from "../../server/sa-v4-auth.ts";
import {json} from "../../server/sa-v3-access.ts";
import {pageRequest,collectionQuery,pageResponse} from "./core-page.mjs";
// Candidate endpoint. Exposed only after separate Preview approval.
export async function readCorePage(ctx){
 if(ctx.request.method!=="GET")return json(405,{ok:false,code:"METHOD_NOT_ALLOWED"});
 const access=await dispatch(ctx,"access");
 if(access.status!==200)return access;
 const principal=await access.json();
 if(!matchesCoreSession(ctx.request,principal))return json(403,{ok:false,code:"CORE_SESSION_CHANGED"});
 if(principal.ok!==true||principal.role!=="admin"||!["people","addresses","jobs","calendar"].every(k=>principal.permissions?.[k]==="edit")||typeof principal.organization?.id!=="string")return json(403,{ok:false,code:"CORE_ACCESS_DENIED"});
 let input;try{input=pageRequest([...new URL(ctx.request.url).searchParams.entries()]);}catch{return json(400,{ok:false,code:"PAGE_INVALID"});}
 try{const q=collectionQuery(input.kind,principal.organization.id,input.after),result=await ctx.env.SA_DB.prepare(q.sql).bind(...q.args).all();return json(200,pageResponse(input.kind,result,input.after));}
 catch{return json(503,{ok:false,code:"PAGE_UNCONFIRMED"});}
}
