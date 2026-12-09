import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {onRequest} from "../functions/api/health.js";
const req=method=>({method});
const db=row=>({prepare:sql=>{assert.match(sql,/^SELECT /);assert.match(sql,/sa_schema_versions/);return {first:async()=>({schedules:0,...row})};}});
test("health verifies 7 versions without write",async()=>{const r=await onRequest({request:req("GET"),env:{SA_DB:db({total:7,matched:7})}});assert.equal(r.status,200);assert.deepEqual(await r.json(),{ok:true,version:"4.0.0-p3",authConfigured:false});assert.equal(r.headers.get("cache-control"),"no-store");});
test("no D1 binding fails closed",async()=>assert.equal((await onRequest({request:req("GET"),env:{}})).status,503));
test("missing or extra schema markers fail",async()=>{for(const row of [{total:6,matched:6},{total:8,matched:7},{total:7,matched:6}])assert.equal((await onRequest({request:req("GET"),env:{SA_DB:db(row)}})).status,503);});
test("POST blocked",async()=>assert.equal((await onRequest({request:req("POST"),env:{SA_DB:{prepare(){throw Error("unexpected query");}}}})).status,405));
test("database error not exposed",async()=>{const r=await onRequest({request:req("GET"),env:{SA_DB:{prepare(){throw Error("private error");}}}});assert.equal(r.status,503);assert.equal((await r.text()).includes("private error"),false);});
test("shell disabled by default, no public registration or persistent credentials",async()=>{const html=await readFile("site/index.html","utf8");assert.equal(html.match(/<fieldset disabled>/g).length,2);assert.doesNotMatch(html,/signup|register/i);const js=await readFile("site/app.js","utf8");assert.doesNotMatch(js,/supabase|https?:\/\/|localStorage|sessionStorage/i);});
test("manifest and routes scoped to this origin",async()=>{const m=JSON.parse(await readFile("site/manifest.webmanifest","utf8"));assert.equal(m.scope,"/");assert.equal(m.start_url,"/");assert.equal(m.id,"/");assert.ok(m.icons.some(i=>i.src==="/icon.svg"));assert.ok(m.icons.some(i=>i.sizes==="192x192"&&i.type==="image/png"));assert.ok(m.icons.some(i=>i.sizes==="512x512"&&i.purpose==="maskable"));assert.deepEqual(JSON.parse(await readFile("site/_routes.json","utf8")),{version:1,include:["/api/*"],exclude:[]});});

test("health accepts exact 0008 marker and media table only",async()=>{
 for(const [row,status] of [[{total:8,matched:7,media:1,mediaTable:1},200],[{total:8,matched:7,media:0,mediaTable:1},503],[{total:8,matched:7,media:1,mediaTable:0},503],[{total:9,matched:7,media:1,mediaTable:1},503]]){
  const r=await onRequest({request:req("GET"),env:{SA_DB:db(row)}});assert.equal(r.status,status);
 }
});

test("health accepts exact 0009 marker, media table and lease table/trigger",async()=>{
 const good={total:9,matched:7,media:1,mediaTable:1,leases:1,leaseTable:1,leaseTrigger:1};
 for(const [delta,status] of [[{},200],[{leases:0},503],[{leaseTable:0},503],[{leaseTrigger:0},503],[{mediaTable:0},503],[{media:0},503],[{matched:6},503],[{total:10},503]]){
  const r=await onRequest({request:req("GET"),env:{SA_DB:db({...good,...delta}),SA_V4_AUTH_ENABLED:"true"}});
  assert.equal(r.status,status);assert.equal((await r.json()).authConfigured,true);
 }
});

test("health accepts only complete 0010 and 0011 schema",async()=>{
 const base={total:10,matched:7,media:1,mediaTable:1,leases:1,leaseTable:1,leaseTrigger:1,ads:1,adTable0:1,adTable1:1,adTable2:1,adTrigger:1};
 const good={...base,total:11,threads:1,threadTable0:1,threadTable1:1,threadTable2:1,threadTrigger:1};
 for(const [row,status] of [[base,200],[good,200],[{...good,threadTrigger:0},503],[{...good,threadTable1:0},503],[{...good,adTable2:0},503],[{...good,threads:0},503],[{...good,total:12},503]])assert.equal((await onRequest({request:req("GET"),env:{SA_DB:db(row)}})).status,status);
});
