import {dispatch} from "../../server/sa-v4-auth.ts";
import {json,cookieValue,sha256} from "../../server/sa-v3-access.ts";
import {sameOriginPost,configuredAuthOrigin} from "../../server/security/request-origin.ts";
import {CURRENT_ACCESS_SQL} from "../../server/sa-v3-current-access.ts";
import {scopedEditCommand,scopedEditBatch} from "./scoped-edit-contract.mjs";
import {scopePage} from "./scoped-core-contract.mjs";
import {rowOf} from "./core-contract.mjs";
import {overviewDate} from "./overview-contract.mjs";
const fail=(s:number,code:string)=>json(s,{ok:false,code});
async function command(r:Request){
 if(r.headers.get("content-type")?.split(";")[0].trim()!=="application/json"||!r.body)throw Error("SCOPED_EDIT_INVALID");
 const reader=r.body.getReader(),buffer=new Uint8Array(32768);let n=0;
 try{for(;;){const {done,value}=await reader.read();if(done)break;if(n+value.length>buffer.length){await reader.cancel();throw Error("SCOPED_EDIT_INVALID");}buffer.set(value,n);n+=value.length;}}finally{reader.releaseLock();}
 return scopedEditCommand(JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(buffer.subarray(0,n))));
}
export async function writeScopedCore(ctx:any){
 const r=ctx.request;if(r.method!=="POST")return fail(405,"METHOD_NOT_ALLOWED");
 if(new URL(r.url).search||!configuredAuthOrigin(r,ctx.env.SA_V4_ORIGIN)||!sameOriginPost(r))return fail(403,"ORIGIN_DENIED");
 const token=cookieValue(r);if(!token)return fail(401,"LOGIN_REQUIRED");
 const access=await dispatch({...ctx,request:new Request(r.url,{headers:{cookie:r.headers.get("cookie")||""}})},"access");if(access.status!==200)return access;
 const p=await access.json();if(p?.ok!==true||!["worker","manager"].includes(p.role))return fail(403,"SCOPED_EDIT_DENIED");
 let c;try{c=await command(r);}catch{return fail(400,"SCOPED_EDIT_INVALID");}
 if(p.permissions?.[c.module]!=="edit")return fail(403,"SCOPED_EDIT_DENIED");
 try{
  const today=overviewDate(),plan=scopedEditBatch(p,c,await sha256(token),CURRENT_ACCESS_SQL,crypto.randomUUID(),new Date().toISOString(),today);
  const out=await ctx.env.SA_DB.batch(plan.statements.map(s=>ctx.env.SA_DB.prepare(s.sql).bind(...s.args)));
  if(!Array.isArray(out)||out.length!==3||out.some(r=>r.success!==true))return fail(503,"SCOPED_EDIT_UNCONFIRMED");
  if(out[0].meta?.changes===0&&out[1].meta?.changes===0)return fail(409,"SCOPED_EDIT_CONFLICT");
  if(out[0].meta?.changes!==1||out[1].meta?.changes!==1)return fail(503,"SCOPED_EDIT_UNCONFIRMED");
  const page=scopePage({kind:c.kind,module:c.module,after:null,id:c.id},out[2],rowOf,today,p);
  if(page.items.length!==1||page.items[0].updatedAt!==plan.stamp||page.items[0][c.field]!==c.value)return fail(503,"SCOPED_EDIT_UNCONFIRMED");
  return json(200,{ok:true,item:page.items[0]});
 }catch{return fail(503,"SCOPED_EDIT_UNCONFIRMED");}
}
