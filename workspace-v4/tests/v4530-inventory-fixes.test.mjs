import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import {purgeArchivedInventory} from "../server/inventory-archive-purge.mjs";
import {vehicleDetailsWithMileageDate} from "../server/inventory-vehicle-details.mjs";
import {inventoryPhotoKey} from "../server/inventory-contract.mjs";
const id=n=>"10000000-0000-4000-8000-"+String(n).padStart(12,"0"),org=id(1),item=id(3);
function fixture(){
 const sql=new DatabaseSync(":memory:");sql.exec("PRAGMA foreign_keys=ON;CREATE TABLE sa_organizations(id TEXT PRIMARY KEY);");
 sql.exec(readFileSync(new URL("../../research/sa-inventory-v1/0015-candidate.sql",import.meta.url),"utf8"));
 for(const o of [org,id(2)]){
 sql.prepare("INSERT INTO sa_organizations VALUES(?)").run(o);
 sql.prepare("INSERT INTO sa_inventory_items(organization_id,id,kind,name,unit,quantity_milli,status,details_json,created_at,updated_at,archived_at) VALUES(?,?,'vehicle','Caddy','vnt.',1000,'inactive','{\"_trashAt\":\"old\"}','old','old','old')").run(o,item);
 sql.prepare("INSERT INTO sa_inventory_fuel(organization_id,id,vehicle_id,actor_id,filled_on,liters_milli,cents,created_at) VALUES(?,?,?,?,?,1000,100,'now')").run(o,id(4),item,id(5),"2026-12-06");
 sql.prepare("INSERT INTO sa_inventory_media(organization_id,id,item_id,purpose,fuel_id,mime_type,bytes,thumb_bytes,full_sha256,state,created_at) VALUES(?,?,?,'fuel_receipt',?,'image/webp',1,1,?,'active','now')").run(o,id(6),item,id(4),"a".repeat(64));
 }
 const db={prepare(q){return {bind(...args){const stmt=sql.prepare(q);return {first:async()=>stmt.get(...args),all:async()=>({success:true,results:stmt.all(...args)}),run:()=>({success:true,results:stmt.all(...args)})};}};},async batch(stmts){sql.exec("BEGIN");try{const result=stmts.map(s=>s.run());sql.exec("COMMIT");return result;}catch(e){sql.exec("ROLLBACK");throw e;}}};
 const objects=new Set([org,id(2)].flatMap(o=>["full","thumb"].map(v=>inventoryPhotoKey("test",o,item,id(6),v))));
 const media={mode:"test",bucket:{delete:async keys=>{for(const k of keys)objects.delete(k);},list:async ({prefix})=>({objects:[...objects].filter(k=>k.startsWith(prefix)),truncated:false})}};
 const input={db,org,id:item,revision:1,guard:"1",auth:[],media,authorize:async()=>true};
 return {sql,objects,input};
}
test("mileage date reflects changed mileage only and never invents legacy dates",()=>{
 const now="2026-12-06T10:00:00Z",old="2026-12-01T10:00:00Z";
 assert.deepEqual(vehicleDetailsWithMileageDate({odometer:145648},null,now),{odometer:145648,odometerUpdatedAt:now});
 assert.deepEqual(vehicleDetailsWithMileageDate({odometer:145648,notes:"new"},{odometer:145648,odometerUpdatedAt:old},now),{odometer:145648,notes:"new",odometerUpdatedAt:old});
 assert.deepEqual(vehicleDetailsWithMileageDate({odometer:145648},{odometer:145648},now),{odometer:145648});
 assert.equal(vehicleDetailsWithMileageDate({odometer:145649},{odometer:145648},now).odometerUpdatedAt,now);
 assert.deepEqual(vehicleDetailsWithMileageDate({odometer:null},{odometer:145648,odometerUpdatedAt:old},now),{odometer:null});
});
test("purge archived item with fuel and receipt; another tenant remains intact",async()=>{
 const {sql,objects,input}=fixture();try{
 assert.equal((await purgeArchivedInventory({...input,revision:2})).ok,false);
 assert.equal(objects.size,4);
 assert.equal((await purgeArchivedInventory(input)).ok,true);
 for(const table of ["sa_inventory_items","sa_inventory_fuel","sa_inventory_media"])assert.equal(sql.prepare("SELECT count(*) n FROM "+table+" WHERE organization_id=?").get(org).n,0);
 assert.equal(objects.size,2);assert.equal(sql.prepare("SELECT count(*) n FROM sa_inventory_items WHERE organization_id=?").get(id(2)).n,1);
 }finally{sql.close();}
});
test("pending upload and disabled storage fail before deletion; R2 failure leaves resumable archived lock",async()=>{
 const {sql,objects,input}=fixture();try{
 sql.prepare("UPDATE sa_inventory_media SET state='pending' WHERE organization_id=?").run(org);
 assert.equal((await purgeArchivedInventory(input)).code,"INVENTORY_UPLOAD_PENDING");
 sql.prepare("UPDATE sa_inventory_media SET state='active' WHERE organization_id=?").run(org);
 assert.equal((await purgeArchivedInventory({...input,media:null})).code,"INVENTORY_PURGE_MEDIA_DISABLED");
 const broken={...input.media,bucket:{delete:async()=>{throw Error("R2");},list:async()=>({objects:[],truncated:false})}};
 await assert.rejects(purgeArchivedInventory({...input,media:broken}),/R2/);
 assert.equal(sql.prepare("SELECT json_extract(details_json,'$._archivePurgePending') n FROM sa_inventory_items WHERE organization_id=?").get(org).n,1);
 assert.equal(objects.size,4);
 assert.equal((await purgeArchivedInventory(input)).ok,true);
 assert.equal(objects.size,2);
 }finally{sql.close();}
});
test("maintenance cards use configured values and no synthetic date; restore cannot interrupt purge",()=>{
 const route=readFileSync(new URL("../src/routes/inventory-candidate.tsx",import.meta.url),"utf8"),handler=readFileSync(new URL("../server/inventory-handler.ts",import.meta.url),"utf8");
 assert.ok(route.includes('{a.inspection&&<Term'));assert.ok(route.includes('{(a.insurance||a.insuranceProvider)&&<Term'));assert.ok(route.includes('subtitle={a.insuranceProvider} date={a.insurance??null}'));assert.ok(route.includes('a.oilDate||Number.isSafeInteger(a.oilKm)'));assert.ok(route.includes('target!-odometer!'));assert.ok(route.includes('mileageDate(a.odometerUpdatedAt)'));assert.ok(handler.includes('$._archivePurgePending'));
});
