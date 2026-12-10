import {dispatch} from "../../server/sa-v4-auth.ts";
import {json,cookieValue,sha256} from "../../server/sa-v3-access.ts";
import {CURRENT_ACCESS_SQL} from "../../server/sa-v3-current-access.ts";
import {historyQuery,historyEvent} from "./history-contract.mjs";
export async function readHistory(ctx:any){
 if(ctx.request.method!=="GET")return json(405,{ok:false,code:"METHOD_NOT_ALLOWED"});
 const token=cookieValue(ctx.request);if(!token)return json(401,{ok:false,code:"LOGIN_REQUIRED"});
 const access=await dispatch(ctx,"access");if(access.status!==200)return access;
 const p=await access.json();if(p?.ok!==true||!["admin","worker","manager"].includes(p.role)||!["view","edit"].includes(p.permissions?.history))return json(403,{ok:false,code:"HISTORY_ACCESS_DENIED"});
 let q;try{q=historyQuery([...new URL(ctx.request.url).searchParams.entries()],await sha256(token),CURRENT_ACCESS_SQL,p.role);}catch{return json(400,{ok:false,code:"HISTORY_QUERY_INVALID"});}
 try{const r=await ctx.env.SA_DB.prepare(q.sql).bind(...q.args).all();if(r.success!==true||!Array.isArray(r.results)||r.results.length>101)throw Error("HISTORY_INVALID");return json(200,{ok:true,events:r.results.slice(0,100).map(historyEvent),hasMore:r.results.length===101});}
 catch{return json(503,{ok:false,code:"HISTORY_UNCONFIRMED"});}
}
