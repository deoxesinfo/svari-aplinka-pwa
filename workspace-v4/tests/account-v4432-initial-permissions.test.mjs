import test from "node:test";
import assert from "node:assert/strict";
import {prepareAccount} from "../server/account-contract.mjs";
import {buildAccountBatch} from "../server/account-write-sql.mjs";
const id=n=>"00000000-0000-4000-8000-"+String(n).padStart(12,"0");
const actor={id:id(1),org:id(2)},ids={user:id(3),event:id(4)},person={id:id(5),name:"Test",role:"darbuotojas",status:"aktyvus",updatedAt:"rev"},now="2026-12-03T08:00:00Z";
const cmd={action:"prepare",personId:person.id,email:"test@example.com",permissions:{jobs:"edit"}};
test("initial grants use exact allowlist and default deny",()=>{const p=prepareAccount(cmd,actor,null,person,ids,now);assert.equal(p.initialPermissions,true);assert.equal(p.permissions.jobs,"edit");assert.equal(p.permissions.settings,"none");assert.throws(()=>prepareAccount({...cmd,permissions:{account:"edit"}},actor,null,person,ids,now));});
test("initial grants are in same guarded D1 batch",()=>{const p=prepareAccount(cmd,actor,null,person,ids,now);const b=buildAccountBatch(p,"hash","SELECT ? AS token,'a' AS userId,'o' AS organizationId,'admin' AS role");assert.equal(b.length,8);const s=b.find(x=>x.kind==="permissions");assert.ok(s.sql.includes("sa_activity_log"));assert.equal(JSON.parse(s.args[3]).jobs,"edit");});
