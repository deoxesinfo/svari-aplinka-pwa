import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import {reserveLoginBudget,RESERVE_LOGIN_ATTEMPT_SQL,PRUNE_LOGIN_COUNTERS_SQL} from "../../server/security/login-throttle.ts";
const secret="ab".repeat(32), now=1800000000000;
function fixture(){
 const db=new DatabaseSync(":memory:");
 db.exec("CREATE TABLE sa_schema_versions(version TEXT PRIMARY KEY);");
 db.exec(readFileSync(new URL("../../db/migrations/0004_sa_v3_login_throttle.sql",import.meta.url),"utf8"));
 const binding={prepare(sql){return {bind(...args){const stmt=db.prepare(sql);return {first:async()=>stmt.get(...args)??null}}}}};
 return {db,binding};
}
test("exact eight email reservations and no raw email or IP stored",async()=>{
 const {db,binding}=fixture();try{
 const calls=await Promise.all(Array.from({length:12},()=>reserveLoginBudget(binding,secret,"192.0.2.1","worker@example.invalid",now)));
 assert.equal(calls.filter(x=>x.allowed).length,8);
 assert.equal(calls.filter(x=>!x.allowed&&x.status===429).length,4);
 const rows=db.prepare("SELECT * FROM sa_login_rate_limits").all();
 assert.doesNotMatch(JSON.stringify(rows),/worker@example|192\.0\.2\.1/);
 assert.equal(rows.length,3);
 }finally{db.close()}
});
test("fixed window reset, no clock rollback reset and IP separation",async()=>{
 const {db,binding}=fixture();try{
 for(let i=0;i<8;i++)assert.equal((await reserveLoginBudget(binding,secret,"192.0.2.1","a@example.invalid",now)).allowed,true);
 assert.equal((await reserveLoginBudget(binding,secret,"192.0.2.2","a@example.invalid",now)).allowed,false);
 assert.equal((await reserveLoginBudget(binding,secret,"192.0.2.2","a@example.invalid",now+600000)).allowed,true);
 assert.equal((await reserveLoginBudget(binding,secret,"192.0.2.2","a@example.invalid",now)).allowed,false);
 }finally{db.close()}
});
test("missing secret or DB fails closed",async()=>{
 const {db,binding}=fixture();try{
 for(const [b,s] of [[undefined,secret],[binding,undefined],[binding,"weak"]])assert.deepEqual(await reserveLoginBudget(b,s,"192.0.2.1","a@example.invalid",now),{allowed:false,status:503,retryAfter:60});
 assert.equal(db.prepare("SELECT count(*) n FROM sa_login_rate_limits").get().n,0);
 }finally{db.close()}
});
test("global and IP counters are capped even across many emails",async()=>{
 const {db,binding}=fixture();try{
 for(let i=0;i<30;i++)assert.equal((await reserveLoginBudget(binding,secret,"192.0.2.1","a"+i+"@example.invalid",now)).allowed,true);
 assert.equal((await reserveLoginBudget(binding,secret,"192.0.2.1","new@example.invalid",now)).allowed,false);
 db.prepare("UPDATE sa_login_rate_limits SET attempts=300 WHERE scope_key='global'").run();
 const before=db.prepare("SELECT count(*) n FROM sa_login_rate_limits").get().n;
 assert.equal((await reserveLoginBudget(binding,secret,"192.0.2.2","new@example.invalid",now)).allowed,false);
 assert.equal(db.prepare("SELECT count(*) n FROM sa_login_rate_limits").get().n,before);
 }finally{db.close()}
});
test("bounded pruning preserves recent counters",()=>{
 const {db}=fixture();try{
 db.prepare(RESERVE_LOGIN_ATTEMPT_SQL).get("old",0,8);
 db.prepare(RESERVE_LOGIN_ATTEMPT_SQL).get("new",600,8);
 db.prepare(PRUNE_LOGIN_COUNTERS_SQL).run(600);
 assert.deepEqual(db.prepare("SELECT scope_key FROM sa_login_rate_limits").all().map(r=>r.scope_key),["new"]);
 }finally{db.close()}
});
