import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { createHash } from "node:crypto";
import { logout, sameOriginPost } from "../../server/sa-v3-session.ts";
import { sessionUser } from "../../server/sa-v3-access.ts";
const url="https://test.pages.dev/api/v3/auth/logout";
const token="A".repeat(43), other="B".repeat(43);
const hash=v=>createHash("sha256").update(v).digest("hex");
function fixture(){
 const db=new DatabaseSync(":memory:");
 db.exec("CREATE TABLE sa_users(id TEXT,email TEXT,display_name TEXT,suspended_at TEXT,deleted_at TEXT); CREATE TABLE sa_sessions(id TEXT,user_id TEXT,session_token_hash TEXT,expires_at TEXT,revoked_at TEXT);");
 db.prepare("INSERT INTO sa_users VALUES(?,?,?,NULL,NULL)").run("u","test@example.invalid","Test");
 for(const [id,value] of [["s1",token],["s2",other]])db.prepare("INSERT INTO sa_sessions VALUES(?,?,?,?,NULL)").run(id,"u",hash(value),"2099-12-31T23:59:59.999Z");
 const env={SA_DB:{prepare(sql){return {bind(...args){const stmt=db.prepare(sql);return {first:async()=>stmt.get(...args)??null,run:async()=>{stmt.run(...args);return {success:true}}}}}}}};
 const ctx=(method="POST",origin="https://test.pages.dev",cookie=token,site="same-origin")=>{
  const headers={};if(origin!==null)headers.origin=origin;if(cookie!==null)headers.cookie="__Host-sa_session="+cookie;if(site!==null)headers["sec-fetch-site"]=site;
  return {request:new Request(url,{method,headers}),env};
 };
 return {db,ctx};
}
test("logout revokes exactly the current token and clears secure cookie",async()=>{
 const {db,ctx}=fixture();try{
 assert.equal((await sessionUser(ctx("GET"))).id,"u");
 const r=await logout(ctx());assert.equal(r.status,200);assert.match(r.headers.get("set-cookie"),/HttpOnly; Secure; SameSite=Strict; Max-Age=0/);
 assert.equal(r.headers.get("cache-control"),"no-store");
 assert.equal((await sessionUser(ctx("GET"))).status,401);
 assert.equal((await sessionUser(ctx("GET","https://test.pages.dev",other))).id,"u");
 assert.equal((await logout(ctx())).status,200);
 }finally{db.close()}
});
test("cross-origin, missing origin, cross-site and GET are refused without writes",async()=>{
 const {db,ctx}=fixture();try{
 for(const c of [ctx("POST","https://evil.invalid"),ctx("POST",null),ctx("POST","https://test.pages.dev",token,"cross-site")])assert.equal((await logout(c)).status,403);
 assert.equal((await logout(ctx("GET"))).status,405);
 assert.equal(db.prepare("SELECT count(*) n FROM sa_sessions WHERE revoked_at IS NOT NULL").get().n,0);
 }finally{db.close()}
});
test("missing and malformed cookie clear only browser state",async()=>{
 const {db,ctx}=fixture();try{
 for(const c of [ctx("POST","https://test.pages.dev",null),ctx("POST","https://test.pages.dev","bad")])assert.equal((await logout(c)).status,200);
 assert.equal(db.prepare("SELECT count(*) n FROM sa_sessions WHERE revoked_at IS NOT NULL").get().n,0);
 }finally{db.close()}
});
test("D1 missing or failing write never claims successful server revocation",async()=>{
 const {db,ctx}=fixture();try{
 const c=ctx();
 for(const env of [{},{SA_DB:{prepare(){throw Error("unavailable")}}},{SA_DB:{prepare(){return {bind(){return {run:async()=>({success:false})}}}}}}]){
 const r=await logout({...c,env});assert.equal(r.status,503);assert.equal(r.headers.get("set-cookie"),null);
 }
 }finally{db.close()}
});
test("same-origin guard refuses non-HTTPS and accepts same-origin clients without Fetch Metadata",()=>{
 assert.equal(sameOriginPost(new Request("http://test.pages.dev",{method:"POST",headers:{origin:"http://test.pages.dev"}})),false);
 assert.equal(sameOriginPost(new Request(url,{method:"POST",headers:{origin:"https://test.pages.dev"}})),true);
});

test("logout with unexpected body is rejected before any session mutation",async()=>{
 const {db,ctx}=fixture();try{
  const c=ctx();const request=new Request(c.request.url,{method:"POST",headers:c.request.headers,body:"unexpected"});
  assert.equal((await logout({...c,request})).status,400);
  assert.equal(db.prepare("SELECT count(*) n FROM sa_sessions WHERE revoked_at IS NOT NULL").get().n,0);
 }finally{db.close();}
});

// Cloudflare can supply an actual zero-byte stream instead of null.
test("logout accepts an empty HTTP stream, not a nonempty stream or misleading length",async()=>{
 const {db,ctx}=fixture();try{
  const c=ctx(),make=(bytes,length)=>{const headers=new Headers(c.request.headers);if(length!==null)headers.set("content-length",length);return new Request(c.request.url,{method:"POST",headers,duplex:"half",body:new ReadableStream({start(controller){for(const chunk of bytes)controller.enqueue(new Uint8Array(chunk));controller.close();}})});};
  for(const [bytes,length] of [[[[7]],null],[[[7]],"0"],[[],"1"]]){
   assert.equal((await logout({...c,request:make(bytes,length)})).status,400);
   assert.equal(db.prepare("SELECT count(*) n FROM sa_sessions WHERE revoked_at IS NOT NULL").get().n,0);
  }
  const r=await logout({...c,request:make([[]],"0")});assert.equal(r.status,200);assert.match(r.headers.get("set-cookie"),/Max-Age=0/);
  assert.equal((await sessionUser(ctx("GET"))).status,401);
  assert.equal((await sessionUser(ctx("GET","https://test.pages.dev",other))).id,"u");
 }finally{db.close();}
});
