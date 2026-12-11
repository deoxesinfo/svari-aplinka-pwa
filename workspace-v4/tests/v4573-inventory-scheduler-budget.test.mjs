import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import {INVENTORY_MARKER_SQL,INVENTORY_SCHEMA_SQL,inventoryMarkerReady,inventoryDeliverySchemaGuard} from "../server/inventory-scheduler-readiness.mjs";
import {runInventoryPush} from "../server/inventory-scheduler.mjs";
test("provider hot fingerprint is exact; marker lookup is primary-key, not full schema scan",()=>{
 assert.equal(createHash("sha256").update(INVENTORY_SCHEMA_SQL).digest("hex"),"f4308c74f7582de9c6fce291d5f01418461690ae1d074a1ab1bc24cffd0b17a5");
 const db=new DatabaseSync(":memory:");try{
 db.exec("CREATE TABLE sa_inventory_schema(version INTEGER PRIMARY KEY CHECK(version=1));INSERT INTO sa_inventory_schema VALUES(1);");
 assert.match(db.prepare("EXPLAIN QUERY PLAN "+INVENTORY_MARKER_SQL).all().map(r=>r.detail).join(" "),/SEARCH.*INTEGER PRIMARY KEY/i);
 assert.match(db.prepare("EXPLAIN QUERY PLAN "+INVENTORY_SCHEMA_SQL).all().map(r=>r.detail).join(" "),/SCAN/i);
 }finally{db.close();}
});
test("missing optional marker disables; unrelated errors propagate",async()=>{
 const db=new DatabaseSync(":memory:"),binding={prepare:sql=>({first:async()=>db.prepare(sql).get()})};
 try{
 assert.equal(await inventoryMarkerReady(binding),false);
 db.exec("CREATE TABLE sa_inventory_schema(version INTEGER PRIMARY KEY CHECK(version=1))");
 assert.equal(await inventoryMarkerReady(binding),false);
 db.exec("INSERT INTO sa_inventory_schema VALUES(1)");
 assert.equal(await inventoryMarkerReady(binding),true);
 await assert.rejects(inventoryMarkerReady({prepare(){throw Error("provider unavailable")}}),/provider unavailable/);
 }finally{db.close();}
});
test("one table check per sending tick and exact table requirement",async()=>{
 let n=0;const guard=inventoryDeliverySchemaGuard({prepare:sql=>{assert.equal(sql,INVENTORY_SCHEMA_SQL);n++;return {first:async()=>({n:1})};}});
 assert.deepEqual(await Promise.all([guard(),guard(),guard()]),[true,true,true]);assert.equal(n,1);
 const db=new DatabaseSync(":memory:");try{db.exec("CREATE VIEW sa_inventory_schema AS SELECT 1 AS version");const binding={prepare:sql=>({first:async()=>db.prepare(sql).get()})};assert.equal(await inventoryMarkerReady(binding),true);assert.equal(await inventoryDeliverySchemaGuard(binding)(),false);}finally{db.close();}
});
function fake({marker=1,rows=[],schema=1,owned=false}={}){
 const calls=[];return {calls,prepare(sql){calls.push(sql);return {first:async()=>sql===INVENTORY_MARKER_SQL?{version:marker}:sql===INVENTORY_SCHEMA_SQL?{n:schema}:sql.includes("sa_owned_inventory_schema")&&owned?{version:1}:null,bind(){return this;},all:async()=>({success:true,results:rows}),run:async()=>{throw Error("unexpected write");}};}};
}
test("idle legacy and owned ticks never scan sqlite_master; absent marker stops early",async()=>{
 const send=()=>{throw Error("unexpected send")};
 for(const owned of [false,true]){const db=fake({owned});assert.deepEqual(await runInventoryPush(db,{},0,send),{enabled:true,claimed:0,accepted:0});assert.ok(!db.calls.includes(INVENTORY_SCHEMA_SQL));}
 const absent=fake({marker:0});assert.deepEqual(await runInventoryPush(absent,{},0,send),{enabled:false});assert.deepEqual(absent.calls,[INVENTORY_MARKER_SQL]);
});
test("a due reminder cannot claim or send if the table guard fails",async()=>{
 const db=fake({rows:[{}],schema:0});const out=await runInventoryPush(db,{},0,()=>{throw Error("unexpected send")});
 assert.equal(out.enabled,false);assert.equal(db.calls.filter(s=>s===INVENTORY_SCHEMA_SQL).length,1);assert.ok(db.calls.every(s=>!/^INSERT|^UPDATE/.test(s)));
 const source=readFileSync(new URL("../server/inventory-scheduler.mjs",import.meta.url),"utf8");assert.ok(source.indexOf("!await schemaGuard()")<source.indexOf("INSERT OR IGNORE"));
});
