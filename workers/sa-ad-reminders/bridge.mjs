import {workerTick} from "../../workspace-v4/server/scheduler-bridge.mjs";
export default {fetch(){return new Response("Not found",{status:404})},scheduled(_event,env,ctx){ctx.waitUntil(workerTick(env,fetch,code=>console.warn(code)).then(ok=>{if(!ok)console.warn("SA_SCHEDULER_TICK_UNCONFIRMED");}).catch(()=>console.warn("SA_SCHEDULER_TICK_UNCONFIRMED")));}};
