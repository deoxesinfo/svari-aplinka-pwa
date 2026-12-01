import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {issueAccountToken} from "../../server/sa-v3-account-tokens.ts";
const org="11111111-2222-4333-8444-555555555555", otherOrg="22222222-3333-4444-8555-666666666666", admin="33333333-4444-4555-8666-777777777777", user="44444444-5555-4666-8777-888888888888", session="A".repeat(43);
const hash=v=>createHash("sha256").update(v).digest("hex");
function fixture(){
 const db=new DatabaseSync(":memory:");db.exec("PRAGMA foreign_keys=ON");
 for(const file of ["0001_sa_v3_core","0002_sa_v3_messaging_photos","0003_sa_v3_compatibility"])db.exec(readFileSync(new URL("../../db/migrations/"+file+".sql",import.meta.url),"utf8"));
 for(const id of [org,otherOrg])db.prepare("INSERT INTO sa_organizations(id,name) VALUES(?,?)").run(id,id);
 db.prepare("INSERT INTO sa_users(id,email) VALUES(?,?)").run(admin,"admin@example.invalid");
 db.prepare("INSERT INTO sa_users(id,email) VALUES(?,?)").run(user,"worker@example.invalid");
 for(const [id,role,activation] of [[admin,"admin",0],[user,"worker",1]]){
 db.prepare("INSERT INTO sa_memberships(organization_id,user_id,role,active) VALUES(?,?,?,1)").run(org,id,role);
 db.prepare("INSERT INTO sa_account_directory(organization_id,user_id,email,activation_required) VALUES(?,?,?,?)").run(org,id,(id===admin?"admin":"worker")+"@example.invalid",activation);
 }
 db.prepare("INSERT INTO sa_sessions(id,user_id,session_token_hash,expires_at) VALUES(?,?,?,?)").run("test",admin,hash(session),"2099-12-31T23:59:59.999Z");
 const ctx={request:new Request("https://test.pages.dev/api/v3/auth/invite",{method:"POST",headers:{origin:"https://test.pages.dev",cookie:"__Host-sa_session="+session}}),env:{SA_ACCOUNT_TOKEN_ISSUE_ENABLED:"true",SA_DB:{prepare(sql){return {bind(...args){const stmt=db.prepare(sql);return {first:async()=>stmt.get(...args)??null}}}}}}};
 return {db,ctx};
}
test("invite issues only one outstanding token and stores only hash",async()=>{const {db,ctx}=fixture();try{
 const results=await Promise.all([issueAccountToken(ctx,org,user,"invite"),issueAccountToken(ctx,org,user,"invite")]);
 const ok=results.filter(r=>r.ok);assert.equal(ok.length,1);const row=db.prepare("SELECT * FROM sa_account_tokens").get();assert.equal(row.token_hash,hash(ok[0].token));assert.equal(row.purpose,"invite");assert.doesNotMatch(JSON.stringify(row),new RegExp(ok[0].token));assert.ok(Date.parse(row.expires_at)-Date.now()<=86400000);
 }finally{db.close()}});
test("reset requires active existing credential and cannot be issued for pending invite",async()=>{const {db,ctx}=fixture();try{
 assert.equal((await issueAccountToken(ctx,org,user,"reset_password")).ok,false);
 db.prepare("UPDATE sa_users SET password_hash='synthetic',password_algorithm='synthetic' WHERE id=?").run(user);
 db.prepare("UPDATE sa_account_directory SET activation_completed_at='2026-01-01' WHERE user_id=?").run(user);
 const result=await issueAccountToken(ctx,org,user,"reset_password");assert.equal(result.ok,true);assert.ok(Date.parse(result.expiresAt)-Date.now()<=1800000);
 assert.equal((await issueAccountToken(ctx,org,user,"invite")).ok,false);
 }finally{db.close()}});
test("foreign tenant, disabled feature, revoked admin session and worker role deny issuance",async()=>{const {db,ctx}=fixture();try{
 assert.equal((await issueAccountToken(ctx,otherOrg,user,"invite")).ok,false);
 assert.equal((await issueAccountToken({...ctx,env:{...ctx.env,SA_ACCOUNT_TOKEN_ISSUE_ENABLED:"false"}},org,user,"invite")).ok,false);
 db.prepare("UPDATE sa_memberships SET role='worker' WHERE user_id=?").run(admin);
 assert.equal((await issueAccountToken(ctx,org,user,"invite")).ok,false);
 db.prepare("UPDATE sa_memberships SET role='admin' WHERE user_id=?").run(admin);
 db.exec("UPDATE sa_sessions SET revoked_at='2026-01-01'");
 assert.equal((await issueAccountToken(ctx,org,user,"invite")).ok,false);
 assert.equal(db.prepare("SELECT count(*) n FROM sa_account_tokens").get().n,0);
 }finally{db.close()}});
