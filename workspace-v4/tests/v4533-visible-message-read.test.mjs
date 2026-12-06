import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import {visibleReadTarget,createVisibleReadObserver} from "../src/lib/visible-message-read.mjs";
import {unreadMessageCountSql} from "../server/message-unread-count.mjs";
import {senderHidden} from "../server/message-mailbox.mjs";
const read=p=>readFileSync(new URL("../src/"+p,import.meta.url),"utf8");
test("visible read only foreground content without occluding header, drawer or popup",()=>{
 let rect={left:0,top:100,right:200,bottom:200,width:200,height:100},focus=true,modal=false,hit=true;
 const el={isConnected:true,getBoundingClientRect:()=>rect,contains:x=>x===el};
 const doc={visibilityState:"visible",hasFocus:()=>focus,documentElement:{clientWidth:400,clientHeight:800,classList:{contains:()=>modal}},elementFromPoint:()=>hit?el:{}};
 const win={innerWidth:400,innerHeight:800};
 assert.equal(visibleReadTarget(el,doc,win),true);
 doc.visibilityState="hidden";assert.equal(visibleReadTarget(el,doc,win),false);doc.visibilityState="visible";
 focus=false;assert.equal(visibleReadTarget(el,doc,win),false);focus=true;
 modal=true;assert.equal(visibleReadTarget(el,doc,win),false);modal=false;
 hit=false;assert.equal(visibleReadTarget(el,doc,win),false);hit=true;
 rect={...rect,top:770,bottom:870};assert.equal(visibleReadTarget(el,doc,win),false);
});
test("visible read observer waits for dwell, rechecks foreground, and does not duplicate confirmed writes",async()=>{
 let tick,observe,now=1000,called=0;const actualNow=Date.now;Date.now=()=>now;
 const el={isConnected:true,getBoundingClientRect:()=>({left:0,top:100,right:200,bottom:200,width:200,height:100}),contains:x=>x===el};
 const doc={visibilityState:"visible",hasFocus:()=>true,documentElement:{clientWidth:400,clientHeight:800,classList:{contains:()=>false}},elementFromPoint:()=>el,addEventListener(){},removeEventListener(){}};
 const win={innerWidth:400,innerHeight:800,IntersectionObserver:class{constructor(f){observe=f;}observe(){}unobserve(){}disconnect(){}},setInterval:f=>{tick=f;return 1},clearInterval(){},addEventListener(){},removeEventListener(){}};
 const observer=createVisibleReadObserver(doc,win);try{const stop=observer.watch(el,async()=>{called++;return true});observe([{target:el,isIntersecting:true}]);tick();now+=500;tick();assert.equal(called,0);now+=400;tick();doc.visibilityState="hidden";await new Promise(r=>setImmediate(r));assert.equal(called,0);doc.visibilityState="visible";now+=16000;tick();now+=900;tick();await new Promise(r=>setImmediate(r));assert.equal(called,1);now+=20000;tick();await new Promise(r=>setImmediate(r));assert.equal(called,1);stop();}finally{observer.dispose();Date.now=actualNow;}
});
test("unread count includes opposite party replies and archived replies only for visible own mailbox",()=>{
 const db=new DatabaseSync(":memory:");try{
 db.exec("CREATE TABLE sa_staff_messages(id,organization_id,sender_id,deleted_at,due);CREATE TABLE sa_staff_message_receipts(id,organization_id,message_id,recipient_id,hidden_at,read_at);CREATE TABLE sa_message_thread_replies(id,organization_id,message_id,receipt_id,side,read_at);CREATE TABLE sa_staff_message_purge_audit(id,organization_id,message_id,retained_thread_json);CREATE TABLE sa_message_sender_hidden(organization_id,message_id,sender_id);");
 const msg=db.prepare("INSERT INTO sa_staff_messages VALUES(?,?,?,NULL,?)"),rec=db.prepare("INSERT INTO sa_staff_message_receipts VALUES(?,?,?,?,?,?)"),reply=db.prepare("INSERT INTO sa_message_thread_replies VALUES(?,?,?,?,?,?)");
 msg.run("m","o","A",1);rec.run("r","o","m","B",null,null);reply.run("a","o","m","r","sender",null);reply.run("b","o","m","r","recipient",null);
 msg.run("future","o","A",0);rec.run("rf","o","future","B",null,null);reply.run("f","o","future","rf","sender",null);
 msg.run("foreign","other","A",1);rec.run("rx","other","foreign","B",null,null);reply.run("x","other","foreign","rx","recipient",null);
 msg.run("arch","o","A",1);db.prepare("INSERT INTO sa_staff_message_purge_audit VALUES(?,?,?,?)").run("ar","o","arch",JSON.stringify([{id:"archived",side:"recipient",read_at:null}]));
 const sql=unreadMessageCountSql("WITH actor AS (SELECT ? AS userId, 'o' AS organizationId) ","1","1","m.due=1",senderHidden),count=u=>db.prepare(sql).get(u).count;
 assert.equal(count("A"),2);assert.equal(count("B"),2);assert.equal(count("C"),0);
 db.exec("UPDATE sa_message_thread_replies SET read_at='now' WHERE id='b';UPDATE sa_staff_message_receipts SET read_at='now' WHERE id='r'");assert.equal(count("A"),1);assert.equal(count("B"),1);
 db.exec("UPDATE sa_staff_message_receipts SET hidden_at='now' WHERE id='r';INSERT INTO sa_message_sender_hidden VALUES('o','arch','A')");assert.equal(count("A"),0);assert.equal(count("B"),0);
 }finally{db.close();}
});
test("manual read controls gone, reply button and diagnostics remain, no changes to answer limits",()=>{
 const thread=read("components/app/MessageThread.tsx"),inbox=read("components/app/StaffInbox.tsx");
 assert.ok(!thread.includes("Perskaičiau atsakymus"));assert.ok(!inbox.includes("> Perskaičiau</Button>"));assert.ok(thread.includes('Math.max(0,2-used)'));assert.ok(thread.includes("Pristatymo diagnostika"));assert.ok(thread.includes("readThreadReplies(org,receipt.id,side,[id])"));assert.ok(inbox.includes('enabled={view==="gauti"&&!receipt.read_at&&!receipt.hidden_at}'));assert.ok(thread.includes("r.side!==side&&!r.read_at"));assert.ok(inbox.includes("answerButtons"));
});
