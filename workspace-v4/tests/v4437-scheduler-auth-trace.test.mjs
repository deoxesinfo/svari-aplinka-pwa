import test from "node:test";
import assert from "node:assert/strict";
import {schedulerBodyEmpty,schedulerAuthorizationStage,schedulerAuthorized,SCHEDULER_ORIGINS,SCHEDULER_PATH} from "../server/scheduler-bridge.mjs";
const secret="A".repeat(43),origin=SCHEDULER_ORIGINS.production,url=origin+SCHEDULER_PATH,env={SA_SCHEDULER_ENABLED:"true",SA_SCHEDULER_SHARED_SECRET:secret,SA_V4_ORIGIN:origin};
const request=(init={})=>new Request(url,{method:"POST",...init,headers:{authorization:"Bearer "+secret,...init.headers}});
test("stage diagnostics preserve exact existing guard without secrets",async()=>{const cases=[
 [request(),env,"production","SA_SCHEDULER_AUTH_OK"],
 [request({method:"GET"}),env,"production","SA_SCHEDULER_AUTH_ROUTE_DENIED"],
 [request({body:"payload"}),env,"production","SA_SCHEDULER_AUTH_BODY_DENIED"],
 [request({headers:{cookie:"x=y"}}),env,"production","SA_SCHEDULER_AUTH_BROWSER_DENIED"],
 [request(),{...env,SA_SCHEDULER_ENABLED:"false"},"production","SA_SCHEDULER_AUTH_ENV_DENIED"],
 [request(),{...env,SA_SCHEDULER_SHARED_SECRET:"invalid"},"production","SA_SCHEDULER_AUTH_SERVER_KEY_DENIED"],
 [request({headers:{authorization:"invalid"}}),env,"production","SA_SCHEDULER_AUTH_BEARER_DENIED"],
 [request({headers:{authorization:"Bearer "+"B".repeat(43)}}),env,"production","SA_SCHEDULER_AUTH_KEY_MISMATCH"]
 ];for(const [r,e,mode,expected] of cases){const stage=await schedulerAuthorizationStage(r,e,mode);assert.equal(stage,expected);if(!r.bodyUsed)assert.equal(await schedulerAuthorized(r,e,mode),expected==="SA_SCHEDULER_AUTH_OK");assert.equal(stage.includes(secret),false);}});

const streamRequest=(chunks,headers={})=>request({duplex:"half",body:new ReadableStream({start(controller){for(const chunk of chunks)controller.enqueue(chunk);controller.close();}}),headers});
test("Cloudflare zero-byte POST stream passes, nonempty and malformed length fail closed",async()=>{
 for(const r of [request({body:""}),streamRequest([]),streamRequest([new Uint8Array(0)]),streamRequest([],{"content-length":"0"})])assert.equal(await schedulerAuthorizationStage(r,env,"production"),"SA_SCHEDULER_AUTH_OK");
 for(const r of [request({body:" "}),streamRequest([new Uint8Array([0])],{"content-length":"0"}),streamRequest([],{"content-length":"1"}),streamRequest([],{"content-length":"00"}),streamRequest(Array.from({length:5},()=>new Uint8Array(0)))])assert.equal(await schedulerAuthorizationStage(r,env,"production"),"SA_SCHEDULER_AUTH_BODY_DENIED");
});
test("unauthorized body is not consumed and valid empty stream can only be used once",async()=>{
 const denied=streamRequest([new Uint8Array([1])],{authorization:"Bearer "+"B".repeat(43)});
 assert.equal(await schedulerAuthorizationStage(denied,env,"production"),"SA_SCHEDULER_AUTH_KEY_MISMATCH");assert.equal(denied.bodyUsed,false);
 const valid=streamRequest([]);assert.equal(await schedulerAuthorized(valid,env,"production"),true);assert.equal(await schedulerBodyEmpty(valid),false);
});
test("erroring and stalled request streams fail closed within bounded time",async()=>{
 const failed=request({duplex:"half",body:new ReadableStream({start(c){c.error(Error("synthetic"));}})});assert.equal(await schedulerBodyEmpty(failed),false);
 let canceled=false;const stalled=request({duplex:"half",body:new ReadableStream({cancel(){canceled=true;}})});assert.equal(await schedulerBodyEmpty(stalled),false);assert.equal(canceled,true);
});
