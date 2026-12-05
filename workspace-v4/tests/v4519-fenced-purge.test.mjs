import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {createFenceTestBinding} from './mailbox-fence-fixture.mjs';
import {fenceInstallSql} from '../../research/sa-mailbox-fence/mailbox-fence-prototype.mjs';
import {writeMailboxBatch,writeMailboxStatement} from '../server/mailbox-fence-writer.mjs';
const tables='sa_message_reminders sa_message_sender_hidden sa_message_thread_replies sa_notifications sa_push_outbox sa_staff_message_purge_audit sa_staff_message_receipts sa_staff_messages'.split(' ');
const stamp='2026-12-01T10:00:00.000Z';
const migration=name=>readFileSync(new URL('../../db/migrations/'+name+'.sql',import.meta.url),'utf8');
function fixture(){
 const sqlite=new DatabaseSync(':memory:');sqlite.exec('PRAGMA foreign_keys=ON');
 // Synthetic legacy schema matches the columns and relationships used by the real migrations.
 sqlite.exec(`CREATE TABLE sa_organizations(id TEXT PRIMARY KEY);
 CREATE TABLE sa_memberships(organization_id TEXT,user_id TEXT,PRIMARY KEY(organization_id,user_id));
 CREATE TABLE sa_staff_messages(id TEXT,organization_id TEXT,sender_id TEXT,scheduled_for TEXT,created_at TEXT,deleted_at TEXT,UNIQUE(organization_id,id));
 CREATE TABLE sa_staff_message_receipts(id TEXT PRIMARY KEY,organization_id TEXT,message_id TEXT,recipient_id TEXT,read_at TEXT,replied_at TEXT,hidden_at TEXT,reply_text TEXT,response TEXT,responded_at TEXT);
 CREATE TABLE sa_staff_message_purge_audit(id TEXT PRIMARY KEY,organization_id TEXT,message_id TEXT,recipient_id TEXT,read_at TEXT,response TEXT,responded_at TEXT,replied_at TEXT,purged_at TEXT);
 CREATE TABLE sa_message_reminders(id TEXT PRIMARY KEY,organization_id TEXT,message_id TEXT,recipient_id TEXT,remind_at TEXT,sent_at TEXT);
 CREATE TABLE sa_notifications(id TEXT PRIMARY KEY,organization_id TEXT,user_id TEXT,type TEXT,target_path TEXT);
 CREATE TABLE sa_push_outbox(id TEXT PRIMARY KEY,organization_id TEXT,recipient_id TEXT,message_id TEXT,title TEXT,body TEXT,target_path TEXT,available_at TEXT,status TEXT DEFAULT 'pending',attempt_count INT DEFAULT 0,processed_at TEXT,last_error_code TEXT);
 CREATE TABLE sa_schema_versions(version TEXT PRIMARY KEY);
 INSERT INTO sa_schema_versions VALUES('0010');`);
 sqlite.exec(migration('0011_sa_v4512_threads_templates'));
 const sql12=migration('0012_sa_v4519_mailbox_isolation');
 assert.equal(createHash('sha256').update(sql12).digest('hex'),'7caa4687d55303bbef58a17f2d138713c572626a9d60d2da785f8a9e15b3ebbd');
 sqlite.exec(sql12);
 const run=(s,...a)=>sqlite.prepare(s).run(...a),get=(s,...a)=>sqlite.prepare(s).get(...a),all=(s,...a)=>sqlite.prepare(s).all(...a);
 run('INSERT INTO sa_organizations VALUES(?)','o');for(const u of ['a','b','c'])run('INSERT INTO sa_memberships VALUES(?,?)','o',u);
 run('INSERT INTO sa_staff_messages VALUES(?,?,?,?,?,NULL)','m','o','a',stamp,stamp);
 for(const [id,u] of [['rb','b'],['rc','c']])run('INSERT INTO sa_staff_message_receipts(id,organization_id,message_id,recipient_id) VALUES(?,?,?,?)',id,'o','m',u);
 for(const [id,r,u,side,slot,recipient] of [['tb','rb','b','recipient',1,'a'],['ts','rb','a','sender',1,'b'],['tc','rc','c','recipient',1,'a']]){
  run('INSERT INTO sa_message_thread_replies(id,receipt_id,organization_id,message_id,author_id,side,slot,text,created_at) VALUES(?,?,?,?,?,?,?,?,?)',id,r,'o','m',u,side,slot,id,stamp);
  run('INSERT INTO sa_push_outbox(id,organization_id,recipient_id,message_id,title,body,target_path,available_at) VALUES(?,?,?,?,?,?,?,?)','sa-thread:'+id,'o',recipient,'m','title','','/',stamp);
 }
 for(const sql of fenceInstallSql(tables))sqlite.exec(sql);
 sqlite.exec("UPDATE sa_mailbox_fence_state SET phase='open' WHERE id=1");
 const db=createFenceTestBinding(sqlite),stmt=(s,...a)=>db.prepare(s).bind(...a);
 const hide=id=>stmt('UPDATE sa_staff_message_receipts SET hidden_at=? WHERE id=?',stamp,id);
 const audit=(id,u)=>stmt('INSERT INTO sa_staff_message_purge_audit(id,organization_id,message_id,recipient_id,purged_at) VALUES(?,?,?,?,?)',id,'o','m',u,stamp);
 const del=id=>stmt('DELETE FROM sa_staff_message_receipts WHERE id=?',id);
 const purge=async(id,u)=>{assert.equal((await writeMailboxStatement(db,hide(id))).meta.changes,1);const result=await writeMailboxBatch(db,[audit(id,u),del(id)]);assert.deepEqual(result.map(x=>x.meta.changes),[1,1]);};
 const senderPurge=async()=>{await writeMailboxStatement(db,stmt('INSERT INTO sa_message_sender_hidden(organization_id,message_id,sender_id,hidden_at) VALUES(?,?,?,?)','o','m','a',stamp));await writeMailboxStatement(db,stmt('UPDATE sa_message_sender_hidden SET purged_at=? WHERE organization_id=? AND message_id=? AND sender_id=?',stamp,'o','m','a'));};
 const count=t=>get('SELECT count(*) n FROM '+t).n;
 return {sqlite,db,stmt,hide,audit,del,purge,senderPurge,get,all,count,run};
}
const withFixture=fn=>async()=>{const f=fixture();try{await fn(f);assert.equal(f.count('sa_mailbox_fence_permit'),0);assert.deepEqual(f.all('PRAGMA foreign_key_check'),[]);}finally{f.sqlite.close();}};
test('guarded receipt purge retains the remaining sender archive and its pending push',withFixture(async f=>{
 await f.purge('rb','b');
 assert.equal(f.count('sa_staff_messages'),1);assert.equal(f.count('sa_staff_message_receipts'),1);
 const a=f.get("SELECT retained_thread_json FROM sa_staff_message_purge_audit WHERE id='rb'");
 assert.deepEqual(JSON.parse(a.retained_thread_json).map(t=>t.id).sort(),['tb','ts']);
 assert.deepEqual(f.all('SELECT id FROM sa_push_outbox ORDER BY id').map(x=>x.id),['sa-thread:tb','sa-thread:tc']);
 assert.equal(f.get("SELECT id FROM sa_staff_message_receipts WHERE recipient_id='c'").id,'rc');
}));
test('recipient purge then permanent sender deletion preserves the other recipient until last purge',withFixture(async f=>{
 await f.purge('rb','b');await f.senderPurge();
 assert.equal(f.count('sa_staff_message_purge_audit'),0);assert.equal(f.count('sa_staff_messages'),1);assert.equal(f.count('sa_staff_message_receipts'),1);
 await f.purge('rc','c');
 for(const t of tables)assert.equal(f.count(t),0,t);
}));
test('sender permanent deletion first preserves both recipient histories until both purge',withFixture(async f=>{
 await f.senderPurge();assert.equal(f.count('sa_staff_message_receipts'),2);assert.equal(f.count('sa_staff_messages'),1);
 await f.purge('rb','b');assert.equal(f.count('sa_staff_message_receipts'),1);assert.equal(f.count('sa_staff_message_purge_audit'),0);assert.equal(f.count('sa_staff_messages'),1);
 await f.purge('rc','c');for(const t of tables)assert.equal(f.count(t),0,t);
}));
test('failed guarded purge rolls back the archive, cascading deletes, and permit',withFixture(async f=>{
 await assert.rejects(writeMailboxBatch(f.db,[f.hide('rb'),f.audit('rb','b'),f.del('rb'),f.stmt("INSERT INTO sa_message_thread_replies(id) VALUES('invalid')")]));
 assert.equal(f.count('sa_staff_message_receipts'),2);assert.equal(f.count('sa_staff_message_purge_audit'),0);assert.equal(f.count('sa_message_thread_replies'),3);assert.equal(f.count('sa_push_outbox'),3);
 assert.equal(f.get("SELECT hidden_at FROM sa_staff_message_receipts WHERE id='rb'").hidden_at,null);
}));
test('frozen state denies compatible writes, while legacy writes remain denied even when open',withFixture(async f=>{
 assert.throws(()=>f.run("DELETE FROM sa_staff_message_receipts WHERE id='rb'"),/SA_FENCE_WRITER_DENIED/);
 f.sqlite.exec("UPDATE sa_mailbox_fence_state SET phase='frozen' WHERE id=1");
 await assert.rejects(writeMailboxBatch(f.db,[f.hide('rb'),f.audit('rb','b'),f.del('rb')]),/SA_FENCE_CLOSED/);
 assert.equal(f.count('sa_staff_message_receipts'),2);assert.equal(f.count('sa_staff_message_purge_audit'),0);
}));
test('permanent sender deletion cannot be restored by a compatible or legacy writer',withFixture(async f=>{
 await f.senderPurge();assert.throws(()=>f.run("DELETE FROM sa_message_sender_hidden WHERE message_id='m'"),/SA_FENCE_WRITER_DENIED/);
 await assert.rejects(writeMailboxStatement(f.db,f.stmt("UPDATE sa_message_sender_hidden SET purged_at=NULL WHERE message_id='m'")),/SA_MAILBOX_ALREADY_PURGED/);
 assert.equal(f.get("SELECT purged_at FROM sa_message_sender_hidden WHERE message_id='m'").purged_at,stamp);
}));
