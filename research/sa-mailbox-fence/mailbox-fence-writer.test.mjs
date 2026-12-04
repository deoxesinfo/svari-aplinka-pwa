import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {fenceInstallSql} from './mailbox-fence-prototype.mjs';
import {writeMailboxBatch,writeMailboxStatement} from '../../workspace-v4/server/mailbox-fence-writer.mjs';
const names=['sa_staff_messages','sa_staff_message_receipts','sa_push_outbox'];
function fixture(){
 const sql=new DatabaseSync(':memory:');
 sql.exec(`PRAGMA foreign_keys=ON; CREATE TABLE sa_staff_messages(id INTEGER PRIMARY KEY,body TEXT); CREATE TABLE sa_staff_message_receipts(id INTEGER PRIMARY KEY,message_id INTEGER REFERENCES sa_staff_messages(id) ON DELETE CASCADE); CREATE TABLE sa_push_outbox(id INTEGER PRIMARY KEY,receipt_id INTEGER REFERENCES sa_staff_message_receipts(id) ON DELETE CASCADE); INSERT INTO sa_staff_messages VALUES(1,'before'); INSERT INTO sa_staff_message_receipts VALUES(1,1); INSERT INTO sa_push_outbox VALUES(1,1);`);
 for(const s of fenceInstallSql(names))sql.exec(s);
 const prep=(query,args=[])=>({query,args,bind(...a){return prep(query,a)}});
 const db={prepare:prep,async batch(stmts){sql.exec('BEGIN IMMEDIATE');try{const results=stmts.map(s=>{const r=sql.prepare(s.query).run(...s.args);return {success:true,meta:{changes:Number(r.changes)}}});sql.exec('COMMIT');return results}catch(e){sql.exec('ROLLBACK');throw e}}};
 const open=()=>sql.exec("UPDATE sa_mailbox_fence_state SET phase='open'");
 const permits=()=>sql.prepare('SELECT count(*) n FROM sa_mailbox_fence_permit').get().n;
 return {sql,db,open,permits};
}
test('invalid table names, duplicate or guard tables rejected',()=>{for(const t of [[],['sa_x','sa_x'],['sa_x; DROP TABLE sa_x'],['sa_mailbox_fence_state'],['sa_mailbox_fence_permit']])assert.throws(()=>fenceInstallSql(t),/FENCE_INVENTORY_INVALID/)});
test('frozen state rejects old writes and new batch',async()=>{const f=fixture();try{assert.throws(()=>f.sql.exec("UPDATE sa_staff_messages SET body='old'"),/SA_FENCE_WRITER_DENIED/);await assert.rejects(writeMailboxBatch(f.db,[f.db.prepare("UPDATE sa_staff_messages SET body='new'")]),/SA_FENCE_CLOSED/);assert.equal(f.permits(),0)}finally{f.sql.close()}});
test('old writes denied even after new writer opens; new results retain original ordering',async()=>{const f=fixture();try{f.open();for(const q of ["INSERT INTO sa_staff_messages VALUES(2,'old')","UPDATE sa_staff_messages SET body='old'","DELETE FROM sa_staff_messages"])assert.throws(()=>f.sql.exec(q),/SA_FENCE_WRITER_DENIED/);const r=await writeMailboxBatch(f.db,[f.db.prepare("UPDATE sa_staff_messages SET body=? WHERE id=1").bind('new'),f.db.prepare("UPDATE sa_staff_messages SET body='noop' WHERE id=99")]);assert.deepEqual(r.map(x=>x.meta.changes),[1,0]);assert.equal(f.permits(),0);assert.equal(f.sql.prepare('SELECT body FROM sa_staff_messages').get().body,'new')}finally{f.sql.close()}});
test('foreign key cascade is allowed only inside reviewed batch',async()=>{const f=fixture();try{f.open();await writeMailboxBatch(f.db,[f.db.prepare('DELETE FROM sa_staff_messages WHERE id=1')]);for(const t of names)assert.equal(f.sql.prepare('SELECT count(*) n FROM '+t).get().n,0);assert.equal(f.permits(),0)}finally{f.sql.close()}});
test('failed statement rolls back prior mutation and permit',async()=>{const f=fixture();try{f.open();await assert.rejects(writeMailboxBatch(f.db,[f.db.prepare("UPDATE sa_staff_messages SET body='new'"),f.db.prepare('INSERT INTO sa_staff_message_receipts VALUES(2,999)')]));assert.equal(f.sql.prepare('SELECT body FROM sa_staff_messages').get().body,'before');assert.equal(f.permits(),0);assert.throws(()=>f.sql.exec('DELETE FROM sa_staff_messages'),/SA_FENCE_WRITER_DENIED/)}finally{f.sql.close()}});
test('missing schema and mismatched epoch fail closed',async()=>{const f=fixture();try{f.open();f.sql.exec("UPDATE sa_mailbox_fence_state SET epoch='different'");await assert.rejects(writeMailboxBatch(f.db,[f.db.prepare("UPDATE sa_staff_messages SET body='new'")]),/SA_FENCE_CLOSED/);f.sql.exec('DROP TABLE sa_mailbox_fence_permit');await assert.rejects(writeMailboxBatch(f.db,[f.db.prepare("UPDATE sa_staff_messages SET body='new'")]));assert.equal(f.sql.prepare('SELECT body FROM sa_staff_messages').get().body,'before')}finally{f.sql.close()}});
test('ambiguous result rejected with no automatic retry',async()=>{let calls=0;const db={prepare:()=>({bind:()=>({})}),batch:async()=>{calls++;return [{success:true}]}};await assert.rejects(writeMailboxBatch(db,[{}]),/MAILBOX_FENCE_BATCH_UNCONFIRMED/);assert.equal(calls,1)});

test('single statement helper retains changes and native result shape',async()=>{const f=fixture();try{f.open();const r=await writeMailboxStatement(f.db,f.db.prepare("UPDATE sa_staff_messages SET body=? WHERE id=1").bind('new'));assert.deepEqual(r,{success:true,meta:{changes:1}});assert.equal(f.permits(),0)}finally{f.sql.close()}});
test('invalid empty writes are rejected before database use',async()=>{let calls=0;const db={prepare:()=>{calls++;return {}},batch:async()=>{calls++}};await assert.rejects(writeMailboxBatch(db,[]),/MAILBOX_FENCE_BATCH_INVALID/);assert.equal(calls,0)});
