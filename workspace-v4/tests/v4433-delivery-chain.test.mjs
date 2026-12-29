import {createFenceTestBinding} from "./mailbox-fence-fixture.mjs";
import {fenceInstallSql} from "../../research/sa-mailbox-fence/mailbox-fence-prototype.mjs";
import {MAILBOX_TABLES} from "../../research/sa-mailbox-fence/mailbox-fence-transition.mjs";
import {writeMailboxBatch,writeMailboxStatement} from "../server/mailbox-fence-writer.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import vm from "node:vm";
import {dispatchMessagePush,enqueueMessageSql,queueThreadPush} from "../server/message-push.mjs";
import {runPagesTick,schedulerAuthorized,SCHEDULER_ORIGINS,SCHEDULER_PATH} from "../server/scheduler-bridge.mjs";
import {runAdPush} from "../server/ad-push-scheduler.mjs";
import {base64url} from "../server/web-push.mjs";
const id=n=>"10000000-0000-4000-8000-"+String(n).padStart(12,"0");
const org=id(1),admin=id(2),worker=id(3),foreign=id(4),msg=id(5),receipt=id(6),link=id(7);
function fixture(){
 const sqlite=new DatabaseSync(":memory:"),now=Date.now(),stamp=n=>new Date(now+n).toISOString();
 // Isolated legacy fixture upgraded through the actual V4.5.12 and V4.5.19 migrations.
 sqlite.exec(`CREATE TABLE sa_activity_log(id TEXT PRIMARY KEY,organization_id TEXT,actor_id TEXT,subject_type TEXT,subject_id TEXT,action TEXT,details_json TEXT,created_at TEXT);
 CREATE TABLE sa_sessions(id TEXT,user_id TEXT,revoked_at TEXT,expires_at TEXT);
 CREATE TABLE sa_users(id TEXT,suspended_at TEXT,deleted_at TEXT);
 CREATE TABLE sa_memberships(user_id TEXT,organization_id TEXT,active INT,role TEXT,UNIQUE(organization_id,user_id));
 CREATE TABLE sa_organizations(id TEXT PRIMARY KEY);
 CREATE TABLE sa_account_directory(organization_id TEXT,user_id TEXT,suspended_at TEXT,deleted_at TEXT,activation_required INT,activation_completed_at TEXT);
 CREATE TABLE sa_user_permissions(organization_id TEXT,user_id TEXT,module TEXT,access TEXT);
 CREATE TABLE sa_person_accounts(organization_id TEXT,user_id TEXT,person_id TEXT);
 CREATE TABLE sa_people(organization_id TEXT,id TEXT,deleted_at TEXT,status TEXT,data_json TEXT);
 CREATE TABLE sa_push_subscriptions(id TEXT,organization_id TEXT,user_id TEXT,endpoint TEXT,p256dh TEXT,auth_secret TEXT,updated_at TEXT,revoked_at TEXT);
 CREATE TABLE sa_staff_messages(id TEXT,organization_id TEXT,sender_id TEXT,scheduled_for TEXT,created_at TEXT,deleted_at TEXT,UNIQUE(organization_id,id));
 CREATE TABLE sa_staff_message_receipts(id TEXT PRIMARY KEY,organization_id TEXT,message_id TEXT,recipient_id TEXT,read_at TEXT,replied_at TEXT,hidden_at TEXT,reply_text TEXT,response TEXT,responded_at TEXT);
 CREATE TABLE sa_staff_message_purge_audit(id TEXT PRIMARY KEY,organization_id TEXT,message_id TEXT,recipient_id TEXT,read_at TEXT,response TEXT,responded_at TEXT,replied_at TEXT,purged_at TEXT);
 CREATE TABLE sa_message_reminders(id TEXT PRIMARY KEY,organization_id TEXT,message_id TEXT,recipient_id TEXT,remind_at TEXT,sent_at TEXT);
 CREATE TABLE sa_notifications(id TEXT PRIMARY KEY,organization_id TEXT,user_id TEXT,type TEXT,target_path TEXT);
 CREATE TABLE sa_push_outbox(id TEXT PRIMARY KEY,organization_id TEXT,recipient_id TEXT,message_id TEXT,title TEXT,body TEXT,target_path TEXT,available_at TEXT,status TEXT DEFAULT 'pending',attempt_count INT DEFAULT 0,processed_at TEXT,last_error_code TEXT);
 CREATE TABLE sa_schema_versions(version TEXT); INSERT INTO sa_schema_versions VALUES('0010');
 CREATE TABLE sa_ad_reminders(organization_id TEXT,user_id TEXT,link_id TEXT,revision INT,enabled INT,next_due_at TEXT,notified_at TEXT);
 CREATE TABLE sa_ad_push_deliveries(organization_id TEXT,user_id TEXT,link_id TEXT,revision INT,subscription_id TEXT,state TEXT,claimed_at TEXT,PRIMARY KEY(organization_id,user_id,link_id,revision,subscription_id));
 CREATE TABLE sa_recruitment_links(organization_id TEXT,id TEXT);`);
 sqlite.exec(readFileSync(new URL("../../db/migrations/0011_sa_v4512_threads_templates.sql",import.meta.url),"utf8"));
 sqlite.exec(readFileSync(new URL("../../db/migrations/0012_sa_v4519_mailbox_isolation.sql",import.meta.url),"utf8"));
 const run=(s,...a)=>sqlite.prepare(s).run(...a),get=(s,...a)=>sqlite.prepare(s).get(...a);
 run("INSERT INTO sa_organizations VALUES(?)",org);
 for(const [u,o,r] of [[admin,org,"admin"],[worker,org,"worker"],[foreign,id(99),"admin"]]){
  run("INSERT INTO sa_users VALUES(?,NULL,NULL)",u);run("INSERT INTO sa_memberships VALUES(?,?,1,?)",u,o,r);
  run("INSERT INTO sa_account_directory VALUES(?,?,NULL,NULL,0,NULL)",o,u);run("INSERT INTO sa_sessions VALUES(?,?,NULL,?)",u,u,stamp(3600000));
  run("INSERT INTO sa_push_subscriptions VALUES(?,?,?,?,?,?,?,NULL)","sa-device:"+u,o,u,"https://web.push.apple.com/"+u,"synthetic","synthetic",stamp(0));
 }
 run("INSERT INTO sa_user_permissions VALUES(?,?,'messages','edit')",org,worker);
 run("INSERT INTO sa_person_accounts VALUES(?,?,?)",org,worker,id(8));run("INSERT INTO sa_people VALUES(?,?,NULL,'aktyvus',?)",org,id(8),JSON.stringify({role:"darbuotojas"}));
 for(const sql of fenceInstallSql(MAILBOX_TABLES))sqlite.exec(sql);
 sqlite.exec("UPDATE sa_mailbox_fence_state SET phase='open' WHERE id=1");
 const db=createFenceTestBinding(sqlite);
 const cfg={publicKey:base64url(Uint8Array.from({length:65},(_,i)=>i===0?4:1)),privateJwk:"fixture-only",subject:"https://example.invalid"};
 const env={SA_PUSH_ENABLED:"true",SA_DB:db,SA_REMINDER_MODE:"test",SA_REMINDERS_TEST_DB:db,SA_PUSH_VAPID_PUBLIC_KEY:cfg.publicKey,SA_PUSH_VAPID_PRIVATE_JWK:cfg.privateJwk,SA_PUSH_VAPID_SUBJECT:cfg.subject};
 return {sqlite,run:(s,...a)=>db.fixtureWrite(s,...a),get,db,cfg,env,now,stamp};
}
test("scheduled message only reaches authorized recipient at due time, once; failure remains diagnosable",async()=>{
 const f=fixture();try{
 f.run("INSERT INTO sa_staff_messages VALUES(?,?,?,?,?,NULL)",msg,org,admin,f.stamp(60000),f.stamp(0));
 f.run("INSERT INTO sa_staff_message_receipts(id,organization_id,message_id,recipient_id,read_at,replied_at,hidden_at) VALUES(?,?,?,?,NULL,NULL,NULL)",receipt,org,msg,worker);
 const q=enqueueMessageSql(org,msg);f.run(q.sql,...q.args);f.run(q.sql,...q.args);
 const sent=[],send=async(sub,payload)=>{sent.push({sub,payload});return {accepted:false,gone:false,code:"PUSH_HTTP_403_BadJwtToken"};};
 assert.deepEqual(await dispatchMessagePush(f.db,f.cfg,{now:f.now,send}),{claimed:0,accepted:0});
 assert.deepEqual(await dispatchMessagePush(f.db,f.cfg,{now:f.now+60000,send}),{claimed:1,accepted:0});
 assert.equal(sent.length,1);assert.equal(sent[0].sub.endpoint,"https://web.push.apple.com/"+worker);assert.equal(sent[0].payload.messageId,msg);
 assert.equal(f.get("SELECT last_error_code FROM sa_push_outbox").last_error_code,"PUSH_HTTP_403_BadJwtToken");
 assert.deepEqual(await dispatchMessagePush(f.db,f.cfg,{now:f.now+61000,send}),{claimed:0,accepted:0});
 assert.equal(f.get("SELECT count(*) n FROM sa_staff_messages").n,1);
 }finally{f.sqlite.close();}
});
test("V4.5.12 thread delivery uses migrated tables, deduplicates, respects sender hide and preserves recipient history",async()=>{
 const f=fixture();try{
 const outgoing=id(10),incoming=id(11);
 assert.equal(f.get("SELECT version FROM sa_schema_versions WHERE version='0011'").version,"0011");
 f.run("INSERT INTO sa_staff_messages VALUES(?,?,?,?,?,NULL)",msg,org,admin,f.stamp(0),f.stamp(0));
 f.run("INSERT INTO sa_staff_message_receipts(id,organization_id,message_id,recipient_id) VALUES(?,?,?,?)",receipt,org,msg,worker);
 const insert="INSERT INTO sa_message_thread_replies(id,receipt_id,organization_id,message_id,author_id,side,slot,text,created_at) VALUES(?,?,?,?,?,?,1,?,?)";
 f.run(insert,outgoing,receipt,org,msg,admin,"sender","Synthetic sender reply",f.stamp(0));
 f.run(insert,incoming,receipt,org,msg,worker,"recipient","Synthetic recipient reply",f.stamp(0));
 const ctx={env:f.env},sent=[],send=async(sub,payload)=>{sent.push({sub,payload});return {accepted:true,gone:false};};
 assert.equal((await queueThreadPush(ctx,org,outgoing)).queued,true);
 assert.equal((await queueThreadPush(ctx,org,outgoing)).queued,false);
 assert.equal((await queueThreadPush(ctx,org,incoming)).queued,true);
 f.run("INSERT INTO sa_message_sender_hidden(organization_id,message_id,sender_id,hidden_at) VALUES(?,?,?,?)",org,msg,admin,f.stamp(0));
 assert.deepEqual(await dispatchMessagePush(f.db,f.cfg,{now:f.now,send}),{claimed:1,accepted:1});
 assert.equal(sent.length,1);
 assert.equal(sent[0].sub.endpoint,"https://web.push.apple.com/"+worker);
 assert.deepEqual(sent[0].payload,{kind:"message-thread",messageId:msg,receiptId:receipt,eventId:outgoing,tab:"gauti"});
 assert.deepEqual(await dispatchMessagePush(f.db,f.cfg,{now:f.now+1000,send}),{claimed:0,accepted:0});
 assert.equal(f.get("SELECT count(*) n FROM sa_message_thread_replies").n,2);
 assert.equal(f.get("SELECT count(*) n FROM sa_staff_message_receipts").n,1);
 assert.equal(f.get("SELECT status FROM sa_push_outbox WHERE id=?","sa-thread:"+incoming).status,"pending");
 }finally{f.sqlite.close();}
});
test("ad reminder requires due admin and no duplicate; same isolated scheduler calls both routes",async()=>{
 const f=fixture();try{
 for(const u of [admin,worker])f.run("INSERT INTO sa_ad_reminders VALUES(?,?,?,1,1,?,NULL)",org,u,link,f.stamp(60000));
 f.run("INSERT INTO sa_recruitment_links VALUES(?,?)",org,link);
 const sent=[],send=async(sub,payload)=>{sent.push({sub,payload});return {accepted:true,gone:false};};
 assert.equal((await runAdPush(f.env,send,f.now)).claimed,0);
 const res=await runPagesTick(f.env,"test",{message:async()=>({claimed:0,accepted:0}),ads:e=>runAdPush(e,send,f.now+60000)});
 assert.deepEqual(res,{ok:true,messages:{claimed:0,accepted:0},ads:{enabled:true,claimed:1,accepted:1},inventory:{enabled:false}});
 assert.equal(sent.length,1);assert.equal(sent[0].sub.endpoint,"https://web.push.apple.com/"+admin);assert.equal(sent[0].payload.kind,"ad-reminder");
 assert.equal((await runAdPush(f.env,send,f.now+61000)).claimed,0);
 assert.equal((await runPagesTick({...f.env,SA_PHOTOS:{}},"test")).ok,false);
 }finally{f.sqlite.close();}
});
test("service worker displays four valid event kinds and routes only to validated destinations",async()=>{
 const listeners={},shown=[],opened=[];
 const self={location:{origin:"https://example.invalid"},addEventListener:(n,fn)=>listeners[n]=fn,registration:{showNotification:async(title,options)=>shown.push({title,options})},clients:{matchAll:async()=>[],openWindow:async path=>opened.push(path)}};
 vm.runInNewContext(readFileSync(new URL("../../site/sw.js",import.meta.url),"utf8"),{self,URL});
 for(const payload of [{kind:"test",tag:receipt},{kind:"message",messageId:msg,receiptId:receipt},{kind:"message-reply",messageId:msg,receiptId:receipt},{kind:"ad-reminder",tag:link+":1"}]){
  let work;listeners.push({data:{json:()=>payload},waitUntil:p=>work=p});await work;
  const options=shown.at(-1).options;assert.equal(shown.at(-1).title,"Švari Aplinka");
  listeners.notificationclick({notification:{...options,close(){}},waitUntil:p=>work=p});await work;
 }
 assert.equal(shown.length,4);assert.deepEqual(opened,["/workspace/#/paskyra","/workspace/#/pranesimai?tab=gauti&message="+msg,"/workspace/#/pranesimai?tab=issiusti&message="+msg+"&receipt="+receipt,"/workspace/#/darbuotojai?skelbimai=1&skelbimas="+link]);
 listeners.push({data:{json:()=>({kind:"message",messageId:"https://evil.invalid",receiptId:receipt})},waitUntil:()=>assert.fail("invalid notification")});assert.equal(shown.length,4);
});
test("scheduler secret and environment isolation remain fail-closed",async()=>{
 const origin=SCHEDULER_ORIGINS.test,secret="A".repeat(43),env={SA_SCHEDULER_ENABLED:"true",SA_SCHEDULER_SHARED_SECRET:secret,SA_V4_ORIGIN:origin};
 const request=token=>new Request(origin+SCHEDULER_PATH,{method:"POST",headers:{authorization:"Bearer "+token}});
 assert.equal(await schedulerAuthorized(request(secret),env,"test"),true);
 assert.equal(await schedulerAuthorized(request("B".repeat(43)),env,"test"),false);
 assert.equal(await schedulerAuthorized(request(secret),env,"production"),false);
 assert.equal(await schedulerAuthorized(request(secret),{...env,SA_SCHEDULER_ENABLED:"false"},"test"),false);
});

