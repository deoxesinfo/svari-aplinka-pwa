import {runAdPush} from "../../workspace-v4/server/ad-push-scheduler.mjs";
export default {fetch(){return new Response("Not found",{status:404})},scheduled(_event,env,ctx){ctx.waitUntil(runAdPush(env));}};
