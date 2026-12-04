import test from "node:test";
import assert from "node:assert/strict";
import { pbkdf2Sync, scryptSync } from "node:crypto";
import { hashNewPassword, verifyPassword, validNewPassword, PASSWORD_ALGORITHM, LEGACY_PASSWORD_ALGORITHM, SCRYPT_OPTIONS } from "../../server/security/password-kdf.ts";
const password = "A safe test phrase ž 🌳";
test("new password policy counts Unicode code points and does not trim", () => {
  assert.equal(validNewPassword("a".repeat(11)), false);
  assert.equal(validNewPassword("a".repeat(12)), true);
  assert.equal(validNewPassword("🌳".repeat(12)), true);
  assert.equal(validNewPassword("a".repeat(15)+"\ud800"), false);
  assert.equal(validNewPassword("ž".repeat(513)), false);
});
test("random salt, strong KDF, exact password comparison", async () => {
  const a = await hashNewPassword(password), b = await hashNewPassword(password);
  assert.equal(a.algorithm, PASSWORD_ALGORITHM);
  assert.match(a.hash, /^[a-f0-9]{64}:[a-f0-9]{64}$/);
  assert.notEqual(a.hash, b.hash);
  assert.equal(await verifyPassword(password,a.algorithm,a.hash),true);
  assert.equal(await verifyPassword(password+" ",a.algorithm,a.hash),false);
  const [salt,key] = a.hash.split(":");
  assert.equal(key,scryptSync(password,Buffer.from(salt,"hex"),32,{N:16384,r:8,p:5,maxmem:32*1024*1024}).toString("hex"));
});
test("invalid password and algorithm fail closed",async()=>{
  await assert.rejects(()=>hashNewPassword("short"),/PASSWORD_POLICY_REJECTED/);
  assert.equal(await verifyPassword(password,"sha256","a".repeat(64)+":"+"b".repeat(64)),false);
  for(const record of [null,"", "a:b", "a".repeat(64)+":"+"G".repeat(64)])assert.equal(await verifyPassword(password,PASSWORD_ALGORITHM,record),false);
});

test("legacy 600k credentials remain readable without any downgrade",async()=>{const salt=Buffer.alloc(32,7);const hash=salt.toString("hex")+":"+pbkdf2Sync(password,salt,600000,32,"sha256").toString("hex");assert.equal(await verifyPassword(password,LEGACY_PASSWORD_ALGORITHM,hash),true);assert.equal(await verifyPassword(password,PASSWORD_ALGORITHM,hash),false);assert.deepEqual(SCRYPT_OPTIONS,{N:16384,r:8,p:5,maxmem:32*1024*1024});});
