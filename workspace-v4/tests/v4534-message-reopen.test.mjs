import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync,readdirSync} from "node:fs";
import {newThreadReplyBatch} from "../server/message-reopen.mjs";
import {unreadMessageCountSql} from "../server/message-unread-count.mjs";
import {senderHidden,senderMailboxSql,archivedReadSql} from "../server/message-mailbox.mjs";
import {messageCommand,messageReadQuery} from "../server/message-contract.mjs";
const id=n=>"10000000-0000-4000-8000-"+String(n).padStart(12,"0");
const org=id(1),a=id(2),b=id(3),c=id(4),m=id(5),rb=id(6),rc=id(7),t=id(8),t2=id(9),now="2026-12-04T10:00:00.000Z";
const actor="WITH actor AS (SELECT ? AS organizationId,? AS userId,? AS role) ",edit="a.role='admin'",due="coalesce(m.scheduled_for,m.created_at)<='2026-12-04T12:00:00.000Z'";
function fixture(){
 const db=new DatabaseSync(":memory:");db.exec("PRAGMA foreign_keys=ON");
 const dir=new URL("../../db/migrations/",import.meta.url);
 for(const name of readdirSync(dir).filter(n=>n.endsWith(".sql")).sort())db.exec(readFileSync(new URL(name,dir),"utf8"));
 const run=(s,...args)=>db.prepare(s).run(...args),get=(s,...args)=>db.prepare(s).get(...args);
 run("INSERT INTO sa_organizations(id,name) VALUES(?,?)",org,"Fixture");
 for(const u of [a,b,c]){run("INSERT INTO sa_users(id,email) VALUES(?,?)",u,u+"@example.invalid");run("INSERT INTO sa_memberships(organization_id,user_id,role,active) VALUES(?,?,'admin',1)",org,u);}
 run("INSERT INTO sa_staff_messages(id,organization_id,sender_id,title,body,kind,created_at) VALUES(?,?,?,?,?,'info',?)",m,org,a,"Original","Text",now);
 for(const [r,u] of [[rb,b],[rc,c]])run("INSERT INTO sa_staff_message_receipts(id,organization_id,message_id,recipient_id) VALUES(?,?,?,?)",r,org,m,u);
 run("INSERT INTO sa_message_thread_replies(id,receipt_id,organization_id,message_id,author_id,side,slot,text,created_at) VALUES(?,?,?,?,?,'recipient',1,'Reply',?)",t,rb,org,m,b,now);
 run("INSERT INTO sa_message_thread_replies(id,receipt_id,organization_id,message_id,author_id,side,slot,text,created_at) VALUES(?,?,?,?,?,'recipient',1,'C reply',?)",t2,rc,org,m,c,now);
 const sender=(action,ids=[m],user=a,tenant=org,role="admin")=>{const q=senderMailboxSql(actor,edit,due,action,ids,now);return Number(run(q.sql,tenant,user,role,...q.args).changes);};
 const purge=r=>{run("UPDATE sa_staff_message_receipts SET hidden_at=? WHERE id=?",now,r);db.exec("BEGIN");try{run("INSERT INTO sa_staff_message_purge_audit(id,organization_id,message_id,recipient_id,read_at,response,responded_at,replied_at,purged_at) SELECT id,organization_id,message_id,recipient_id,read_at,response,responded_at,replied_at,? FROM sa_staff_message_receipts WHERE id=?",now,r);run("DELETE FROM sa_staff_message_receipts WHERE id=?",r);db.exec("COMMIT");}catch(e){db.exec("ROLLBACK");throw e;}};
 const count=table=>get("SELECT count(*) n FROM "+table).n;
 return {db,run,get,sender,purge,count};
}