test("V4.5.19 recipient purge retains already-authored Push delivery to the remaining sender, including queue-after-purge race",async()=>{
 const f=fixture();try{
 f.sqlite.exec("PRAGMA foreign_keys=ON");
 const outbound=id(40),inbound=id(41),late=id(42);
 f.run("INSERT INTO sa_staff_messages VALUES(?,?,?,?,?,NULL)",msg,org,admin,f.stamp(0),f.stamp(0));
 f.run("INSERT INTO sa_staff_message_receipts(id,organization_id,message_id,recipient_id) VALUES(?,?,?,?)",receipt,org,msg,worker);
 const ins="INSERT INTO sa_message_thread_replies(id,receipt_id,organization_id,message_id,author_id,side,slot,text,created_at) VALUES(?,?,?,?,?,?,?,?,?)";
 f.run(ins,outbound,receipt,org,msg,admin,"sender",1,"Sender",f.stamp(0));
 f.run(ins,inbound,receipt,org,msg,worker,"recipient",1,"Reply",f.stamp(0));
 f.run(ins,late,receipt,org,msg,worker,"recipient",2,"Second",f.stamp(0));
 assert.equal((await queueThreadPush({env:f.env},org,outbound)).queued,true);
 assert.equal((await queueThreadPush({env:f.env},org,inbound)).queued,true);
 const hidden=await writeMailboxStatement(f.db,f.db.prepare("UPDATE sa_staff_message_receipts SET hidden_at=? WHERE id=?").bind(f.stamp(0),receipt));
 assert.equal(hidden.meta.changes,1);
 const purged=await writeMailboxBatch(f.db,[f.db.prepare("INSERT INTO sa_staff_message_purge_audit(id,organization_id,message_id,recipient_id,purged_at) VALUES(?,?,?,?,?)").bind(receipt,org,msg,worker,f.stamp(0)),f.db.prepare("DELETE FROM sa_staff_message_receipts WHERE id=?").bind(receipt)]);
 assert.deepEqual(purged.map(x=>x.meta.changes),[1,1]);
 assert.equal(f.get("SELECT count(*) n FROM sa_mailbox_fence_permit").n,0);
 assert.equal(f.get("SELECT count(*) n FROM sa_message_thread_replies").n,0);
 assert.equal(f.get("SELECT count(*) n FROM sa_push_outbox").n,1);
 assert.equal((await queueThreadPush({env:f.env},org,late)).queued,true);
 const sent=[],send=async(sub,payload)=>{sent.push({sub,payload});return {accepted:true,gone:false}};
 assert.deepEqual(await dispatchMessagePush(f.db,f.cfg,{now:f.now,send}),{claimed:2,accepted:2});
 assert.deepEqual(sent.map(x=>x.payload.eventId),[inbound,late]);
 assert.ok(sent.every(x=>x.payload.receiptId===receipt&&x.payload.tab==="issiusti"&&x.sub.endpoint==="https://web.push.apple.com/"+admin));
 assert.equal(f.get("SELECT count(*) n FROM sa_staff_message_purge_audit").n,1);
 }finally{f.sqlite.close();}
});

