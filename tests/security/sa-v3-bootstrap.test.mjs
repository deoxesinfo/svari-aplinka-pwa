import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { createHash } from 'node:crypto';
import { provisionInitialAdmin } from '../../server/sa-v3-bootstrap.ts';
import { verifyPassword } from '../../server/security/password-kdf.ts';
const input={token:'A'.repeat(43),email:'owner@example.invalid',password:'synthetic test password ž',name:'Test owner',organizationName:'Test organization'};
const grant=()=>({enabled:'true',tokenSha256:createHash('sha256').update(input.token).digest('hex'),expectedEmail:input.email,expiresAt:new Date(Date.now()+600000).toISOString()});
function fixture(){
 const db=new DatabaseSync(':memory:');
 db.exec(`PRAGMA foreign_keys=ON;
 CREATE TABLE sa_organizations(id TEXT PRIMARY KEY NOT NULL,name TEXT NOT NULL);
 CREATE TABLE sa_users(id TEXT PRIMARY KEY NOT NULL,email TEXT NOT NULL UNIQUE,display_name TEXT,password_hash TEXT,password_algorithm TEXT);
 CREATE TABLE sa_memberships(organization_id TEXT REFERENCES sa_organizations(id),user_id TEXT REFERENCES sa_users(id),role TEXT,active INTEGER,PRIMARY KEY(organization_id,user_id));
 CREATE TABLE sa_sessions(id TEXT PRIMARY KEY);
 CREATE TABLE sa_account_directory(organization_id TEXT,user_id TEXT,email TEXT,display_name TEXT,activation_required INTEGER,activation_completed_at TEXT,FOREIGN KEY(organization_id,user_id) REFERENCES sa_memberships(organization_id,user_id));`);
 const binding={prepare(sql){return {bind(...args){return {sql,args}}}},async batch(statements){db.exec('BEGIN');try{const result=statements.map(({sql,args})=>({success:true,meta:{changes:Number(db.prepare(sql).run(...args).changes)}}));db.exec('COMMIT');return result;}catch(e){db.exec('ROLLBACK');throw e;}}};
 return {db,binding};
}
const users=db=>db.prepare('SELECT count(*) n FROM sa_users').get().n;
test('creates initial admin only, hashed password, active membership, no session',async()=>{const {db,binding}=fixture();try{
 const r=await provisionInitialAdmin(binding,grant(),input);assert.equal(r.ok,true);const u=db.prepare('SELECT * FROM sa_users').get();assert.equal(u.id,r.userId);assert.notEqual(u.password_hash,input.password);assert.equal(await verifyPassword(input.password,u.password_algorithm,u.password_hash),true);
 assert.equal(db.prepare('SELECT role FROM sa_memberships').get().role,'admin');assert.equal(db.prepare('SELECT activation_required FROM sa_account_directory').get().activation_required,0);assert.equal(db.prepare('SELECT count(*) n FROM sa_sessions').get().n,0);
 const second=await provisionInitialAdmin(binding,grant(),input);assert.equal(second.ok,false);assert.equal(users(db),1);
}finally{db.close()}});
test('disabled, expired, wrong token, wrong email and invalid password never write',async()=>{const {db,binding}=fixture();try{
 for(const [g,i] of [[{...grant(),enabled:'false'},input],[{...grant(),expiresAt:'2020-01-01'},input],[grant(),{...input,token:'B'.repeat(43)}],[grant(),{...input,email:'other@example.invalid'}],[grant(),{...input,password:'short'}]])assert.equal((await provisionInitialAdmin(binding,g,i)).ok,false);
 assert.equal(users(db),0);
}finally{db.close()}});
test('two concurrent attempts can produce exactly one admin',async()=>{const {db,binding}=fixture();try{const results=await Promise.all([provisionInitialAdmin(binding,grant(),input),provisionInitialAdmin(binding,grant(),input)]);assert.equal(results.filter(r=>r.ok).length,1);assert.equal(users(db),1);}finally{db.close()}});
test('partial batch failure rolls back organization and user',async()=>{const {db,binding}=fixture();try{db.exec("CREATE TRIGGER reject_directory BEFORE INSERT ON sa_account_directory BEGIN SELECT RAISE(ABORT,'test'); END;");assert.equal((await provisionInitialAdmin(binding,grant(),input)).ok,false);assert.equal(users(db),0);assert.equal(db.prepare('SELECT count(*) n FROM sa_organizations').get().n,0);}finally{db.close()}});
test('existing organization without users blocks clean start',async()=>{const {db,binding}=fixture();try{db.exec("INSERT INTO sa_organizations VALUES('old','Existing');");assert.equal((await provisionInitialAdmin(binding,grant(),input)).ok,false);assert.equal(users(db),0);}finally{db.close()}});
