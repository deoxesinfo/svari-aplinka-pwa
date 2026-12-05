import {createFenceTestBinding} from "./mailbox-fence-fixture.mjs";
import {fenceInstallSql} from "../../research/sa-mailbox-fence/mailbox-fence-prototype.mjs";
import {MAILBOX_TABLES} from "../../research/sa-mailbox-fence/mailbox-fence-transition.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync,readdirSync} from "node:fs";
import {ACTIVE_PUSH,DEVICE_OWNER} from "../server/push-common.mjs";
import {queueThreadPush,dispatchMessagePush} from "../server/message-push.mjs";
import {THREAD_PUSH_JOIN,THREAD_PUSH_STATUS} from "../server/message-push-status.mjs";
import {base64url} from "../server/web-push.mjs";
const id=n=>"10000000-0000-4000-8000-"+String(n).padStart(12,"0");
const org=id(1),admin=id(2),worker=id(3),person=id(4),message=id(5),receipt=id(6),now=new Date().toISOString();
function fixture(){
 const db=new DatabaseSync(":memory:");db.exec("PRAGMA foreign_keys=ON");
 const dir=new URL("../../db/migrations/",import.meta.url);
 for(const name of readdirSync(dir).filter(n=>n.endsWith(".sql")).sort())db.exec(readFileSync(new URL(name,dir),"utf8"));
 db.prepare("INSERT INTO sa_organizations(id,name) VALUES(?,?)").run(org,"Synthetic");
 for(const [user,role] of [[admin,"admin"],[worker,"worker"]]){
  const email=role+"@example.invalid";
  db.prepare("INSERT INTO sa_users(id,email) VALUES(?,?)").run(user,email);
  db.prepare("INSERT INTO sa_memberships(organization_id,user_id,role,active) VALUES(?,?,?,1)").run(org,user,role);
  db.prepare("INSERT INTO sa_account_directory(organization_id,user_id,email,activation_required) VALUES(?,?,?,0)").run(org,user,email);
  db.prepare("INSERT INTO sa_sessions(id,user_id,session_token_hash,expires_at) VALUES(?,?,?,?)").run(user,user,"hash-"+user,"2000-01-01T00:00:00.000Z");
  db.prepare("INSERT INTO sa_push_subscriptions(id,organization_id,user_id,endpoint,p256dh,auth_secret) VALUES(?,?,?,?,?,?)").run("sa-device:durable:"+user,org,user,"https://example.invalid/"+user,"p","a");
 }
 db.prepare("INSERT INTO sa_people(id,organization_id,data_json,status) VALUES(?,?,?,'aktyvus')").run(person,org,'{"role":"darbuotojas"}');
 db.prepare("INSERT INTO sa_person_accounts VALUES(?,?,?)").run(org,person,worker);
 db.prepare("INSERT INTO sa_user_permissions(organization_id,user_id,module,access) VALUES(?,?,'messages','view')").run(org,worker);
 db.prepare("INSERT INTO sa_staff_messages(id,organization_id,sender_id,title,body,kind,created_at) VALUES(?,?,?,?,?,'info',?)").run(message,org,admin,"Test","Test",now);
 db.prepare("INSERT INTO sa_staff_message_receipts(id,organization_id,message_id,recipient_id) VALUES(?,?,?,?)").run(receipt,org,message,worker);
 for(const sql of fenceInstallSql(MAILBOX_TABLES))db.exec(sql);
 db.exec("UPDATE sa_mailbox_fence_state SET phase='open' WHERE id=1");
 const binding=createFenceTestBinding(db);
 const add=(n,side,slot)=>{const tid=id(n);binding.fixtureWrite("INSERT INTO sa_message_thread_replies(id,receipt_id,organization_id,message_id,author_id,side,slot,text,created_at) VALUES(?,?,?,?,?,?,?,?,?)",tid,receipt,org,message,side==="sender"?admin:worker,side,slot,"Synthetic",now);return tid;};
 return {db,binding,add};
}
test("durable devices survive passive expiry; old opt-ins do not revive without renewal; revocation and access changes block delivery",()=>{
 const {db}=fixture();try{
 const active=()=>db.prepare("SELECT p.user_id FROM sa_push_subscriptions p WHERE "+ACTIVE_PUSH+" ORDER BY p.user_id").all().map(r=>r.user_id);
 assert.deepEqual(active(),[admin,worker]);
 db.prepare("UPDATE sa_push_subscriptions SET id=? WHERE user_id=?").run("sa-device:"+worker,worker);
 assert.deepEqual(active(),[admin]);
 assert.equal(db.prepare("SELECT count(*) n FROM sa_push_subscriptions p WHERE p.user_id=? AND "+DEVICE_OWNER).get(worker).n,1);
 db.prepare("UPDATE sa_push_subscriptions SET id=? WHERE user_id=?").run("sa-device:durable:"+worker,worker);
 db.prepare("UPDATE sa_user_permissions SET access='none' WHERE user_id=?").run(worker);assert.deepEqual(active(),[admin]);
 db.prepare("UPDATE sa_user_permissions SET access='view' WHERE user_id=?").run(worker);
 db.prepare("UPDATE sa_sessions SET revoked_at=? WHERE user_id=?").run(now,worker);assert.deepEqual(active(),[admin]);
 db.prepare("UPDATE sa_sessions SET revoked_at=NULL WHERE user_id=?").run(worker);
 db.prepare("UPDATE sa_users SET suspended_at=? WHERE id=?").run(now,worker);assert.deepEqual(active(),[admin]);
 db.prepare("UPDATE sa_users SET suspended_at=NULL WHERE id=?").run(worker);
 db.prepare("UPDATE sa_people SET status='nebedirba' WHERE id=?").run(person);assert.deepEqual(active(),[admin]);
 assert.equal(db.prepare("PRAGMA foreign_key_check").all().length,0);
 }finally{db.close();}
});
test("four individual thread replies queue and dispatch to opposite party, deduplicate and retain exact message and receipt",async()=>{
 const {db,binding,add}=fixture();try{
 const cfg={SA_PUSH_ENABLED:"true",SA_PUSH_VAPID_PUBLIC_KEY:base64url(Uint8Array.from({length:65},(_,i)=>i===0?4:1)),SA_PUSH_VAPID_PRIVATE_JWK:"fixture-only",SA_PUSH_VAPID_SUBJECT:"https://example.invalid",SA_DB:binding};
 const seen=[];
 for(const [n,side,slot] of [[10,"recipient",1],[11,"sender",1],[12,"recipient",2],[13,"sender",2]]){
  const tid=add(n,side,slot);
  assert.equal((await queueThreadPush({env:cfg},org,tid)).queued,true);
  assert.equal((await queueThreadPush({env:cfg},org,tid)).queued,false);
  const result=await dispatchMessagePush(binding,{}, {org,thread:tid,send:async(sub,payload)=>{seen.push({endpoint:sub.endpoint,payload});return {accepted:true,gone:false};}});
  assert.equal(result.accepted,1);
  const last=seen.at(-1);
  assert.equal(last.endpoint,"https://example.invalid/"+(side==="sender"?worker:admin));
  assert.deepEqual(last.payload,{kind:"message-thread",messageId:message,receiptId:receipt,eventId:tid,tab:side==="sender"?"gauti":"issiusti"});
 }
 assert.equal(seen.length,4);
 const rows=db.prepare("SELECT t.id,"+THREAD_PUSH_STATUS+" AS status FROM sa_message_thread_replies t JOIN sa_staff_message_receipts r ON r.id=t.receipt_id JOIN sa_staff_messages m ON m.id=t.message_id"+THREAD_PUSH_JOIN+" ORDER BY t.id").all();
 assert.deepEqual(rows.map(r=>r.status),["sent","sent","sent","sent"]);
 }finally{db.close();}
});
test("personnel email sourced only from admin account API, no writable personal data copy",()=>{
 const ui=readFileSync(new URL("../src/routes/people-candidate.tsx",import.meta.url),"utf8");
 assert.ok(ui.includes('fetch("/api/workspace/accounts"'));assert.ok(ui.includes('a?.state!=="deleted"'));
 assert.ok(ui.includes('value={registeredEmail(editing)}'));assert.ok(ui.includes('readOnly className={inputCls}'));
 assert.ok(ui.includes('Paskyra nesukurta'));assert.ok(ui.includes("El. pašto patikra nepasiekiama"));
});

