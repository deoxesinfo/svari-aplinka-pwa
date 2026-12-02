import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync,readdirSync} from "node:fs";
import {emptyBootstrapPredicate,EMPTY_BOOTSTRAP_9} from "../../server/security/empty-bootstrap-schema.mjs";
const dir=new URL("../../db/migrations/",import.meta.url);
test("0001–0009 clean bootstrap succeeds, refuses nonempty and incomplete schema",async()=>{const db=new DatabaseSync(":memory:");try{db.exec("PRAGMA foreign_keys=ON");for(const f of readdirSync(dir).filter(x=>/^000[1-9]_.*\.sql$/.test(x)).sort())db.exec(readFileSync(new URL(f,dir),"utf8"));const binding={prepare:sql=>({first:async()=>db.prepare(sql).get()})};const p=await emptyBootstrapPredicate(binding);assert.equal(p,EMPTY_BOOTSTRAP_9);const allowed=()=>db.prepare("SELECT CASE WHEN "+p+" THEN 1 ELSE 0 END AS allowed").get().allowed;assert.equal(allowed(),1);db.prepare("INSERT INTO sa_organizations(id,name) VALUES(?,?)").run("test","Test");assert.equal(allowed(),0);db.exec("DROP TRIGGER sa_v4_media_lease_scope");await assert.rejects(emptyBootstrapPredicate(binding));}finally{db.close();}});
