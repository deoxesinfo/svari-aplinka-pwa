import {json} from "../../../server/sa-v3-access.ts";
import {corePreviewAllowed,coreProductionAllowed} from "../../../workspace-v4/server/core-preview-guard.ts";
import {schedulerAuthorizationStage,runPagesTick} from "../../../workspace-v4/server/scheduler-bridge.mjs";
export async function onRequest(ctx){
 const mode=coreProductionAllowed(ctx.request,ctx.env)?"production":corePreviewAllowed(ctx.request,ctx.env)?"test":null;
 // Only emit a finite stage code for a scheduler-shaped request. Never log headers, bodies, keys or identities.
 const request=ctx.request,url=new URL(request.url),header=request.headers.get("authorization")??"";
 const trace=request.method==="POST"&&url.pathname==="/api/internal/push-tick"&&!url.search&&(/^Bearer [A-Za-z0-9_-]{43}$/.test(header)||!request.headers.has("origin")&&!request.headers.has("cookie"));
 const stage=mode?await schedulerAuthorizationStage(request,ctx.env,mode):"SA_SCHEDULER_AUTH_CORE_DENIED";
 if(trace)console.info(stage);
 if(stage!=="SA_SCHEDULER_AUTH_OK")return json(404,{ok:false,code:"NOT_FOUND"});
 try{const result=await runPagesTick(ctx.env,mode);return json(result.ok?200:503,result);}catch{return json(503,{ok:false,code:"TICK_UNCONFIRMED"});}
}
