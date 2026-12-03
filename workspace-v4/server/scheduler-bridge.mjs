import {pushConfig} from "./push-common.mjs";
import {blockedRedirect,networkFailure} from "./push-network.mjs";
import {dispatchMessagePush} from "./message-push.mjs";
import {runAdPush} from "./ad-push-scheduler.mjs";
export const SCHEDULER_ORIGINS=Object.freeze({test:"https://feat-sa-v4-photo-ui.svari-aplinka-pwa.pages.dev",production:"https://svari-aplinka-pwa.pages.dev"});
export const SCHEDULER_PATH="/api/internal/push-tick";
const key=v=>typeof v==="string"&&/^[A-Za-z0-9_-]{43}$/.test(v);
// Finite internal evidence only; never return it in a public HTTP response.
export async function schedulerAuthorizationStage(request,env,mode){
 const origin=SCHEDULER_ORIGINS[mode],url=new URL(request.url);
 if(!origin||url.origin!==origin||url.pathname!==SCHEDULER_PATH||url.search||request.method!=="POST")return "SA_SCHEDULER_AUTH_ROUTE_DENIED";
 if(request.body!==null)return "SA_SCHEDULER_AUTH_BODY_DENIED";
 if(request.headers.has("origin")||request.headers.has("cookie"))return "SA_SCHEDULER_AUTH_BROWSER_DENIED";
 if(env.SA_V4_ORIGIN!==origin||env.SA_SCHEDULER_ENABLED!=="true")return "SA_SCHEDULER_AUTH_ENV_DENIED";
 if(!key(env.SA_SCHEDULER_SHARED_SECRET))return "SA_SCHEDULER_AUTH_SERVER_KEY_DENIED";
 const a=request.headers.get("authorization")??"";
 if(!a.startsWith("Bearer ")||!key(a.slice(7)))return "SA_SCHEDULER_AUTH_BEARER_DENIED";
 const hash=async s=>new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s)));
 const [x,y]=await Promise.all([hash(a.slice(7)),hash(env.SA_SCHEDULER_SHARED_SECRET)]);let diff=0;for(let i=0;i<x.length;i++)diff|=x[i]^y[i];
 return diff===0?"SA_SCHEDULER_AUTH_OK":"SA_SCHEDULER_AUTH_KEY_MISMATCH";
}
export async function schedulerAuthorized(request,env,mode){
 return (await schedulerAuthorizationStage(request,env,mode))==="SA_SCHEDULER_AUTH_OK";
}
export async function runPagesTick(env,mode,{message=dispatchMessagePush,ads=runAdPush}={}){
 const config=pushConfig(env);if(!config||!env.SA_DB||!SCHEDULER_ORIGINS[mode]||mode==="test"&&env.SA_PHOTOS||mode==="production"&&env.SA_TEST_R2)return {ok:false,code:"SCHEDULER_NOT_READY"};
 let messages=null,ad=null;const codes=[];
 try{messages=await message(env.SA_DB,config,{limit:2});}catch{codes.push("SCHEDULER_MESSAGE_STAGE_UNCONFIRMED");}
 try{const row=await env.SA_DB.prepare("SELECT version FROM sa_schema_versions WHERE version='0010'").first();if(row?.version!=="0010")codes.push("SCHEDULER_REMINDER_SCHEMA_NOT_READY");else{ad=await ads({...env,SA_REMINDER_MODE:mode,SA_REMINDERS_TEST_DB:mode==="test"?env.SA_DB:undefined,SA_REMINDERS_PROD_DB:mode==="production"?env.SA_DB:undefined});if(ad?.enabled!==true)codes.push("SCHEDULER_REMINDER_STAGE_DISABLED");}}catch{codes.push("SCHEDULER_REMINDER_STAGE_UNCONFIRMED");}
 return {ok:codes.length===0,messages,ads:ad,...(codes.length?{codes}:{})};
}
export async function workerTick(env,send=fetch,report=()=>{}){
 const origin=SCHEDULER_ORIGINS[env.SA_REMINDER_MODE];if(!origin||!key(env.SA_SCHEDULER_SHARED_SECRET)||env.SA_SCHEDULER_ENABLED!=="true")return false;
 try{const r=await send(origin+SCHEDULER_PATH,{method:"POST",redirect:"manual",headers:{authorization:"Bearer "+env.SA_SCHEDULER_SHARED_SECRET}});
 if(blockedRedirect(r)){report("SCHEDULER_REDIRECT_BLOCKED");return false;}
 if(r.ok!==true){report(Number.isInteger(r.status)&&r.status>=100&&r.status<=599?"SCHEDULER_HTTP_"+r.status:"SCHEDULER_UNCONFIRMED");return false;}return true;
 }catch(e){report("SCHEDULER_"+networkFailure(e));return false;}
}
