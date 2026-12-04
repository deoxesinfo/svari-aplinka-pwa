import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { pbkdf2Sync, createHash } from 'node:crypto';
import { login } from '../../server/sa-v3-login.ts';
import { sessionUser } from '../../server/sa-v3-access.ts';
import { LEGACY_PASSWORD_ALGORITHM as PASSWORD_ALGORITHM } from '../../server/security/password-kdf.ts';
const password='synthetic test phrase ž 🌳', email='worker@example.invalid', salt=Buffer.alloc(32,42);
const hash=salt.toString('hex')+':'+pbkdf2Sync(password,salt,600000,32,'sha256').toString('hex');
const origin='https://test.pages.dev';
function fixture(){
 const db=new DatabaseSync(':memory:');
 db.exec(`CREATE TABLE sa_schema_versions(version TEXT PRIMARY KEY);
 CREATE TABLE sa_users(id TEXT PRIMARY KEY,email TEXT,display_name TEXT,password_hash TEXT,password_algorithm TEXT,suspended_at TEXT,deleted_at TEXT);
 CREATE TABLE sa_memberships(organization_id TEXT,user_id TEXT,role TEXT,active INTEGER);
 CREATE TABLE sa_account_directory(organization_id TEXT,user_id TEXT,suspended_at TEXT,deleted_at TEXT,activation_required INTEGER,activation_completed_at TEXT);
 CREATE TABLE sa_sessions(id TEXT PRIMARY KEY,user_id TEXT,session_token_hash TEXT UNIQUE,expires_at TEXT,revoked_at TEXT);`);
 db.exec(readFileSync(new URL('../../db/migrations/0004_sa_v3_login_throttle.sql',import.meta.url),'utf8'));
 db.prepare('INSERT INTO sa_users VALUES(?,?,?,?,?,NULL,NULL)').run('u',email,'Test',hash,PASSWORD_ALGORITHM);
 db.exec("INSERT INTO sa_memberships VALUES('org','u','worker',1); INSERT INTO sa_account_directory VALUES('org','u',NULL,NULL,0,NULL);");
 let beforeInsert=null;
 const env={SA_LOGIN_ENABLED:'true',SA_LOGIN_RATE_SECRET:'ab'.repeat(32),SA_DB:{prepare(sql){return {bind(...args){const stmt=db.prepare(sql);return {first:async()=>{if(sql.startsWith('INSERT INTO sa_sessions')&&beforeInsert)beforeInsert();return stmt.get(...args)??null}}}}}}};
 const ctx=(body={email,password},headers={},override={})=>({request:new Request(origin+'/api/v3/auth/login',{method:'POST',headers:{origin,'content-type':'application/json','cf-connecting-ip':'192.0.2.1',...headers},body:JSON.stringify(body)}),env:{...env,...override}});
 return {db,ctx,env,beforeInsert(fn){beforeInsert=fn}};
}
const count=db=>db.prepare('SELECT count(*) n FROM sa_sessions').get().n;
test('valid credentials issue opaque session, persist only its hash, existing session reader accepts it',async()=>{const {db,ctx,env}=fixture();try{
 const r=await login(ctx());assert.equal(r.status,200);assert.deepEqual(await r.json(),{ok:true});const cookie=r.headers.get('set-cookie');assert.match(cookie,/HttpOnly; Secure; SameSite=Strict/);const token=cookie.split(';')[0].split('=')[1];const row=db.prepare('SELECT * FROM sa_sessions').get();assert.equal(row.session_token_hash,createHash('sha256').update(token).digest('hex'));assert.doesNotMatch(JSON.stringify(row),new RegExp(token));
 const me=await sessionUser({request:new Request(origin+'/api/v3/me',{headers:{cookie:cookie.split(';')[0]}}),env});assert.equal(me.id,'u');
}finally{db.close()}});
test('disabled, foreign origin, malformed body and missing secret cannot create a session',async()=>{const {db,ctx}=fixture();try{
 for(const [request,status] of [[ctx(undefined,{}, {SA_LOGIN_ENABLED:undefined}),503],[ctx(undefined,{origin:'https://other.invalid'}),403],[ctx({email,password,role:'admin'}),400],[ctx(undefined,{}, {SA_LOGIN_RATE_SECRET:undefined}),503]]){const r=await login(request);assert.equal(r.status,status);assert.equal(r.headers.get('set-cookie'),null);}
 assert.equal(count(db),0);
}finally{db.close()}});
test('unknown email, incorrect password and inactive membership return the same response',async()=>{const {db,ctx}=fixture();try{
 const a=await login(ctx({email:'unknown@example.invalid',password}));const b=await login(ctx({email,password:'incorrect'}));db.exec('UPDATE sa_memberships SET active=0');const c=await login(ctx());for(const r of [a,b,c]){assert.equal(r.status,401);assert.deepEqual(await r.json(),{ok:false,code:'INVALID_CREDENTIALS'});assert.equal(r.headers.get('set-cookie'),null);}assert.equal(count(db),0);
}finally{db.close()}});
test('credential or membership changes between verification and insert cannot mint a session',async()=>{for(const sql of ["UPDATE sa_users SET password_hash='changed'",'UPDATE sa_memberships SET active=0',"UPDATE sa_account_directory SET suspended_at='now'"]){const f=fixture();try{f.beforeInsert(()=>f.db.exec(sql));const r=await login(f.ctx());assert.equal(r.status,401);assert.equal(r.headers.get('set-cookie'),null);assert.equal(count(f.db),0);}finally{f.db.close()}}});
test('exhausted rate budget blocks login before session creation',async()=>{const {db,ctx}=fixture();try{
 db.exec("INSERT INTO sa_login_rate_limits VALUES('global',CAST(strftime('%s','now') AS INTEGER)/600*600,100)");const r=await login(ctx());assert.equal(r.status,429);assert.equal(r.headers.get('retry-after'),'600');assert.equal(count(db),0);
}finally{db.close()}});

test('login route rejects GET and accounts with multiple memberships',async()=>{const {db,ctx,env}=fixture();try{
 const get=await login({request:new Request(origin+'/api/v3/auth/login'),env});assert.equal(get.status,405);
 db.exec("INSERT INTO sa_memberships VALUES('other','u','worker',1)");const r=await login(ctx());assert.equal(r.status,401);assert.equal(r.headers.get('set-cookie'),null);assert.equal(count(db),0);
}finally{db.close()}});
