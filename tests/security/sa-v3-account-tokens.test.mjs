import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {issueAccountToken,issueManualAccountToken} from "../../server/sa-v3-account-tokens.ts";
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

test("manual invite rotation is atomic, only the newest hash survives, wrong actor or revision cannot rotate",async()=>{
 const {db,ctx}=fixture();try{
  db.exec(readFileSync(new URL("../../db/migrations/0005_sa_v3_assignment_relations.sql",import.meta.url),"utf8"));
  const person="66666666-7777-4888-8999-000000000001",revision="66666666-7777-4888-8999-000000000002";
  db.prepare("INSERT INTO sa_people(id,organization_id,status,data_json) VALUES(?,?,?,?)").run(person,org,"aktyvus",JSON.stringify({role:"darbuotojas"}));
  db.prepare("INSERT INTO sa_person_accounts(organization_id,person_id,user_id) VALUES(?,?,?)").run(org,person,user);
  db.prepare("INSERT INTO sa_account_lifecycle_events(id,organization_id,subject_user_id,actor_user_id,event_type) VALUES(?,?,?,?,?)").run(revision,org,user,admin,"account_prepare");
  ctx.env.SA_DB={prepare(sql){return {bind(...args){return {sql,args}}}},async batch(stmts){db.exec("BEGIN");try{const results=stmts.map(({sql,args})=>{const stmt=db.prepare(sql),results=sql.includes("RETURNING")?stmt.all(...args):(stmt.run(...args),[]);return {success:true,results,meta:{changes:Number(db.prepare("SELECT changes() n").get().n)}}});db.exec("COMMIT");return results}catch(e){db.exec("ROLLBACK");throw e}}};
  const a=await issueManualAccountToken(ctx,org,user,"invite",revision),b=await issueManualAccountToken(ctx,org,user,"invite",revision);
  assert.equal(a.ok,true);assert.equal(b.ok,true);assert.notEqual(a.token,b.token);
  const rows=db.prepare("SELECT token_hash,used_at FROM sa_account_tokens").all();assert.equal(rows.length,2);assert.equal(rows.filter(r=>!r.used_at).length,1);assert.equal(rows.find(r=>!r.used_at).token_hash,hash(b.token));assert.ok(!JSON.stringify(rows).includes(b.token));
  assert.equal((await issueManualAccountToken(ctx,org,user,"invite",person)).ok,false);
  assert.equal((await issueManualAccountToken(ctx,otherOrg,user,"invite",revision)).ok,false);
  db.prepare("UPDATE sa_people SET status='nebedirba' WHERE id=?").run(person);
  assert.equal((await issueManualAccountToken(ctx,org,user,"invite",revision)).ok,false);
 }finally{db.close()}
});

/* Autonomous QA: integrated server handlers on an isolated SQLite fixture.
 * No deployed credentials, network requests, real recipients or provider mutations.
 * These results do not replace the ten deployed-runtime QA checkpoints.
 */
import {redeemAccountToken} from "../../server/sa-v3-account-redemption.ts";
import {login} from "../../server/sa-v3-login.ts";
import {sessionUser} from "../../server/sa-v3-access.ts";
import {logout} from "../../server/sa-v3-session.ts";
import {persistImmutable} from "../../workspace-v4/server/media-r2.mjs";
import {mediaObjectKeys,resolveMediaContext,MEDIA_TEST_ORIGIN,MEDIA_PRODUCTION_ORIGIN} from "../../workspace-v4/server/media-environment.mjs";

