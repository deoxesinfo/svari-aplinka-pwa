import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import {vehicleGrant,createOwnedVehicle,changeVehiclePrivacy,inventoryTarget,ownedInventoryList} from "../server/private-vehicles.mjs";
const id=n=>"10000000-0000-4000-8000-"+String(n).padStart(12,"0"),org=id(1),owner=id(2),other=id(3),car=id(4),now="2026-12-09T08:00:00.000Z";
const read=p=>readFileSync(new URL(p,import.meta.url),"utf8");
function fixture(){
 const sql=new DatabaseSync(":memory:");sql.exec("PRAGMA foreign_keys=ON;CREATE TABLE sa_organizations(id TEXT PRIMARY KEY);CREATE TABLE sa_users(id TEXT PRIMARY KEY);CREATE TABLE sa_memberships(organization_id TEXT,user_id TEXT,role TEXT DEFAULT 'worker',active INTEGER DEFAULT 1,PRIMARY KEY(organization_id,user_id));");
 sql.exec(read("../../research/sa-inventory-v1/0015-candidate.sql"));sql.exec(read("../../research/sa-private-vehicles-v1/0020-candidate.sql"));
 sql.prepare("INSERT INTO sa_organizations VALUES(?)").run(org);for(const user of [owner,other]){sql.prepare("INSERT INTO sa_users VALUES(?)").run(user);sql.prepare("INSERT INTO sa_memberships(organization_id,user_id) VALUES(?,?)").run(org,user);}
 const db={prepare(q){return {bind(...args){const stmt=sql.prepare(q);return {first:async()=>stmt.get(...args)??null,all:async()=>({success:true,results:stmt.all(...args)}),run:async()=>({success:true,meta:stmt.run(...args)}),execute(){const results=/RETURNING/i.test(q)?stmt.all(...args):[];if(!/RETURNING/i.test(q))stmt.run(...args);return {success:true,results,meta:{changes:sql.prepare("SELECT changes() n").get().n}}}}},first:async()=>sql.prepare(q).get()??null}},async batch(stmts){sql.exec("BEGIN");try{const result=stmts.map(s=>s.execute());sql.exec("COMMIT");return result}catch(e){sql.exec("ROLLBACK");throw e}}};
 const grant=(user,allowed)=>sql.prepare("INSERT INTO sa_private_vehicle_grants VALUES(?,?,?,?,?) ON CONFLICT(organization_id,user_id) DO UPDATE SET allowed=excluded.allowed").run(org,user,allowed,owner,now);
 const actor=async(user,role="admin")=>({db,org,user,role,ready:true,canPrivate:await vehicleGrant(db,org,user),auth:[],actorGuard:"1=1",legacyGuard:"1=1"});
 return {sql,db,grant,actor};
}
test("private vehicle only owner; publishing read-only, revocation does not publish",async()=>{
 const f=fixture();try{assert.equal(await vehicleGrant(f.db,org,owner),false);f.grant(owner,1);
 let a=await f.actor(owner);assert.equal((await createOwnedVehicle(a,{id:car,kind:"vehicle",revision:0,name:"Test",location:"",status:"active",icon:"car-front",visual:"photo",privateVehicle:true},{plate:"TEST"},now)).ok,true);
 assert.equal((await ownedInventoryList(a)).items.length,1);assert.equal((await ownedInventoryList(await f.actor(other))).items.length,0);assert.equal(await inventoryTarget(await f.actor(other),car,false),null);assert.equal(f.sql.prepare("SELECT count(*) n FROM sa_inventory_items").get().n,0);
 assert.equal((await changeVehiclePrivacy(a,{id:car,revision:1,private:false},now)).ok,true);const shared=await inventoryTarget(await f.actor(other),car,false);assert.equal(shared.canManage,false);assert.equal(await inventoryTarget(await f.actor(other),car,true),null);
 assert.equal((await changeVehiclePrivacy(a,{id:car,revision:2,private:true},now)).ok,true);f.grant(owner,0);a=await f.actor(owner);assert.equal((await ownedInventoryList(a)).items.length,0);assert.equal(await inventoryTarget(a,car,false),null);assert.equal(await inventoryTarget(await f.actor(other),car,false),null);
 }finally{f.sql.close()}
});
test("adoption keeps car, media and fuel IDs; old organization table cannot disclose them",async()=>{
 const f=fixture();try{f.grant(owner,1);f.sql.prepare("INSERT INTO sa_inventory_items(organization_id,id,kind,name,unit,quantity_milli,status,details_json,created_at,updated_at) VALUES(?,?,'vehicle','Test','vnt.',1000,'active','{}',?,?)").run(org,car,now,now);
 const fuel=id(5),media=id(6);f.sql.prepare("INSERT INTO sa_inventory_fuel(organization_id,id,vehicle_id,actor_id,filled_on,liters_milli,cents,created_at) VALUES(?,?,?,?,?,?,?,?)").run(org,fuel,car,owner,"2026-12-09",10000,1500,now);
 f.sql.prepare("INSERT INTO sa_inventory_media(organization_id,id,item_id,purpose,fuel_id,mime_type,bytes,full_sha256,state,created_at) VALUES(?,?,?,'fuel_receipt',?,'image/webp',1,?,'active',?)").run(org,media,car,fuel,"a".repeat(64),now);
 assert.equal((await changeVehiclePrivacy(await f.actor(owner),{id:car,revision:1,private:true},now)).ok,true);
 for(const table of ["items","fuel","media"]){assert.equal(f.sql.prepare("SELECT count(*) n FROM sa_inventory_"+table).get().n,0);assert.equal(f.sql.prepare("SELECT count(*) n FROM sa_owned_inventory_"+table).get().n,1)}
 assert.equal(f.sql.prepare("SELECT id FROM sa_owned_inventory_fuel").get().id,fuel);assert.equal(f.sql.prepare("SELECT id FROM sa_owned_inventory_media").get().id,media);assert.deepEqual(f.sql.prepare("PRAGMA foreign_key_check").all(),[]);
 }finally{f.sql.close()}
});

test("active admin can manage own private car without an explicit grant; another admin cannot read or adopt it",async()=>{const f=fixture();try{f.sql.prepare("UPDATE sa_memberships SET role='admin'").run();assert.equal(await vehicleGrant(f.db,org,owner),true);f.grant(owner,0);assert.equal(await vehicleGrant(f.db,org,owner),true);const a=await f.actor(owner);assert.equal((await createOwnedVehicle(a,{id:car,kind:"vehicle",revision:0,name:"Admin car",location:"",status:"active",icon:"car-front",visual:"photo",privateVehicle:true},{plate:"TEST"},now)).ok,true);const b=await f.actor(other);assert.equal(b.canPrivate,true);assert.equal((await ownedInventoryList(b)).items.length,0);assert.equal(await inventoryTarget(b,car,false),null);assert.equal((await changeVehiclePrivacy(b,{id:car,revision:1,private:false},now)).ok,false);f.sql.prepare("UPDATE sa_memberships SET active=0 WHERE user_id=?").run(owner);assert.equal(await vehicleGrant(f.db,org,owner),false);}finally{f.sql.close()}});
