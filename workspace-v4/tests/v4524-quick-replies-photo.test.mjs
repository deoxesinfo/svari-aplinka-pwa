import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync,readdirSync} from "node:fs";
import {messageCommand} from "../server/message-contract.mjs";
import {answerLabel,answerCounts,QUICK_KINDS} from "../src/lib/quick-replies.mjs";
import {quickAnswerSql,quickAnswerEnqueueSql} from "../server/quick-answer.mjs";
import {quickReplyReady} from "../../server/security/quick-reply-schema.mjs";
import {onRequest} from "../../functions/api/health.js";
import {emptyBootstrapPredicate,EMPTY_BOOTSTRAP_14} from "../../server/security/empty-bootstrap-schema.mjs";
const id=n=>"10000000-0000-4000-8000-"+String(n).padStart(12,"0"),org=id(1),sender=id(2),u=id(3),other=id(4),m=id(5),r=id(6),r2=id(7),stamp="2026-12-05T10:00:00.000Z";
const dir=new URL("../../db/migrations/",import.meta.url),files=readdirSync(dir).filter(x=>x.endsWith(".sql")).sort();
const migration=n=>readFileSync(new URL(files[n-1],dir),"utf8");
function fixture(n=13){const db=new DatabaseSync(":memory:");db.exec("PRAGMA foreign_keys=ON");for(let i=1;i<=n;i++)db.exec(migration(i));return db;}
const binding=db=>({prepare:sql=>({first:async()=>db.prepare(sql).get()})});
test("0014 migration preserves old message, supports new typed modes, and rejects invalid kind",async()=>{
 const db=fixture();try{
 assert.equal(await quickReplyReady(binding(db)),false);
 db.prepare("INSERT INTO sa_organizations(id,name) VALUES(?,?)").run(org,"Fixture");
 for(const user of [sender,u,other]){db.prepare("INSERT INTO sa_users(id,email) VALUES(?,?)").run(user,user+"@example.invalid");db.prepare("INSERT INTO sa_memberships(organization_id,user_id,role,active) VALUES(?,?,'admin',1)").run(org,user);}
 db.prepare("INSERT INTO sa_staff_messages(id,organization_id,sender_id,title,body,kind,created_at) VALUES(?,?,?,?,?,'response',?)").run(m,org,sender,"Old","Text",stamp);
 for(const [rid,user] of [[r,u],[r2,other]])db.prepare("INSERT INTO sa_staff_message_receipts(id,organization_id,message_id,recipient_id) VALUES(?,?,?,?)").run(rid,org,m,user);
 db.exec(migration(14));assert.equal(await quickReplyReady(binding(db)),true);
 assert.equal(db.prepare("SELECT response_mode FROM sa_staff_messages").get().response_mode,"agreement");
 db.exec("UPDATE sa_staff_messages SET response_mode='yes_no'");
 assert.throws(()=>db.exec("UPDATE sa_staff_messages SET kind='info'"));
 const actor="WITH actor AS (SELECT ? AS organizationId,? AS userId,? AS role) ",view="a.role='admin'",due="coalesce(m.scheduled_for,m.created_at)<='2026-12-05T12:00:00.000Z'";
 const answer=(rid,user,kind,choice)=>{const q=quickAnswerSql(actor,view,due,rid,kind,choice,stamp);return db.prepare(q.sql).all(org,user,"admin",...q.args);};
 assert.equal(answer(r,other,"yes_no","yes").length,0);
 assert.equal(answer(r,u,"done","yes").length,0);
 assert.deepEqual(answer(r,u,"yes_no","yes").map(x=>x.id),[r]);
 assert.equal(answer(r,u,"yes_no","no").length,0);
 assert.equal(db.prepare("SELECT response FROM sa_staff_message_receipts WHERE id=?").get(r2).response,null);
 const event=quickAnswerEnqueueSql(actor,view,org,r,"yes_no","yes",stamp);
 db.prepare(event.sql).run(org,other,"admin",...event.args);assert.equal(db.prepare("SELECT count(*) n FROM sa_push_outbox").get().n,0);db.prepare(event.sql).run(org,u,"admin",...event.args);db.prepare(event.sql).run(org,u,"admin",...event.args);
 assert.equal(db.prepare("SELECT count(*) n FROM sa_push_outbox WHERE id=?").get("sa-answer:"+r).n,1);
 assert.equal(db.prepare("SELECT recipient_id FROM sa_push_outbox WHERE id=?").get("sa-answer:"+r).recipient_id,sender);
 db.prepare("INSERT INTO sa_message_sender_hidden(organization_id,message_id,sender_id,hidden_at) VALUES(?,?,?,?)").run(org,m,sender,stamp);
 db.prepare("UPDATE sa_message_sender_hidden SET purged_at=? WHERE message_id=?").run(stamp,m);
 assert.equal(db.prepare("SELECT count(*) n FROM sa_push_outbox WHERE id=?").get("sa-answer:"+r).n,0);
 assert.equal(db.prepare("SELECT count(*) n FROM sa_staff_message_receipts").get().n,2);
 assert.equal(db.prepare("PRAGMA foreign_key_check").all().length,0);
 }finally{db.close();}
});
test("0014 health and bootstrap require full reviewed schema",async()=>{const db=fixture(14);try{const health=()=>onRequest({request:new Request("https://example.invalid/api/health"),env:{SA_DB:binding(db)}});assert.equal((await health()).status,200);assert.equal(await emptyBootstrapPredicate(binding(db)),EMPTY_BOOTSTRAP_14);assert.equal(db.prepare("SELECT CASE WHEN "+EMPTY_BOOTSTRAP_14+" THEN 1 ELSE 0 END AS allowed").get().allowed,1);db.exec("DROP TRIGGER sa_quick_answer_sender_gc");assert.equal((await health()).status,503);}finally{db.close();}});
test("all exact semantic choices, counts, no forged identity",()=>{
 const labels=[["Taip","Ne"],["Atlikta","Neatlikta"],["Dalyvausiu","Nedalyvausiu"]];
 QUICK_KINDS.forEach((kind,i)=>{assert.equal(answerLabel(kind,"sutinku"),labels[i][0]);assert.equal(answerLabel(kind,"nesutinku"),labels[i][1]);assert.equal(messageCommand({action:"quick_answer",id:r,kind,answer:"yes"}).kind,kind);});
 assert.deepEqual(answerCounts([{response:"sutinku"},{response:null},{response:"nesutinku"}]),{yes:1,no:1,pending:1,total:3});
 for(const v of [{action:"quick_answer",id:r,kind:"response",answer:"yes"},{action:"quick_answer",id:r,kind:"done",answer:"yes",userId:u},{action:"quick_answer",id:r,kind:"done",answer:"x"}])assert.throws(()=>messageCommand(v));
});
test("immersive viewer keeps image height independent of controls and supports mouse wheel",()=>{
 const read=p=>readFileSync(new URL(p,import.meta.url),"utf8"),s=read("../src/components/app/PhotoViewer.tsx"),css=read("../src/styles.css");
 assert.match(s,/absolute inset-0 overflow-hidden bg-black/);assert.match(s,/objectFit:"contain"/);assert.match(s,/addEventListener\("wheel",wheel,\{passive:false\}\)/);
 assert.match(css,/\.sa-photo-immersive\{inset:0;width:100vw;height:100dvh/);assert.doesNotMatch(s,/fullScreen&&compact|Rodyti didinimo valdiklius/);assert.match(s,/desktop&&<button/);assert.match(s,/sa-photo-percent/);
});