test("V4.5.19 archived terminal Push events cannot be requeued after the original queue row is removed",async()=>{
 const f=fixture();try{
 f.sqlite.exec("PRAGMA foreign_keys=ON");
 const reply=id(43);
 f.run("INSERT INTO sa_staff_messages VALUES(?,?,?,?,?,NULL)",msg,org,admin,f.stamp(0),f.stamp(0));
 f.run("INSERT INTO sa_staff_message_receipts(id,organization_id,message_id,recipient_id) VALUES(?,?,?,?)",receipt,org,msg,worker);
 f.run("INSERT INTO sa_message_thread_replies(id,receipt_id,organization_id,message_id,author_id,side,slot,text,created_at) VALUES(?,?,?,?,?,'recipient',1,'Reply',?)",reply,receipt,org,msg,worker,f.stamp(0));
 assert.equal((await queueThreadPush({env:f.env},org,reply)).queued,true);
 assert.deepEqual(await dispatchMessagePush(f.db,f.cfg,{now:f.now,send:async()=>({accepted:true,gone:false})}),{claimed:1,accepted:1});
 const hidden=await writeMailboxStatement(f.db,f.db.prepare("UPDATE sa_staff_message_receipts SET hidden_at=? WHERE id=?").bind(f.stamp(0),receipt));
 assert.equal(hidden.meta.changes,1);
 const purged=await writeMailboxBatch(f.db,[f.db.prepare("INSERT INTO sa_staff_message_purge_audit(id,organization_id,message_id,recipient_id,purged_at) VALUES(?,?,?,?,?)").bind(receipt,org,msg,worker,f.stamp(0)),f.db.prepare("DELETE FROM sa_staff_message_receipts WHERE id=?").bind(receipt)]);
 assert.deepEqual(purged.map(x=>x.meta.changes),[1,1]);
 assert.equal(f.get("SELECT count(*) n FROM sa_mailbox_fence_permit").n,0);
 assert.equal(f.get("SELECT count(*) n FROM sa_push_outbox").n,0);
 assert.equal((await queueThreadPush({env:f.env},org,reply)).queued,false);
 assert.equal(f.get("SELECT count(*) n FROM sa_push_outbox").n,0);
 }finally{f.sqlite.close();}
});

