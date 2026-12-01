import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {reserveLoginBudget,RESERVE_LOGIN_ATTEMPT_SQL} from '../../server/security/login-throttle.ts';
const secret='ab'.repeat(32),email='test@example.invalid',ip='192.0.2.1';
function fixture(){
 const db=new DatabaseSync(':memory:');
 db.exec('CREATE TABLE sa_schema_versions(version TEXT PRIMARY KEY)');
 db.exec(readFileSync(new URL('../../db/migrations/0004_sa_v3_login_throttle.sql',import.meta.url),'utf8'));
 const binding={prepare(sql){return {bind(...args){return {first:async()=>db.prepare(sql).get(...args)??null}}}}};
 return {db,binding};
}
test('concurrent email attempts admit eight, no raw email or IP stored',async()=>{
 const {db,binding}=fixture();try{
 const calls=await Promise.all(Array.from({length:12},()=>reserveLoginBudget(binding,secret,ip,email)));
 assert.equal(calls.filter(r=>r.allowed).length,8);assert.equal(calls.filter(r=>!r.allowed&&r.status===429).length,4);
 const rows=db.prepare('SELECT * FROM sa_login_rate_limits').all();assert.equal(rows.length,3);assert.ok(!JSON.stringify(rows).includes(email));assert.ok(!JSON.stringify(rows).includes(ip));
 }finally{db.close()}
});
test('global limit saturates without further writes',()=>{
 const {db}=fixture();try{
 const s=db.prepare(RESERVE_LOGIN_ATTEMPT_SQL);for(let i=1;i<=100;i++)assert.equal(s.get('global',100).attempts,i);
 assert.equal(s.get('global',100),undefined);assert.equal(db.prepare("SELECT attempts FROM sa_login_rate_limits WHERE scope_key='global'").get().attempts,100);
 }finally{db.close()}
});
test('database clock resets expired counters in place and refuses clock rollback',()=>{
 const {db}=fixture();try{
 db.prepare('INSERT INTO sa_login_rate_limits VALUES (?,?,?)').run('email:0001',0,8);
 assert.equal(db.prepare(RESERVE_LOGIN_ATTEMPT_SQL).get('email:0001',8).attempts,1);
 db.prepare('UPDATE sa_login_rate_limits SET window_start=9999999999').run();
 assert.equal(db.prepare(RESERVE_LOGIN_ATTEMPT_SQL).get('email:0001',8),undefined);
 assert.equal(db.prepare('SELECT count(*) n FROM sa_login_rate_limits').get().n,1);
 }finally{db.close()}
});
test('missing secret, IP, database failure and unnormalized email fail closed',async()=>{
 const {db,binding}=fixture();try{
 for(const [b,s,i,e] of [[binding,'bad',ip,email],[binding,secret,'',email],[binding,secret,ip,'TEST@example.invalid'],[undefined,secret,ip,email],[{prepare(){throw Error('offline')}},secret,ip,email]])assert.deepEqual(await reserveLoginBudget(b,s,i,e),{allowed:false,status:503,retryAfter:60});
 assert.equal(db.prepare('SELECT count(*) n FROM sa_login_rate_limits').get().n,0);
 }finally{db.close()}
});
test('scope keyspace is strictly bounded to global plus 8192 slots each',()=>{
 const {db}=fixture();try{
 const s=db.prepare('INSERT INTO sa_login_rate_limits VALUES (?,?,?)');
 for(const key of ['ip:2000','email:ffff','global:0','unknown','ip:000g','email:001','ip:0000x'])assert.throws(()=>s.run(key,0,1));
 for(const key of ['global','ip:0000','ip:1fff','email:0000','email:1fff'])s.run(key,0,1);
 assert.equal(db.prepare('SELECT count(*) n FROM sa_login_rate_limits').get().n,5);
 }finally{db.close()}
});
test('IP limits across emails and global denial prevent new counter rows',async()=>{
 const {db,binding}=fixture();try{
 for(let i=0;i<30;i++)assert.equal((await reserveLoginBudget(binding,secret,ip,'a'+i+'@example.invalid')).allowed,true);
 assert.equal((await reserveLoginBudget(binding,secret,ip,'new@example.invalid')).allowed,false);
 db.prepare("UPDATE sa_login_rate_limits SET attempts=100 WHERE scope_key='global'").run();
 const before=db.prepare('SELECT count(*) n FROM sa_login_rate_limits').get().n;
 assert.equal((await reserveLoginBudget(binding,secret,'192.0.2.2','new@example.invalid')).allowed,false);
 assert.equal(db.prepare('SELECT count(*) n FROM sa_login_rate_limits').get().n,before);
 }finally{db.close()}
});
