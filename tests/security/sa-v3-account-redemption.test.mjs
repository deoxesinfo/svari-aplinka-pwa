import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {redeemAccountToken} from "../../server/sa-v3-account-redemption.ts";
import {verifyPassword} from "../../server/security/password-kdf.ts";
import {sendAccountTokenEmail} from "../../server/sa-v3-account-mail.ts";
const org="11111111-2222-4333-8444-555555555555",user="44444444-5555-4666-8777-888888888888",id="55555555-6666-4777-8888-999999999999",token="A".repeat(43),password="Synthetic new password ž";
function fixture(purpose="invite"){
 const db=new DatabaseSync(":memory:");db.exec("PRAGMA foreign_keys=ON");
 for(const file of ["0001_sa_v3_core","0002_sa_v3_messaging_photos","0003_sa_v3_compatibility"])db.exec(readFileSync(new URL("../../db/migrations/"+file+".sql",import.meta.url),"utf8"));
 db.prepare("INSERT INTO sa_organizations(id,name) VALUES(?,?)").run(org,"Test");
 db.prepare("INSERT INTO sa_users(id,email,password_hash,password_algorithm) VALUES(?,?,?,?)").run(user,"worker@example.invalid",purpose==="invite"?null:"old",purpose==="invite"?null:"old");
 db.prepare("INSERT INTO sa_memberships(organization_id,user_id,role,active) VALUES(?,?,'worker',1)").run(org,user);
 db.prepare("INSERT INTO sa_account_directory(organization_id,user_id,email,activation_required,activation_completed_at) VALUES(?,?,?,1,?)").run(org,user,"worker@example.invalid",purpose==="invite"?null:"2026-01-01");
 db.prepare("INSERT INTO sa_account_tokens(id,organization_id,user_id,purpose,token_hash,expires_at) VALUES(?,?,?,?,?,?)").run(id,org,user,purpose,createHash("sha256").update(token).digest("hex"),"2099-12-31T23:59:59.999Z");
 db.prepare("INSERT INTO sa_sessions(id,user_id,session_token_hash,expires_at) VALUES(?,?,?,?)").run("old-session",user,"old","2099-12-31T23:59:59.999Z");
 const binding={prepare(sql){return {bind(...args){return {sql,args,first:async()=>db.prepare(sql).get(...args)??null}}}},async batch(stmts){db.exec("BEGIN");try{const result=stmts.map(({sql,args})=>({success:true,meta:{changes:Number(db.prepare(sql).run(...args).changes)}}));db.exec("COMMIT");return result}catch(e){db.exec("ROLLBACK");throw e}}};
 return {db,binding};
}
test("invite redeemed once, password hashed, activated, old sessions revoked",async()=>{const {db,binding}=fixture();try{
 assert.equal((await redeemAccountToken(binding,"true","invite",token,password)).ok,true);
 const u=db.prepare("SELECT * FROM sa_users").get();assert.equal(await verifyPassword(password,u.password_algorithm,u.password_hash),true);
 assert.ok(db.prepare("SELECT activation_completed_at FROM sa_account_directory").get().activation_completed_at);
 assert.ok(db.prepare("SELECT revoked_at FROM sa_sessions").get().revoked_at);
 assert.ok(db.prepare("SELECT used_at FROM sa_account_tokens").get().used_at);
 assert.equal((await redeemAccountToken(binding,"true","invite",token,password)).ok,false);
}finally{db.close()}});
test("reset is atomic, concurrent redemption succeeds once",async()=>{const {db,binding}=fixture("reset_password");try{
 const results=await Promise.all([redeemAccountToken(binding,"true","reset_password",token,password),redeemAccountToken(binding,"true","reset_password",token,password)]);
 assert.equal(results.filter(r=>r.ok).length,1);assert.equal(db.prepare("SELECT count(*) n FROM sa_account_lifecycle_events").get().n,1);
 assert.ok(db.prepare("SELECT revoked_at FROM sa_sessions").get().revoked_at);
}finally{db.close()}});
test("disabled, wrong purpose, expired and suspended target deny redemption",async()=>{const {db,binding}=fixture();try{
 assert.equal((await redeemAccountToken(binding,"false","invite",token,password)).ok,false);
 assert.equal((await redeemAccountToken(binding,"true","reset_password",token,password)).ok,false);
 db.exec("UPDATE sa_account_tokens SET expires_at='2020-01-01'");
 assert.equal((await redeemAccountToken(binding,"true","invite",token,password)).ok,false);
 db.exec("UPDATE sa_account_tokens SET expires_at='2099-01-01'; UPDATE sa_users SET suspended_at='2026-01-01'");
 assert.equal((await redeemAccountToken(binding,"true","invite",token,password)).ok,false);
 assert.equal(db.prepare("SELECT password_hash FROM sa_users").get().password_hash,null);
}finally{db.close()}});
test("batch failure rolls back token, password and audit",async()=>{const {db,binding}=fixture();try{
 db.exec("CREATE TRIGGER reject_update BEFORE UPDATE ON sa_sessions BEGIN SELECT RAISE(ABORT,'test'); END");
 assert.equal((await redeemAccountToken(binding,"true","invite",token,password)).ok,false);
 assert.equal(db.prepare("SELECT password_hash FROM sa_users").get().password_hash,null);
 assert.equal(db.prepare("SELECT used_at FROM sa_account_tokens").get().used_at,null);
 assert.equal(db.prepare("SELECT count(*) n FROM sa_account_lifecycle_events").get().n,0);
}finally{db.close()}});
test("mail disabled never invokes provider",async()=>{assert.equal((await sendAccountTokenEmail(undefined,{},"invite",id,token)).ok,false)});

test("redeem creates secure session in same atomic batch and invalidates old token",async()=>{const {db,binding}=fixture();try{
 const r=await redeemAccountToken(binding,"true","invite",token,"a".repeat(12),true);assert.equal(r.ok,true);assert.match(r.sessionToken,/^[A-Za-z0-9_-]{43}$/);assert.equal(r.email,"worker@example.invalid");
 const live=db.prepare("SELECT session_token_hash FROM sa_sessions WHERE revoked_at IS NULL").all();assert.equal(live.length,1);assert.equal(live[0].session_token_hash,createHash("sha256").update(r.sessionToken).digest("hex"));
 assert.equal((await redeemAccountToken(binding,"true","invite",token,password,true)).ok,false);
}finally{db.close()}});
test("session insertion error rolls back redemption",async()=>{const {db,binding}=fixture();try{
 db.exec("CREATE TRIGGER reject_insert BEFORE INSERT ON sa_sessions BEGIN SELECT RAISE(ABORT,'test'); END");
 assert.equal((await redeemAccountToken(binding,"true","invite",token,password,true)).ok,false);
 assert.equal(db.prepare("SELECT password_hash FROM sa_users").get().password_hash,null);
 assert.equal(db.prepare("SELECT used_at FROM sa_account_tokens").get().used_at,null);
}finally{db.close()}});