const newTime="2026-12-04T11:00:00.000Z";
function reply(f,user,side,receipt,requestId,text="New reply",tenant=org,role="admin",time=newTime){
 const queries=newThreadReplyBatch(actor,"1",edit,due,{id:receipt,side,requestId,text},time);
 f.db.exec("BEGIN");try{for(const q of queries)f.run(q.sql,tenant,user,role,...q.args);f.db.exec("COMMIT");}catch(e){f.db.exec("ROLLBACK");throw e;}
}
const badge=(f,user)=>f.get(unreadMessageCountSql(actor,"1",edit,due,senderHidden),org,user,"admin");
test("new sender reply restores recipient trash; unread counter is exact and replay never restores again",()=>{const f=fixture();try{
 f.run("UPDATE sa_staff_message_receipts SET hidden_at=?,read_at=? WHERE id=?",now,now,rb);
 reply(f,a,"sender",rb,id(30));assert.equal(f.get("SELECT hidden_at FROM sa_staff_message_receipts WHERE id=?",rb).hidden_at,null);assert.equal(badge(f,b).incoming,1);
 f.run("UPDATE sa_message_thread_replies SET read_at=? WHERE id=?",newTime,id(30));assert.equal(badge(f,b).count,0);
 f.run("UPDATE sa_staff_message_receipts SET hidden_at=? WHERE id=?","2026-12-04T11:01:00Z",rb);
 reply(f,a,"sender",rb,id(30),"New reply",org,"admin","2026-12-04T11:02:00Z");
 assert.ok(f.get("SELECT hidden_at FROM sa_staff_message_receipts WHERE id=?",rb).hidden_at);assert.equal(f.count("sa_message_thread_replies"),3);
 }finally{f.db.close();}});
test("new recipient reply restores sender trash or permanent sender marker only with a real unused reply slot",()=>{for(const permanent of [false,true]){const f=fixture();try{
 f.sender("hide_sent");if(permanent)f.sender("purge_sent");
 reply(f,b,"recipient",rb,id(31));assert.equal(f.count("sa_message_sender_hidden"),0);
 assert.equal(f.get("SELECT slot FROM sa_message_thread_replies WHERE id=?",id(31)).slot,2);assert.ok(badge(f,a).sent>=1);
 f.sender("hide_sent");reply(f,b,"recipient",rb,id(32));assert.equal(f.count("sa_message_sender_hidden"),1);assert.equal(f.get("SELECT id FROM sa_message_thread_replies WHERE id=?",id(32)),undefined);
 }finally{f.db.close();}}});
test("new sender reply restores permanently removed recipient from retained archive without losing IDs, slots or read states",()=>{const f=fixture();try{
 f.run("UPDATE sa_message_thread_replies SET read_at=? WHERE id=?",now,t);
 f.purge(rb);assert.equal(f.get("SELECT id FROM sa_staff_message_receipts WHERE id=?",rb),undefined);
 reply(f,a,"sender",rb,id(33));assert.equal(f.get("SELECT recipient_id FROM sa_staff_message_receipts WHERE id=?",rb).recipient_id,b);
 assert.equal(f.get("SELECT read_at FROM sa_message_thread_replies WHERE id=?",t).read_at,now);
 assert.equal(f.get("SELECT slot FROM sa_message_thread_replies WHERE id=?",t).slot,1);
 assert.equal(f.count("sa_staff_message_purge_audit"),0);
 assert.equal(f.get("SELECT side FROM sa_message_thread_replies WHERE id=?",id(33)).side,"sender");assert.ok(badge(f,b).incoming>=1);
 }finally{f.db.close();}});
test("other participant, foreign tenant, wrong role, or fully deleted thread cannot resurrect it",()=>{const f=fixture();try{
 f.purge(rb);reply(f,c,"sender",rb,id(34));reply(f,a,"sender",rb,id(35),"New reply",id(99));reply(f,a,"sender",rb,id(36),"New reply",org,"worker");
 assert.equal(f.get("SELECT id FROM sa_staff_message_receipts WHERE id=?",rb),undefined);
 f.purge(rc);f.sender("hide_sent");f.sender("purge_sent");assert.equal(f.count("sa_staff_messages"),0);
 reply(f,a,"sender",rb,id(37));reply(f,b,"recipient",rb,id(38));assert.equal(f.count("sa_staff_messages"),0);
 }finally{f.db.close();}});