test("AUTONOMOUS QA: ten independent TEST identities, issued invitations, login, reset and session isolation",async()=>{
 const {db,ctx}=fixture();
 try{
  db.exec(readFileSync(new URL("../../db/migrations/0004_sa_v3_login_throttle.sql",import.meta.url),"utf8"));
  const binding={
   prepare(sql){return {bind(...args){return {sql,args,first:async()=>db.prepare(sql).get(...args)??null,run:async()=>({success:true,meta:{changes:Number(db.prepare(sql).run(...args).changes)}})}}}},
   async batch(stmts){db.exec("BEGIN");try{const results=stmts.map(({sql,args})=>({success:true,meta:{changes:Number(db.prepare(sql).run(...args).changes)}}));db.exec("COMMIT");return results}catch(e){db.exec("ROLLBACK");throw e}}
  };
  ctx.env.SA_DB=binding;
  const env={SA_DB:binding,SA_LOGIN_ENABLED:"true",SA_LOGIN_RATE_SECRET:"ab".repeat(32)};
  const origin="https://test.pages.dev",password="Synthetic QA test phrase 2026 ž";
  const ids=[user,...Array.from({length:9},(_,i)=>"77777777-8888-4999-8aaa-"+String(i+1).padStart(12,"0"))];
  const emails=["worker@example.invalid",...Array.from({length:9},(_,i)=>"qa"+(i+2)+"@example.invalid")];
  for(let i=1;i<ids.length;i++){
   db.prepare("INSERT INTO sa_users(id,email) VALUES(?,?)").run(ids[i],emails[i]);
   db.prepare("INSERT INTO sa_memberships(organization_id,user_id,role,active) VALUES(?,?,'worker',1)").run(org,ids[i]);
   db.prepare("INSERT INTO sa_account_directory(organization_id,user_id,email,activation_required) VALUES(?,?,?,1)").run(org,ids[i],emails[i]);
  }
  const invites=await Promise.all(ids.map(id=>issueAccountToken(ctx,org,id,"invite")));
  assert.ok(invites.every(x=>x.ok));
  const activated=await Promise.all(invites.map(x=>redeemAccountToken(binding,"true","invite",x.token,password,true)));
  assert.ok(activated.every(x=>x.ok));
  const requestLogin=i=>login({env,request:new Request(origin+"/api/v3/auth/login",{method:"POST",headers:{origin,"content-type":"application/json","cf-connecting-ip":"192.0.2."+(i+1)},body:JSON.stringify({email:emails[i],password})})});
  const responses=await Promise.all(ids.map((_,i)=>requestLogin(i)));
  assert.ok(responses.every(r=>r.status===200));
  const cookies=responses.map(r=>r.headers.get("set-cookie").split(";")[0]);
  assert.equal(new Set(cookies).size,10);
  const who=cookie=>sessionUser({env,request:new Request(origin+"/api/v3/me",{headers:{cookie}})});
  const principals=await Promise.all(cookies.map(who));
  assert.deepEqual(principals.map(p=>p.id),ids);
  assert.equal(db.prepare("SELECT count(*) n FROM sa_account_directory WHERE activation_required=1 AND activation_completed_at IS NOT NULL").get().n,10);
  const reset=await issueAccountToken(ctx,org,ids[0],"reset_password");assert.equal(reset.ok,true);
  const redeemed=await redeemAccountToken(binding,"true","reset_password",reset.token,"Synthetic QA replacement password 2026",true);assert.equal(redeemed.ok,true);
  assert.equal((await who(cookies[0])).status,401);
  assert.equal((await who("__Host-sa_session="+activated[0].sessionToken)).status,401);
  for(let i=1;i<10;i++)assert.equal((await who(cookies[i])).id,ids[i]);
  const out=await logout({env,request:new Request(origin+"/api/v3/auth/logout",{method:"POST",headers:{origin,cookie:cookies[1]}})});
  assert.equal(out.status,200);assert.equal((await who(cookies[1])).status,401);assert.equal((await who(cookies[2])).id,ids[2]);
  assert.equal((await redeemAccountToken(binding,"true","invite",invites[0].token,password,true)).ok,false);
  console.log("SA_AUTONOMOUS_QA "+JSON.stringify({id:"AUTH-SQLITE-10",status:"PASS",level:"isolated-sqlite-server-handlers",identities:10,concurrentLogins:10,resetIsolation:true,logoutIsolation:true,replayDenied:true}));
 }finally{db.close()}
});

test("AUTONOMOUS QA: immutable media roundtrip and cross-environment rejection using in-memory R2 adapter",async()=>{
 const objects=new Map();let writes=0;
 const bucket={async get(k){return objects.get(k)??null},async put(k,bytes,opts){assert.equal(opts.onlyIf.get("if-none-match"),"*");if(objects.has(k))return null;const body=Uint8Array.from(bytes);objects.set(k,{size:body.length,httpMetadata:opts.httpMetadata,customMetadata:opts.customMetadata,arrayBuffer:async()=>body.slice().buffer});writes++}};
 const env={SA_V4_AUTH_ENABLED:"true",SA_V4_MEDIA_SCHEMA_READY:"true",SA_V4_MEDIA_PREVIEW_ENABLED:"true",SA_V4_STAFF_PREVIEW_ENABLED:"true",SA_V4_ORIGIN:MEDIA_TEST_ORIGIN,SA_TEST_R2:bucket,SA_DB:{}};
 assert.equal(resolveMediaContext(new Request(MEDIA_TEST_ORIGIN),env).mode,"test");
 assert.equal(resolveMediaContext(new Request(MEDIA_PRODUCTION_ORIGIN),env),null);
 assert.equal(resolveMediaContext(new Request(MEDIA_TEST_ORIGIN),{...env,SA_PHOTOS:bucket}),null);
 assert.equal(resolveMediaContext(new Request(MEDIA_TEST_ORIGIN),{...env,SA_V4_MEDIA_SCHEMA_READY:"false"}),null);
 const key=mediaObjectKeys("test",org,user).full,prodKey=mediaObjectKeys("production",org,user).full;
 // Synthetic byte payload; this is storage integrity, not image decoding or real R2.
 const bytes=Uint8Array.from([82,73,70,70,4,0,0,0,87,69,66,80]);
 const sha=async data=>createHash("sha256").update(data).digest("hex"),digest=await sha(bytes);
 await persistImmutable(bucket,key,bytes,"image/webp",digest,sha,"test");
 await persistImmutable(bucket,key,bytes,"image/webp",digest,sha,"test");
 assert.equal(writes,1);
 await assert.rejects(persistImmutable(bucket,prodKey,bytes,"image/webp",digest,sha,"test"),/MEDIA_OBJECT_INVALID/);
 const changed=Uint8Array.from(bytes);changed[0]=0;
 await assert.rejects(persistImmutable(bucket,key,changed,"image/webp",await sha(changed),sha,"test"),/MEDIA_R2_MISMATCH/);
 assert.equal(writes,1);assert.equal(objects.size,1);
 console.log("SA_AUTONOMOUS_QA "+JSON.stringify({id:"MEDIA-MEMORY-ROUNDTRIP",status:"PASS",level:"in-memory-storage-adapter",immutableReplay:true,crossEnvironmentDenied:true,contentMismatchDenied:true,providerInvoked:false}));
});