test("V4.5.18 mixed provider acceptance and 410 retire only the invalid recipient device",async()=>{
 const {db,binding,add}=fixture();try{
 const second=id(50),endpoint="https://example.invalid/second";
 db.prepare("INSERT INTO sa_sessions(id,user_id,session_token_hash,expires_at) VALUES(?,?,?,?)").run(second,worker,"hash-"+second,"2000-01-01T00:00:00.000Z");
 db.prepare("INSERT INTO sa_push_subscriptions(id,organization_id,user_id,endpoint,p256dh,auth_secret) VALUES(?,?,?,?,?,?)").run("sa-device:durable:"+second,org,worker,endpoint,"p","a");
 const tid=add(30,"sender",1);
 const cfg={SA_PUSH_ENABLED:"true",SA_PUSH_VAPID_PUBLIC_KEY:base64url(Uint8Array.from({length:65},(_,i)=>i===0?4:1)),SA_PUSH_VAPID_PRIVATE_JWK:"fixture-only",SA_PUSH_VAPID_SUBJECT:"https://example.invalid",SA_DB:binding};
 assert.equal((await queueThreadPush({env:cfg},org,tid)).queued,true);
 const sends=[];
 const result=await dispatchMessagePush(binding,{}, {org,thread:tid,send:async(sub)=>{sends.push(sub.endpoint);return sub.endpoint===endpoint?{accepted:false,gone:true,code:"PUSH_HTTP_410"}:{accepted:true,gone:false};}});
 assert.equal(result.accepted,1);assert.equal(sends.length,2);
 const row=db.prepare("SELECT status,last_error_code FROM sa_push_outbox WHERE id=?").get("sa-thread:"+tid);
 assert.equal(row.status,"sent");assert.equal(row.last_error_code,"PUSH_HTTP_410");
 assert.ok(db.prepare("SELECT revoked_at FROM sa_push_subscriptions WHERE endpoint=?").get(endpoint).revoked_at);
 assert.equal(db.prepare("SELECT revoked_at FROM sa_push_subscriptions WHERE user_id=? AND endpoint<>?").get(worker,endpoint).revoked_at,null);
 assert.equal((await dispatchMessagePush(binding,{}, {org,thread:tid,send:async()=>{throw Error("no duplicate");}})).claimed,0);
 }finally{db.close();}
});
test("V4.5.18 late 404 must not revoke a renewed subscription with changed keys",async()=>{
 const {db,binding,add}=fixture();try{
 const tid=add(31,"sender",1),endpoint="https://example.invalid/"+worker;
 const cfg={SA_PUSH_ENABLED:"true",SA_PUSH_VAPID_PUBLIC_KEY:base64url(Uint8Array.from({length:65},(_,i)=>i===0?4:1)),SA_PUSH_VAPID_PRIVATE_JWK:"fixture-only",SA_PUSH_VAPID_SUBJECT:"https://example.invalid",SA_DB:binding};
 assert.equal((await queueThreadPush({env:cfg},org,tid)).queued,true);
 await dispatchMessagePush(binding,{}, {org,thread:tid,send:async()=>{db.prepare("UPDATE sa_push_subscriptions SET p256dh=? WHERE endpoint=?").run("renewed",endpoint);return {accepted:false,gone:true,code:"PUSH_HTTP_404"};}});
 const sub=db.prepare("SELECT p256dh,revoked_at FROM sa_push_subscriptions WHERE endpoint=?").get(endpoint);
 assert.equal(sub.p256dh,"renewed");assert.equal(sub.revoked_at,null);
 const row=db.prepare("SELECT status,last_error_code FROM sa_push_outbox WHERE id=?").get("sa-thread:"+tid);
 assert.equal(row.status,"failed");assert.equal(row.last_error_code,"PUSH_HTTP_404");
 }finally{db.close();}
});

