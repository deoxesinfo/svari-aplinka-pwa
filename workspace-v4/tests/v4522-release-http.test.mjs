import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync,readdirSync} from "node:fs";
import {handleReleaseNotice} from "../server/release-notice-handler.mjs";
import {RELEASE_NOTICE,RELEASE_ORDINAL} from "../src/lib/release-notice.mjs";
const source=readFileSync(new URL("../../server/sa-v3-current-access.ts",import.meta.url),"utf8");
const match=source.match(/export const CURRENT_ACCESS_SQL=("(?:\\.|[^"\\])*");/);
assert.ok(match,"CURRENT_ACCESS_SQL source string required");
const CURRENT_ACCESS_SQL=JSON.parse(match[1]);

function fixture(n=13){const db=new DatabaseSync(":memory:");db.exec("PRAGMA foreign_keys=ON");const dir=new URL("../../db/migrations/",import.meta.url);for(const file of readdirSync(dir).filter(x=>x.endsWith(".sql")).sort().slice(0,n))db.exec(readFileSync(new URL(file,dir),"utf8"));return db;}

const url="https://example.invalid/api/workspace/release-notice",origin=new URL(url).origin;
function harness(){
 const db=fixture();
 for(const [org,user,role] of [["o1","u1","admin"],["o1","u2","worker"],["o2","u3","manager"]]){
  db.prepare("INSERT OR IGNORE INTO sa_organizations(id,name) VALUES(?,?)").run(org,org);
  db.prepare("INSERT INTO sa_users(id,email) VALUES(?,?)").run(user,user+"@example.invalid");
  db.prepare("INSERT INTO sa_memberships(organization_id,user_id,role,active) VALUES(?,?,?,1)").run(org,user,role);
  db.prepare("INSERT INTO sa_account_directory(organization_id,user_id,email,activation_required) VALUES(?,?,?,0)").run(org,user,user+"@example.invalid");
  for(const hash of ["h"+user,"second"+user])db.prepare("INSERT INTO sa_sessions(id,user_id,session_token_hash,expires_at) VALUES(?,?,?,?)").run(hash,user,hash,"2099-01-01T00:00:00.000Z");
 }
 const binding={prepare:sql=>({bind:(...args)=>({first:async()=>db.prepare(sql).get(...args)??null,execute:()=>({success:true,results:db.prepare(sql).all(...args)})})}),batch:async statements=>{db.exec("BEGIN");try{const results=statements.map(s=>s.execute());db.exec("COMMIT");return results;}catch(e){db.exec("ROLLBACK");throw e;}}};
 const json=(status,value)=>new Response(JSON.stringify(value),{status,headers:{"content-type":"application/json"}});
 const cookieValue=req=>req.headers.get("cookie")?.replace(/^session=/,"")||null;
 const deps={accessSQL:CURRENT_ACCESS_SQL,json,cookieValue,sha256:async token=>token,sameOriginPost:r=>r.method==="POST"&&new URL(r.url).protocol==="https:"&&r.headers.get("origin")===new URL(r.url).origin&&[null,"same-origin"].includes(r.headers.get("sec-fetch-site")),dispatch:async(ctx,action)=>{assert.equal(action,"access");assert.equal(ctx.request.method,"GET");const row=db.prepare(CURRENT_ACCESS_SQL).get(cookieValue(ctx.request));return row?json(200,{ok:true,user:{id:row.userId},organization:{id:row.organizationId},role:row.role}):json(401,{ok:false,code:"LOGIN_REQUIRED"});}};
 async function http(user,post=false,options={}){
  const headers={cookie:"session="+user,...(post?{origin,"sec-fetch-site":"same-origin","x-sa-release":RELEASE_NOTICE.version,"content-type":"application/json"}:{}),...options.headers};
  const body=post?(Object.hasOwn(options,"body")?options.body:JSON.stringify({version:RELEASE_NOTICE.version})):undefined;
  const request=new Request(options.url||url,{method:post?"POST":"GET",headers,...(body===undefined?{}:{body,duplex:"half"})});
  const response=await handleReleaseNotice({request,env:{SA_DB:binding}},deps);
  return {status:response.status,...await response.json()};
 }
 return {db,http,binding};
}
test("HTTP GET POST readback: independent admin worker manager and same account second device",async()=>{
 const {db,http}=harness();try{
  for(const u of ["hu1","hu2","hu3"])assert.equal((await http(u)).notice.version,RELEASE_NOTICE.version);
  assert.deepEqual(await http("hu1",true),{status:200,ok:true,notice:null});
  assert.equal((await http("secondu1")).notice,null);
  assert.equal((await http("hu2")).notice.version,RELEASE_NOTICE.version);
  assert.equal((await http("hu3")).notice.version,RELEASE_NOTICE.version);
  assert.equal((await http("hu2",true)).notice,null);
  assert.equal((await http("secondu2")).notice,null);
  assert.equal((await http("hu3")).notice.version,RELEASE_NOTICE.version);
  assert.equal((await http("hu3",true)).notice,null);
  assert.equal((await http("hu3",true)).notice,null);
  assert.equal(db.prepare("SELECT count(*) n FROM sa_release_notice_acknowledgements WHERE last_release=?").get(RELEASE_ORDINAL).n,3);
 }finally{db.close();}
});
test("HTTP accepts empty streamed body, rejects forged identity, old version, cross origin, revoked session",async()=>{
 const {db,http}=harness();try{
  const empty=new ReadableStream({start(c){c.close();}});
  assert.equal((await http("hu1",true,{body:empty})).notice,null);
  assert.equal((await http("hu2",true,{body:JSON.stringify({version:RELEASE_NOTICE.version,userId:"u3"})})).status,400);
  assert.equal((await http("hu2",true,{headers:{"x-sa-release":"V4.5.21"}})).status,409);
  assert.equal((await http("hu2",true,{headers:{origin:"https://other.invalid"}})).status,403);
  assert.equal((await http("hu2",true,{headers:{"sec-fetch-site":"cross-site"}})).status,403);
  assert.equal((await http("hu2",true,{url:url+"?userId=u3"})).status,400);
  assert.equal((await http("hu2",true,{body:"x".repeat(129)})).status,400);
  db.exec("UPDATE sa_sessions SET revoked_at='2026-01-01' WHERE user_id='u2'");
  assert.equal((await http("hu2",true)).status,401);
  assert.equal((await http("hu3")).notice.version,RELEASE_NOTICE.version);
  assert.equal(db.prepare("SELECT count(*) n FROM sa_release_notice_acknowledgements").get().n,1);
 }finally{db.close();}
});
test("HTTP refuses to report success if D1 readback is missing or fails",async()=>{
 const {db,http,binding}=harness();try{
  const original=binding.batch;
  binding.batch=async()=>[{success:true,results:[{last_release:RELEASE_ORDINAL}]},{success:true,results:[]}];
  assert.equal((await http("hu1",true)).code,"NOTICE_WRITE_UNCONFIRMED");
  binding.batch=async()=>{throw Error("synthetic D1 failure");};
  assert.equal((await http("hu1",true)).code,"NOTICE_DATABASE_UNCONFIRMED");
  binding.batch=original;
  assert.equal((await http("hu1")).notice.version,RELEASE_NOTICE.version);
 }finally{db.close();}
});
test("client state is keyed by account, sends explicit version-only body, and surfaces safe error code",()=>{
 const c=readFileSync(new URL("../src/components/app/ReleaseBell.tsx",import.meta.url),"utf8"),shell=readFileSync(new URL("../src/components/app/AppShell.tsx",import.meta.url),"utf8");
 assert.ok(shell.includes('key={session.organization.id+":"+session.user.id}'));
 assert.ok(c.includes('body:JSON.stringify({version})'));assert.match(c,/NOTICE_NETWORK_UNCONFIRMED/);assert.match(c,/setNotice\(next\)/);
 assert.doesNotMatch(c,/localStorage\.|sessionStorage\./);
});
