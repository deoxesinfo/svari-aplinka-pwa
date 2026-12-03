import {json} from "../../../server/sa-v3-access.ts";
import {corePreviewAllowed,coreProductionAllowed} from "../../../workspace-v4/server/core-preview-guard.ts";
import {schedulerAuthorized,runPagesTick} from "../../../workspace-v4/server/scheduler-bridge.mjs";
export async function onRequest(ctx){
 const mode=coreProductionAllowed(ctx.request,ctx.env)?"production":corePreviewAllowed(ctx.request,ctx.env)?"test":null;
 if(!mode||!await schedulerAuthorized(ctx.request,ctx.env,mode))return json(404,{ok:false,code:"NOT_FOUND"});
 try{const result=await runPagesTick(ctx.env,mode);return json(result.ok?200:503,result);}catch{return json(503,{ok:false,code:"TICK_UNCONFIRMED"});}
}