test("V4.5.19 two consecutive replies from each party survive read-before-queue and read-before-dispatch independently",async()=>{
 const {db,binding,add}=fixture();try{
 const cfg={SA_PUSH_ENABLED:"true",SA_PUSH_VAPID_PUBLIC_KEY:base64url(Uint8Array.from({length:65},(_,i)=>i===0?4:1)),SA_PUSH_VAPID_PRIVATE_JWK:"fixture-only",SA_PUSH_VAPID_SUBJECT:"https://example.invalid",SA_DB:binding};
 const mark=tid=>binding.fixtureWrite("UPDATE sa_message_thread_replies SET read_at=? WHERE id=?",now,tid);
 const expected=[];
 for(const [n,side,slot] of [[61,"recipient",1],[62,"recipient",2],[63,"sender",1],[64,"sender",2]]){
  const tid=add(n,side,slot);
  if(slot===1)mark(tid);
  assert.equal((await queueThreadPush({env:cfg},org,tid)).queued,true);
  if(slot===2)mark(tid);
  assert.equal((await queueThreadPush({env:cfg},org,tid)).queued,false);
  expected.push({eventId:tid,endpoint:"https://example.invalid/"+(side==="sender"?worker:admin),tab:side==="sender"?"gauti":"issiusti"});
 }
 const before=db.prepare("SELECT t.id,"+THREAD_PUSH_STATUS+" AS status FROM sa_message_thread_replies t JOIN sa_staff_message_receipts r ON r.id=t.receipt_id JOIN sa_staff_messages m ON m.id=t.message_id"+THREAD_PUSH_JOIN+" ORDER BY t.id").all();
 assert.deepEqual(before.map(x=>x.status),["pending","pending","pending","pending"]);
 const seen=[],send=async(sub,payload)=>{
  assert.equal(payload.messageId,message);assert.equal(payload.receiptId,receipt);assert.equal(payload.kind,"message-thread");
  seen.push({eventId:payload.eventId,endpoint:sub.endpoint,tab:payload.tab});return {accepted:true,gone:false};
 };
 assert.deepEqual(await dispatchMessagePush(binding,{}, {org,limit:8,send}),{claimed:4,accepted:4});
 assert.deepEqual(seen,expected);
 assert.deepEqual(await dispatchMessagePush(binding,{}, {org,limit:8,send}),{claimed:0,accepted:0});
 assert.equal(db.prepare("SELECT count(*) n FROM sa_push_outbox WHERE status='sent'").get().n,4);
 }finally{db.close();}
});
test("V4.5.19 read reply still respects recipient mailbox deletion and subscription revocation",async()=>{
 const {db,binding,add}=fixture();try{
 const cfg={SA_PUSH_ENABLED:"true",SA_PUSH_VAPID_PUBLIC_KEY:base64url(Uint8Array.from({length:65},(_,i)=>i===0?4:1)),SA_PUSH_VAPID_PRIVATE_JWK:"fixture-only",SA_PUSH_VAPID_SUBJECT:"https://example.invalid",SA_DB:binding};
 const incoming=add(65,"recipient",1),outgoing=add(66,"sender",1);
 for(const tid of [incoming,outgoing]){
  binding.fixtureWrite("UPDATE sa_message_thread_replies SET read_at=? WHERE id=?",now,tid);
  assert.equal((await queueThreadPush({env:cfg},org,tid)).queued,true);
 }
 binding.fixtureWrite("INSERT INTO sa_message_sender_hidden(organization_id,message_id,sender_id,hidden_at) VALUES(?,?,?,?)",org,message,admin,now);
 db.prepare("UPDATE sa_push_subscriptions SET revoked_at=? WHERE user_id=?").run(now,worker);
 assert.deepEqual(await dispatchMessagePush(binding,{}, {org,limit:8,send:async()=>assert.fail("deleted or revoked target")}),{claimed:0,accepted:0});
 }finally{db.close();}
});

