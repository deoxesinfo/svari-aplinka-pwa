import test from "node:test";import assert from "node:assert/strict";
import {queueMessagePush} from "../server/message-push.mjs";
import {base64url} from "../server/web-push.mjs";
const org="10000000-0000-4000-8000-000000000001",id="10000000-0000-4000-8000-000000000002";
const config={SA_PUSH_ENABLED:"true",SA_PUSH_VAPID_PUBLIC_KEY:base64url(Uint8Array.from({length:65},(_,i)=>i===0?4:1)),SA_PUSH_VAPID_PRIVATE_JWK:"fixture-only",SA_PUSH_VAPID_SUBJECT:"https://example.invalid"};
// Model the D1 batch contract here; real SQL/trigger enforcement is exercised in v4516.
function queueBinding(write){
 const prepared=new WeakMap();
 return {
  prepare(sql){return {bind(...args){const s={};prepared.set(s,{sql,args});return s;}};},
  async batch(statements){
   assert.equal(statements.length,3);
   const [start,job,end]=statements.map(s=>prepared.get(s));
   assert.equal(start.sql,"INSERT INTO sa_mailbox_fence_permit(id,epoch) VALUES(1,?)");
   assert.deepEqual(start.args,["sa-mailbox-0012-v1"]);
   assert.equal(end.sql,"DELETE FROM sa_mailbox_fence_permit WHERE id=1 AND epoch=?");
   assert.deepEqual(end.args,["sa-mailbox-0012-v1"]);
   assert.match(job.sql,/INSERT OR IGNORE INTO sa_push_outbox/);
   const r=await write(job.sql,job.args);
   const permit={success:true,meta:{changes:1}};
   return [permit,r,permit];
  }
 };
}
test("queue persists before waitUntil and reply dispatch preserves scope",async()=>{const order=[];let task;const db=queueBinding(async(sql,args)=>{assert.match(sql,/INSERT OR IGNORE INTO sa_push_outbox/);assert.equal(args.at(-1),id);order.push("persisted");return {success:true,meta:{changes:1}}});const ctx={env:{...config,SA_DB:db},waitUntil(p){assert.equal(this,ctx);order.push("waitUntil");task=p}};const result=await queueMessagePush(ctx,org,id,true,{dispatch:async(d,c,scope)=>{assert.equal(d,db);assert.deepEqual(scope,{org,receipt:id});order.push("dispatch")}});await task;assert.deepEqual(result,{queued:true,code:"PUSH_QUEUED"});assert.deepEqual(order,["persisted","waitUntil","dispatch"]);});
test("missing waitUntil keeps durable queue; failed queue does not dispatch",async()=>{let writes=0;const db=queueBinding(async()=>{writes++;return {success:true,meta:{changes:1}}});assert.deepEqual(await queueMessagePush({env:{...config,SA_DB:db}},org,id),{queued:true,code:"PUSH_WAITUNTIL_UNAVAILABLE"});assert.equal(writes,1);const bad=queueBinding(async()=>({success:false}));assert.deepEqual(await queueMessagePush({env:{...config,SA_DB:bad},waitUntil(){assert.fail("must not dispatch")}},org,id),{queued:false,code:"PUSH_QUEUE_FAILED"});});
test("zero newly inserted events do not claim a new delivery",async()=>{const db=queueBinding(async()=>({success:true,meta:{changes:0}}));assert.deepEqual(await queueMessagePush({env:{...config,SA_DB:db},waitUntil(){assert.fail("no event")}},org,id),{queued:false,code:"PUSH_NO_NEW_EVENT"});});
