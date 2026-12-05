import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync,readdirSync} from "node:fs";
import {recipientPurgeSql,confirmedMailboxIds,senderMailboxSql} from "../server/message-mailbox.mjs";
import {messageCommand} from "../server/message-contract.mjs";
import {fenceInstallSql} from "../../research/sa-mailbox-fence/mailbox-fence-prototype.mjs";
import {writeMailboxBatch,writeMailboxStatement} from "../server/mailbox-fence-writer.mjs";
const id=n=>"10000000-0000-4000-8000-"+String(n).padStart(12,"0"),org=id(1),a=id(2),b=id(3),c=id(4),now="2026-12-04T10:00:00.000Z";
const actor="WITH actor AS (SELECT ? AS organizationId,? AS userId,? AS role) ",edit="a.role='admin'",due="coalesce(m.scheduled_for,m.created_at)<='2026-12-05T12:00:00.000Z'";
const tables="sa_message_reminders sa_message_sender_hidden sa_message_thread_replies sa_notifications sa_push_outbox sa_staff_message_purge_audit sa_staff_message_receipts sa_staff_messages".split(" ");
function fixture(n=16){
 const db=new DatabaseSync(":memory:");db.exec("PRAGMA foreign_keys=ON");
 const dir=new URL("../../db/migrations/",import.meta.url);
 for(const name of readdirSync(dir).filter(n=>n.endsWith(".sql")).sort())db.exec(readFileSync(new URL(name,dir),"utf8"));
 const run=(s,...args)=>db.prepare(s).run(...args),get=(s,...args)=>db.prepare(s).get(...args),all=(s,...args)=>db.prepare(s).all(...args);
 run("INSERT INTO sa_organizations(id,name) VALUES(?,?)",org,"Fixture");
 for(const u of [a,b,c]){run("INSERT INTO sa_users(id,email) VALUES(?,?)",u,u+"@example.invalid");run("INSERT INTO sa_memberships(organization_id,user_id,role,active) VALUES(?,?,'admin',1)",org,u);}
 const ids=[],ms=[],others=[];
 for(let i=0;i<n;i++){
  const m=id(100+i),r=id(200+i),other=id(300+i);ids.push(r);ms.push(m);others.push(other);
  run("INSERT INTO sa_staff_messages(id,organization_id,sender_id,title,body,kind,created_at) VALUES(?,?,?,?,?,'info',?)",m,org,a,"Original","Text",now);
  run("INSERT INTO sa_staff_message_receipts(id,organization_id,message_id,recipient_id,hidden_at) VALUES(?,?,?,?,?)",r,org,m,b,now);
  run("INSERT INTO sa_staff_message_receipts(id,organization_id,message_id,recipient_id) VALUES(?,?,?,?)",other,org,m,c);
  run("UPDATE sa_staff_message_receipts SET hidden_at=NULL WHERE id=?",r);
  run("INSERT INTO sa_message_thread_replies(id,receipt_id,organization_id,message_id,author_id,side,slot,text,created_at) VALUES(?,?,?,?,?,'recipient',1,'Reply',?)",id(400+i),r,org,m,b,now);
  run("UPDATE sa_staff_message_receipts SET hidden_at=? WHERE id=?",now,r);
 }
 for(const sql of fenceInstallSql(tables))db.exec(sql);
 db.exec("UPDATE sa_mailbox_fence_state SET phase='open' WHERE id=1");
 const binding={prepare:sql=>({bind:(...args)=>({execute:()=>{
  const before=get("SELECT total_changes() n").n;
  const results=/ RETURNING /i.test(sql)?all(sql,...args):(run(sql,...args),[]);
  // Reproduce D1 counters including trigger side effects.
  return {success:true,results,meta:{changes:get("SELECT total_changes() n").n-before}};
 }})}),batch:async statements=>{db.exec("BEGIN IMMEDIATE");try{const results=statements.map(s=>s.execute());db.exec("COMMIT");return results;}catch(e){db.exec("ROLLBACK");throw e;}}};
 const purge=(ids,user=b,tenant=org,role="admin")=>writeMailboxBatch(binding,recipientPurgeSql(actor,edit,due,ids,now).map(q=>binding.prepare(q.sql).bind(tenant,user,role,...q.args)));
 const sender=(action,ids=ms)=>{const q=senderMailboxSql(actor,edit,due,action,ids,now);return writeMailboxStatement(binding,binding.prepare(q.sql+(action==="purge_sent"?" RETURNING message_id":"")).bind(org,a,"admin",...q.args));};
 return {db,run,get,all,ids,ms,others,purge,sender,count:t=>get("SELECT count(*) n FROM "+t).n};
}
const wrap=fn=>async()=>{const f=fixture();try{await fn(f);assert.equal(f.count("sa_mailbox_fence_permit"),0);assert.deepEqual(f.all("PRAGMA foreign_key_check"),[]);}finally{f.db.close();}};
test("purge all 16 receipts in one guarded transaction, exact IDs despite cascades, other recipient and sender history remain",wrap(async f=>{
 const out=await f.purge(f.ids);assert.ok(out.every(r=>confirmedMailboxIds(r,f.ids)));
 assert.ok(out[1].meta.changes>16);
 assert.equal(f.count("sa_staff_message_receipts"),16);assert.equal(f.count("sa_staff_message_purge_audit"),16);assert.equal(f.count("sa_staff_messages"),16);
 assert.deepEqual(f.all("SELECT id FROM sa_staff_message_receipts ORDER BY id").map(r=>r.id),f.others);
 assert.equal(JSON.parse(f.get("SELECT retained_thread_json FROM sa_staff_message_purge_audit WHERE id=?",f.ids[0]).retained_thread_json)[0].text,"Reply");
}));
test("foreign, stale, unhidden, wrong tenant, and read-only IDs fail closed for entire selected group",wrap(async f=>{
 for(const [ids,user,tenant,role] of [[[f.ids[0],f.others[1]],b,org,"admin"],[[f.ids[0],id(999)],b,org,"admin"],[f.ids,c,org,"admin"],[f.ids,b,id(999),"admin"],[f.ids,b,org,"worker"]]){
  const out=await f.purge(ids,user,tenant,role);assert.ok(out.every(r=>!confirmedMailboxIds(r,ids)));assert.equal(f.count("sa_staff_message_receipts"),32);assert.equal(f.count("sa_staff_message_purge_audit"),0);
 }
}));
test("sender purge after recipient group preserves remaining recipient; returned IDs not trigger counters",wrap(async f=>{
 await f.purge(f.ids);await f.sender("hide_sent");const out=await f.sender("purge_sent");
 assert.ok(confirmedMailboxIds(out,f.ms,"message_id"));assert.ok(out.meta.changes>16);assert.equal(f.count("sa_staff_message_receipts"),16);assert.equal(f.count("sa_staff_messages"),16);
 assert.equal(f.count("sa_staff_message_purge_audit"),0);
}));
test("bulk command bounds and explicit confirmation",()=>{
 const ids=Array.from({length:50},(_,i)=>id(100+i));
 assert.deepEqual(messageCommand({action:"purge_received",ids,confirmed:true}).ids,ids);
 for(const v of [{action:"purge_received",ids:[...ids,id(999)],confirmed:true},{action:"purge_received",ids:[ids[0],ids[0]],confirmed:true},{action:"purge_received",ids,confirmed:false},{action:"purge_received",ids,confirmed:true,userId:b}])assert.throws(()=>messageCommand(v));
});
test("separate trash navigation and exact selection",()=>{
 const read=p=>readFileSync(new URL(p,import.meta.url),"utf8"),inbox=read("../src/components/app/StaffInbox.tsx"),page=read("../src/routes/messages-candidate.tsx");
 assert.match(page,/Grįžti į žinutes/);assert.match(page,/Gautos ištrintos/);assert.match(page,/Išsiųstos ištrintos/);
 assert.match(inbox,/purgeReceivedStaffMessages\(org,chunk\)/);assert.match(inbox,/visibleMarked/);assert.match(inbox,/busyRef\.current/);
});