test("real SQLite fence rejects legacy writes; frozen queue cannot persist or dispatch",async()=>{
 const {db,binding,add}=fixture();try{
 const tid=add(80,"sender",1);
 const cfg={SA_PUSH_ENABLED:"true",SA_PUSH_VAPID_PUBLIC_KEY:base64url(Uint8Array.from({length:65},(_,i)=>i===0?4:1)),SA_PUSH_VAPID_PRIVATE_JWK:"fixture-only",SA_PUSH_VAPID_SUBJECT:"https://example.invalid",SA_DB:binding};
 assert.throws(()=>db.prepare("UPDATE sa_message_thread_replies SET read_at=? WHERE id=?").run(now,tid),/SA_FENCE_WRITER_DENIED/);
 db.exec("UPDATE sa_mailbox_fence_state SET phase='frozen' WHERE id=1");
 assert.deepEqual(await queueThreadPush({env:cfg,waitUntil(){assert.fail("frozen queue cannot dispatch")}},org,tid),{queued:false,code:"PUSH_QUEUE_FAILED"});
 assert.equal(db.prepare("SELECT count(*) n FROM sa_push_outbox").get().n,0);
 assert.equal(db.prepare("SELECT count(*) n FROM sa_mailbox_fence_permit").get().n,0);
 assert.equal(db.prepare("PRAGMA foreign_key_check").all().length,0);
 }finally{db.close();}
});