test("V4.5.19 consecutive thread notifications have unique tags and open exact conversation in both directions",async()=>{
 const listeners={},shown=[],opened=[];
 const self={location:{origin:"https://example.invalid"},addEventListener:(n,fn)=>listeners[n]=fn,registration:{showNotification:async(title,options)=>shown.push({title,options})},clients:{matchAll:async()=>[],openWindow:async path=>opened.push(path)}};
 vm.runInNewContext(readFileSync(new URL("../../site/sw.js",import.meta.url),"utf8"),{self,URL});
 for(const [n,tab] of [[71,"issiusti"],[72,"issiusti"],[73,"gauti"],[74,"gauti"]]){
  const eventId=id(n),payload={kind:"message-thread",messageId:msg,receiptId:receipt,eventId,tab};
  let work;listeners.push({data:{json:()=>payload},waitUntil:p=>work=p});await work;
  const options=shown.at(-1).options;
  assert.equal(options.tag,"sa-thread-"+eventId);
  listeners.notificationclick({notification:{...options,close(){}},waitUntil:p=>work=p});await work;
  assert.equal(opened.at(-1),"/workspace/#/pranesimai?tab="+tab+"&message="+msg+"&receipt="+receipt);
 }
 assert.equal(shown.length,4);assert.equal(new Set(shown.map(x=>x.options.tag)).size,4);
});
