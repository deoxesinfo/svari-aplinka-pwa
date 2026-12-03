import test from "node:test";
import assert from "node:assert/strict";
import {schedulerAuthorizationStage,schedulerAuthorized,SCHEDULER_ORIGINS,SCHEDULER_PATH} from "../server/scheduler-bridge.mjs";
const secret="A".repeat(43),origin=SCHEDULER_ORIGINS.production,url=origin+SCHEDULER_PATH,env={SA_SCHEDULER_ENABLED:"true",SA_SCHEDULER_SHARED_SECRET:secret,SA_V4_ORIGIN:origin};
const request=(init={})=>new Request(url,{method:"POST",...init,headers:{authorization:"Bearer "+secret,...init.headers}});
test("stage diagnostics preserve exact existing guard without secrets",async()=>{const cases=[
 [request(),env,"production","SA_SCHEDULER_AUTH_OK"],
 [request({method:"GET"}),env,"production","SA_SCHEDULER_AUTH_ROUTE_DENIED"],
 [request({body:""}),env,"production","SA_SCHEDULER_AUTH_BODY_DENIED"],
 [request({headers:{cookie:"x=y"}}),env,"production","SA_SCHEDULER_AUTH_BROWSER_DENIED"],
 [request(),{...env,SA_SCHEDULER_ENABLED:"false"},"production","SA_SCHEDULER_AUTH_ENV_DENIED"],
 [request(),{...env,SA_SCHEDULER_SHARED_SECRET:"invalid"},"production","SA_SCHEDULER_AUTH_SERVER_KEY_DENIED"],
 [request({headers:{authorization:"invalid"}}),env,"production","SA_SCHEDULER_AUTH_BEARER_DENIED"],
 [request({headers:{authorization:"Bearer "+"B".repeat(43)}}),env,"production","SA_SCHEDULER_AUTH_KEY_MISMATCH"]
 ];for(const [r,e,mode,expected] of cases){const stage=await schedulerAuthorizationStage(r,e,mode);assert.equal(stage,expected);assert.equal(await schedulerAuthorized(r,e,mode),expected==="SA_SCHEDULER_AUTH_OK");assert.equal(stage.includes(secret),false);}});
