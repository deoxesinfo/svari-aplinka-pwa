import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync,readdirSync} from "node:fs";
import {senderMailboxSql,archivedReadSql} from "../server/message-mailbox.mjs";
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
test("recipient trash does not remove sender history or prevent sender reply; restore is independent",()=>{const f=fixture();try{
 f.run("UPDATE sa_staff_message_receipts SET hidden_at=? WHERE id=?",now,rb);
 f.run("INSERT INTO sa_message_thread_replies(id,receipt_id,organization_id,message_id,author_id,side,slot,text,created_at) VALUES(?,?,?,?,?,'sender',1,'Sender reply',?)",id(20),rb,org,m,a,now);
 assert.equal(f.count("sa_message_thread_replies"),3);
 assert.equal(f.sender("hide_sent"),1);assert.equal(f.get("SELECT hidden_at FROM sa_staff_message_receipts WHERE id=?",rc).hidden_at,null);
 assert.equal(f.sender("restore_sent"),1);assert.equal(f.get("SELECT hidden_at FROM sa_staff_message_receipts WHERE id=?",rb).hidden_at,now);
 f.run("UPDATE sa_staff_message_receipts SET hidden_at=NULL WHERE id=?",rb);
 assert.equal(f.count("sa_message_thread_replies"),3);
 }finally{f.db.close();}});
test("recipient permanent purge archives legacy and thread history, preserves other recipient and scoped archived read",()=>{const f=fixture();try{
 f.run("UPDATE sa_staff_message_receipts SET reply_text='Legacy',read_at=? WHERE id=?",now,rb);
 f.run("INSERT INTO sa_push_outbox(id,organization_id,recipient_id,message_id,title,body,target_path,available_at,status) VALUES(?,?,?,?,?,'','/',?,'sent')","sa-thread:"+t,org,a,m,"Reply",now);
 f.purge(rb);
 assert.equal(f.count("sa_staff_messages"),1);assert.equal(f.count("sa_staff_message_receipts"),1);assert.equal(f.count("sa_message_thread_replies"),1);assert.equal(f.count("sa_push_outbox"),0);
 let row=f.get("SELECT * FROM sa_staff_message_purge_audit WHERE id=?",rb);assert.equal(row.retained_reply_text,"Legacy");assert.equal(row.read_at,now);assert.equal(JSON.parse(row.retained_thread_json)[0].text,"Reply");assert.equal(JSON.parse(row.retained_thread_json)[0].push_status,"sent");
 const q=archivedReadSql(actor,edit,due,rb,[t],now);
 assert.equal(Number(f.run(q.sql,org,c,"admin",...q.args).changes),0);
 assert.equal(Number(f.run(q.sql,org,a,"admin",...q.args).changes),1);
 row=f.get("SELECT retained_thread_json FROM sa_staff_message_purge_audit WHERE id=?",rb);assert.equal(JSON.parse(row.retained_thread_json)[0].read_at,now);
 assert.equal(f.db.prepare("PRAGMA foreign_key_check").all().length,0);
 }finally{f.db.close();}});
test("sender purge cannot erase recipient copy and cannot be restored; last recipient triggers physical garbage collection",()=>{const f=fixture();try{
 assert.equal(f.sender("purge_sent"),0);assert.equal(f.sender("hide_sent",[m],b),0);
 assert.equal(f.sender("hide_sent",[m,id(99)]),0);assert.equal(f.count("sa_message_sender_hidden"),0);
 assert.equal(f.sender("hide_sent"),1);assert.equal(f.sender("purge_sent"),1);assert.equal(f.sender("restore_sent"),0);assert.equal(f.sender("hide_sent"),0);
 assert.equal(f.count("sa_staff_message_receipts"),2);assert.equal(f.count("sa_message_thread_replies"),2);
 assert.throws(()=>f.run("INSERT INTO sa_message_thread_replies(id,receipt_id,organization_id,message_id,author_id,side,slot,text,created_at) VALUES(?,?,?,?,?,'recipient',2,'No delivery',?)",id(22),rb,org,m,b,now));
 f.purge(rb);assert.equal(f.count("sa_staff_messages"),1);assert.equal(f.count("sa_staff_message_purge_audit"),0);
 f.purge(rc);for(const table of ["sa_staff_messages","sa_staff_message_receipts","sa_message_thread_replies","sa_staff_message_purge_audit","sa_message_sender_hidden","sa_push_outbox","sa_message_reminders"])assert.equal(f.count(table),0,table);
 assert.equal(f.db.prepare("PRAGMA foreign_key_check").all().length,0);
 }finally{f.db.close();}});
test("all recipients can purge first; sender trash retains archived history until permanent sender purge",()=>{const f=fixture();try{
 f.purge(rb);f.purge(rc);assert.equal(f.count("sa_staff_messages"),1);assert.equal(f.count("sa_staff_message_purge_audit"),2);
 assert.equal(f.sender("hide_sent"),1);assert.equal(f.sender("restore_sent"),1);assert.equal(f.count("sa_staff_message_purge_audit"),2);
 assert.equal(f.sender("hide_sent"),1);assert.equal(f.sender("purge_sent"),1);
 assert.equal(f.count("sa_staff_messages"),0);assert.equal(f.count("sa_staff_message_purge_audit"),0);assert.equal(f.count("sa_message_sender_hidden"),0);
 assert.equal(f.db.prepare("PRAGMA foreign_key_check").all().length,0);
 }finally{f.db.close();}});
test("sender bulk commands require unique exact IDs and explicit purge confirmation; outbox accepts only own bounded view",()=>{
 assert.equal(messageCommand({action:"restore_sent",ids:[m]}).action,"restore_sent");
 assert.equal(messageCommand({action:"purge_sent",ids:[m],confirmed:true}).action,"purge_sent");
 for(const v of [{action:"purge_sent",ids:[m]},{action:"purge_sent",ids:[m],confirmed:false},{action:"restore_sent",ids:[m,m]},{action:"restore_sent",ids:[m],userId:b}])assert.throws(()=>messageCommand(v));
 assert.deepEqual(messageReadQuery([["action","outbox"],["view","trash"]]),{action:"outbox",view:"trash"});
 assert.throws(()=>messageReadQuery([["action","outbox"],["view","all"]]));
});

test("scheduled messages and wrong-tenant or read-only actions are excluded from sender bulk mutations",()=>{const f=fixture();try{
 const future=id(77),dueTime="2026-12-05T10:00:00.000Z";
 f.run("INSERT INTO sa_staff_messages(id,organization_id,sender_id,title,body,kind,created_at,scheduled_for) VALUES(?,?,?,?,?,'info',?,?)",future,org,a,"Scheduled","Text",now,dueTime);
 assert.equal(f.sender("hide_sent",[m,future]),0);
 assert.equal(f.sender("hide_sent",[future]),0);
 assert.equal(f.sender("hide_sent",[m],a,id(99)),0);
 assert.equal(f.sender("hide_sent",[m],a,org,"worker"),0);
 assert.equal(f.count("sa_message_sender_hidden"),0);
 assert.equal(f.sender("hide_sent",[m]),1);
 assert.equal(f.sender("restore_sent",[m,future]),0);
 assert.equal(f.sender("purge_sent",[m,future]),0);
 assert.equal(f.sender("restore_sent",[m]),1);
 assert.equal(f.count("sa_staff_messages"),2);
 }finally{f.db.close();}});
