import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import {createHash,pbkdf2Sync} from "node:crypto";
import {selfPassword} from "../../workspace-v4/server/self-password.ts";
import {verifyPassword,LEGACY_PASSWORD_ALGORITHM} from "../../server/security/password-kdf.ts";
const org="11111111-2222-4333-8444-555555555555",user="44444444-5555-4666-8777-888888888888",other="55555555-6666-4777-8888-999999999999",origin="https://test.pages.dev",token="A".repeat(43),old="Synthetic old password",password="Synthetic replacement password ž",digest=s=>createHash("sha256").update(s).digest("hex"),salt=Buffer.alloc(32,42),record=salt.toString("hex")+":"+pbkdf2Sync(old,salt,600000,32,"sha256").toString("hex");
function fixture(){
 const db=new DatabaseSync(":memory:");db.exec("PRAGMA foreign_keys=ON");
 for(const file of ["0001_sa_v3_core","0002_sa_v3_messaging_photos","0003_sa_v3_compatibility","0004_sa_v3_login_throttle"])db.exec(readFileSync(new URL("../../db/migrations/"+file+".sql",import.meta.url),"utf8"));
 db.prepare("INSERT INTO sa_organizations(id,name) VALUES(?,?)").run(org,"Test");
 for(const [id,email] of [[user,"worker@example.invalid"],[other,"other@example.invalid"]]){
  db.prepare("INSERT INTO sa_users(id,email,password_hash,password_algorithm) VALUES(?,?,?,?)").run(id,email,record,LEGACY_PASSWORD_ALGORITHM);
  db.prepare("INSERT INTO sa_memberships(organization_id,user_id,role,active) VALUES(?,?,'worker',1)").run(org,id);
  db.prepare("INSERT INTO sa_account_directory(organization_id,user_id,email,activation_required) VALUES(?,?,?,0)").run(org,id,email);
 }
 for(const [id,u,t] of [["current",user,token],["second",user,"B".repeat(43)],["other",other,"C".repeat(43)]])db.prepare("INSERT INTO sa_sessions(id,user_id,session_token_hash,expires_at) VALUES(?,?,?,?)").run(id,u,digest(t),"2099-12-31T23:59:59.999Z");
 db.prepare("INSERT INTO sa_account_tokens(id,organization_id,user_id,purpose,token_hash,expires_at) VALUES(?,?,?,?,?,?)").run("reset",org,user,"reset_password",digest("D".repeat(43)),"2099-12-31T23:59:59.999Z");
 const binding={prepare(sql){return {bind(...args){return {sql,args,first:async()=>db.prepare(sql).get(...args)??null}}}},async batch(stmts){db.exec("BEGIN");try{const result=stmts.map(({sql,args})=>({success:true,meta:{changes:Number(db.prepare(sql).run(...args).changes)}}));db.exec("COMMIT");return result}catch(e){db.exec("ROLLBACK");throw e}}};
 const ctx=(body={current:old,password},headers={})=>({request:new Request(origin+"/api/workspace/self-password",{method:"POST",headers:{origin,"content-type":"application/json","cf-connecting-ip":"192.0.2.1",cookie:"__Host-sa_session="+token,...headers},body:JSON.stringify(body)}),env:{SA_DB:binding,SA_LOGIN_RATE_SECRET:"ab".repeat(32)}});
 return {db,ctx};
}
test("self password verifies current credential, rotates own session, revokes others, preserves another account and consumes reset token",async()=>{const {db,ctx}=fixture();try{
 const r=await selfPassword(ctx());assert.equal(r.status,200);assert.deepEqual(await r.json(),{ok:true});
 const cookie=r.headers.get("set-cookie");assert.match(cookie,/HttpOnly; Secure; SameSite=Strict/);
 const u=db.prepare("SELECT password_hash,password_algorithm FROM sa_users WHERE id=?").get(user);assert.equal(await verifyPassword(password,u.password_algorithm,u.password_hash),true);assert.equal(await verifyPassword(old,u.password_algorithm,u.password_hash),false);
 assert.equal(db.prepare("SELECT session_token_hash FROM sa_sessions WHERE id='current'").get().session_token_hash,digest(cookie.split(";")[0].split("=")[1]));
 assert.ok(db.prepare("SELECT revoked_at FROM sa_sessions WHERE id='second'").get().revoked_at);assert.equal(db.prepare("SELECT revoked_at FROM sa_sessions WHERE id='other'").get().revoked_at,null);assert.equal(db.prepare("SELECT password_hash FROM sa_users WHERE id=?").get(other).password_hash,record);assert.ok(db.prepare("SELECT used_at FROM sa_account_tokens WHERE id='reset'").get().used_at);
 const a=db.prepare("SELECT actor_id,subject_id,details_json FROM sa_activity_log WHERE action='account.self_password'").get();assert.equal(a.actor_id,user);assert.equal(a.subject_id,user);assert.equal(a.details_json,"{}");
 assert.equal((await selfPassword(ctx())).status,401);
 }finally{db.close()}});
test("foreign origin, caller identity, wrong password and revoked account fail without credential changes",async()=>{const {db,ctx}=fixture();try{
 for(const [request,status] of [[ctx(undefined,{origin:"https://other.invalid"}),403],[ctx({current:old,password,userId:other}),400],[ctx({current:"wrong",password}),403]])assert.equal((await selfPassword(request)).status,status);
 db.exec("UPDATE sa_sessions SET revoked_at='now' WHERE id='current'");assert.equal((await selfPassword(ctx())).status,401);assert.equal(db.prepare("SELECT password_hash FROM sa_users WHERE id=?").get(user).password_hash,record);assert.equal(db.prepare("SELECT count(*) n FROM sa_activity_log WHERE action='account.self_password'").get().n,0);
 }finally{db.close()}});
test("database failure during rotation rolls back password, token and audit",async()=>{const {db,ctx}=fixture();try{
 db.exec("CREATE TRIGGER reject_rotate BEFORE UPDATE OF session_token_hash ON sa_sessions BEGIN SELECT RAISE(ABORT,'test'); END");
 assert.equal((await selfPassword(ctx())).status,503);assert.equal(db.prepare("SELECT password_hash FROM sa_users WHERE id=?").get(user).password_hash,record);assert.equal(db.prepare("SELECT revoked_at FROM sa_sessions WHERE id='second'").get().revoked_at,null);assert.equal(db.prepare("SELECT used_at FROM sa_account_tokens WHERE id='reset'").get().used_at,null);assert.equal(db.prepare("SELECT count(*) n FROM sa_activity_log WHERE action='account.self_password'").get().n,0);
 }finally{db.close()}});
