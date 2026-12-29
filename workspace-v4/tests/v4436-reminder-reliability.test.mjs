import test from "node:test";import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";import {readFileSync,readdirSync} from "node:fs";
import {reminderDeliveryState,shouldRefreshReminderDelivery} from "../src/lib/reminder-delivery-state.mjs";
import {runPagesTick} from "../server/scheduler-bridge.mjs";
import {runAdPush} from "../server/ad-push-scheduler.mjs";
import {base64url} from "../server/web-push.mjs";
const now=Date.parse("2026-12-03T16:45:00Z"),row={enabled:1,nextDue:new Date(now).toISOString(),accepted:0,failed:0,processing:0};
const ready={pushConfigured:true,schedulerConfigured:true,eligibleDevices:1};
test("distinguish due grace, no eligible device, disabled stage, acceptance and stale unconfirmed",()=>{assert.equal(reminderDeliveryState(row,ready,now-1),"");assert.equal(reminderDeliveryState(row,ready,now),"REMINDER_AWAITING_SCHEDULER");assert.equal(reminderDeliveryState(row,ready,now+120000),"REMINDER_DUE_UNCONFIRMED");assert.equal(reminderDeliveryState(row,{...ready,eligibleDevices:0},now),"REMINDER_NO_ELIGIBLE_DEVICE");assert.equal(reminderDeliveryState(row,{...ready,schedulerConfigured:false},now),"REMINDER_SCHEDULER_NOT_CONFIGURED");assert.equal(reminderDeliveryState({...row,accepted:1},ready,now),"REMINDER_PUSH_ACCEPTED");assert.equal(reminderDeliveryState({...row,failed:1},ready,now),"REMINDER_PUSH_FAILED");});
test("bounded due-window polling, stops at terminal status and after five minutes",()=>{assert.equal(shouldRefreshReminderDelivery([row],now-1),false);assert.equal(shouldRefreshReminderDelivery([row],now),true);assert.equal(shouldRefreshReminderDelivery([row],now+300001),false);for(const r of [{...row,enabled:0},{...row,accepted:1},{...row,failed:1}])assert.equal(shouldRefreshReminderDelivery([r],now),false);});
const config={SA_PUSH_ENABLED:"true",SA_PUSH_VAPID_PUBLIC_KEY:base64url(Uint8Array.from({length:65},(_,i)=>i===0?4:1)),SA_PUSH_VAPID_PRIVATE_JWK:"fixture-only",SA_PUSH_VAPID_SUBJECT:"https://example.invalid"};
test("Pages tick distinguishes missing schema, disabled reminder stage and exception; mixed bindings denied",async()=>{const env={...config,SA_DB:{prepare:()=>({first:async()=>({version:"0010"})})}};const m=async()=>({claimed:0,accepted:0});let r=await runPagesTick(env,"test",{message:m,ads:async()=>({enabled:false})});assert.deepEqual(r.codes,["SCHEDULER_REMINDER_STAGE_DISABLED"]);assert.equal(r.ok,false);r=await runPagesTick(env,"test",{message:m,ads:async()=>{throw Error("private")}});assert.deepEqual(r.codes,["SCHEDULER_REMINDER_STAGE_UNCONFIRMED"]);r=await runPagesTick({...env,SA_DB:{prepare:()=>({first:async()=>null})}},"test",{message:m,ads:async()=>assert.fail("no dispatch")});assert.deepEqual(r.codes,["SCHEDULER_REMINDER_SCHEMA_NOT_READY"]);assert.equal((await runPagesTick({...env,SA_PHOTOS:{}},"test")).ok,false);});
test("real SQLite query/claim/finalize through synthetic D1 adapter: eligible admin receives one accepted dispatch, no duplicate",async()=>{
 const sql=new DatabaseSync(":memory:");try{
 sql.exec("CREATE TABLE sa_activity_log(id TEXT PRIMARY KEY,organization_id TEXT,actor_id TEXT,subject_type TEXT,subject_id TEXT,action TEXT,details_json TEXT,created_at TEXT); CREATE TABLE sa_schema_versions(version TEXT); INSERT INTO sa_schema_versions VALUES('0010'); CREATE TABLE sa_ad_reminders(organization_id TEXT,user_id TEXT,link_id TEXT,revision INTEGER,enabled INTEGER,next_due_at TEXT,notified_at TEXT); CREATE TABLE sa_ad_push_deliveries(organization_id TEXT,user_id TEXT,link_id TEXT,revision INTEGER,subscription_id TEXT,state TEXT,claimed_at TEXT,PRIMARY KEY(organization_id,user_id,link_id,revision,subscription_id)); CREATE TABLE sa_recruitment_links(organization_id TEXT,id TEXT); CREATE TABLE sa_push_subscriptions(id TEXT,organization_id TEXT,user_id TEXT,revoked_at TEXT,endpoint TEXT,p256dh TEXT,auth_secret TEXT); CREATE TABLE sa_sessions(id TEXT,user_id TEXT,revoked_at TEXT,expires_at TEXT); CREATE TABLE sa_users(id TEXT,suspended_at TEXT,deleted_at TEXT); CREATE TABLE sa_memberships(user_id TEXT,organization_id TEXT,active INT,role TEXT); CREATE TABLE sa_account_directory(organization_id TEXT,user_id TEXT,suspended_at TEXT,deleted_at TEXT,activation_required INT,activation_completed_at TEXT); CREATE TABLE sa_user_permissions(organization_id TEXT,user_id TEXT,module TEXT,access TEXT); CREATE TABLE sa_person_accounts(organization_id TEXT,user_id TEXT,person_id TEXT); CREATE TABLE sa_people(organization_id TEXT,id TEXT,deleted_at TEXT,status TEXT,data_json TEXT);");
 sql.exec("INSERT INTO sa_users VALUES('admin',NULL,NULL); INSERT INTO sa_memberships VALUES('admin','org',1,'admin'); INSERT INTO sa_account_directory VALUES('org','admin',NULL,NULL,0,NULL); INSERT INTO sa_sessions VALUES('session','admin',NULL,strftime('%Y-%m-%dT%H:%M:%fZ','now','+1 hour')); INSERT INTO sa_push_subscriptions VALUES('sa-device:session','org','admin',NULL,'https://web.push.apple.com/synthetic','fake','fake'); INSERT INTO sa_recruitment_links VALUES('org','ad'); INSERT INTO sa_ad_reminders VALUES('org','admin','ad',1,1,'2026-12-03T16:44:00.000Z',NULL);");
 const db={prepare(q){const stmt=sql.prepare(q);const bound=(...a)=>({first:async()=>stmt.get(...a)??null,all:async()=>({success:true,results:stmt.all(...a)}),run:async()=>({success:true,meta:{changes:Number(stmt.run(...a).changes)}})});return {...bound(),bind:bound};}};
 let sends=0;const send=async(sub,payload)=>{sends++;assert.equal(payload.kind,"ad-reminder");assert.equal(payload.tag,"ad:1");return {accepted:true,gone:false}};
 const env={...config,SA_DB:db};
 const tick=()=>runPagesTick(env,"test",{message:async()=>({claimed:0,accepted:0}),ads:e=>runAdPush(e,send,now)});
 const a=await tick();assert.equal(a.ok,true);assert.deepEqual(a.ads,{enabled:true,claimed:1,accepted:1});assert.equal(sql.prepare("SELECT state FROM sa_ad_push_deliveries").get().state,"accepted");assert.equal(sql.prepare("SELECT notified_at FROM sa_ad_reminders").get().notified_at,new Date(now).toISOString());const b=await tick();assert.equal(b.ads.claimed,0);assert.equal(sends,1);
 // A concurrent/paused old invocation owns revision 2. A later tick cannot
 // convert this claim to failed simply because the timestamp is old.
 sql.exec("UPDATE sa_ad_reminders SET revision=2,notified_at=NULL");
 let release,entered;
 const started=new Promise(resolve=>{entered=resolve;});
 const held=new Promise(resolve=>{release=resolve;});
 const first=runPagesTick(env,"test",{message:async()=>({claimed:0,accepted:0}),ads:e=>runAdPush(e,async()=>{entered();await held;return {accepted:true,gone:false};},now)});
 try{
  await Promise.race([started,first.then(()=>{throw Error("original claim did not start");})]);
  const later=await runPagesTick(env,"test",{message:async()=>({claimed:0,accepted:0}),ads:e=>runAdPush(e,async()=>assert.fail("must not send twice"),now+180000)});
  assert.equal(later.ads.claimed,0);
  assert.equal(sql.prepare("SELECT state FROM sa_ad_push_deliveries WHERE revision=2").get().state,"claimed");
  assert.equal(sql.prepare("SELECT notified_at FROM sa_ad_reminders").get().notified_at,null);
 }finally{release();await first;}
 assert.equal(sql.prepare("SELECT state FROM sa_ad_push_deliveries WHERE revision=2").get().state,"accepted");
 assert.notEqual(sql.prepare("SELECT notified_at FROM sa_ad_reminders").get().notified_at,null);
 }finally{sql.close();}
});
