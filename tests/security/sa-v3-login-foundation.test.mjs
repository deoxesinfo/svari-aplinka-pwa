import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readLoginInput } from "../../server/security/login-input.ts";
import { newSessionMaterial, sessionCookie } from "../../server/security/session-material.ts";
const request = (body, type = "application/json", extra = {}) => new Request("https://test.pages.dev/api/v3/auth/login", { method: "POST", headers: { "content-type": type, ...extra }, body });
test("normalizes email without modifying password", async () => {
  assert.deepEqual(await readLoginInput(request(JSON.stringify({ email: " Test@Example.invalid ", password: " Žodis  " }))), { email: "test@example.invalid", password: " Žodis  " });
});
test("rejects unexpected fields and malformed credentials", async () => {
  for (const body of ["{", "[]", "null", JSON.stringify({ email: "x", password: "p" }), JSON.stringify({ email: "a@b.c", password: "" }), JSON.stringify({ email: "a@b.c", password: "p", role: "admin" }), JSON.stringify({ email: "a@b.c", password: "ž".repeat(513) })]) assert.equal(await readLoginInput(request(body)), null);
});
test("rejects non-JSON, GET and excessive body even without content-length", async () => {
  assert.equal(await readLoginInput(request("{}", "text/plain")), null);
  assert.equal(await readLoginInput(new Request("https://test.pages.dev")), null);
  assert.equal(await readLoginInput(request("{}", "application/json", { "content-length": "4097" })), null);
  assert.equal(await readLoginInput(request(" ".repeat(4097))), null);
});
test("session material is unique, opaque, hashed and expires in 12 hours", async () => {
  const now = 1796040000000;
  const a = await newSessionMaterial(now), b = await newSessionMaterial(now);
  assert.match(a.token, /^[A-Za-z0-9_-]{43}$/);
  assert.notEqual(a.token, b.token);
  assert.notEqual(a.id, b.id);
  assert.equal(a.tokenHash, createHash("sha256").update(a.token).digest("hex"));
  assert.equal(Date.parse(a.expiresAt) - now, 43200000);
});
test("session cookie is host-only and cannot accept injected attributes", () => {
  const cookie = sessionCookie("A".repeat(43));
  assert.match(cookie, /^__Host-sa_session=/);
  assert.match(cookie, /Path=\/; HttpOnly; Secure; SameSite=Strict; Max-Age=43200$/);
  assert.doesNotMatch(cookie, /Domain=/i);
  assert.throws(() => sessionCookie("A".repeat(43) + "; Domain=evil.invalid"));
});
test("invalid clock fails closed", async () => {
  await assert.rejects(() => newSessionMaterial(NaN), /INVALID_SESSION_CLOCK/);
});
