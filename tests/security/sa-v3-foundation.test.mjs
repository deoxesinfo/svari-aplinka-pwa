// Run manually with: node --test tests/security/sa-v3-foundation.test.mjs
// No GitHub Actions required, no network and no provider writes.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";

const read = (file) => readFileSync(new URL("../../" + file, import.meta.url), "utf8");
const migrations = [
  read("db/migrations/0001_sa_v3_core.sql"),
  read("db/migrations/0002_sa_v3_messaging_photos.sql"),
  read("db/migrations/0003_sa_v3_compatibility.sql"),
];
const sql = migrations.join("\n");

test("D1 foundation never writes demo/legacy Supabase rows", () => {
  for (const migration of migrations) {
    assert.doesNotMatch(migration, /\b(?:DROP\s+TABLE|TRUNCATE|DELETE\s+FROM|UPDATE\s+sa_users)\b/i);
    assert.doesNotMatch(migration, /\b(?:BEGIN\s+TRANSACTION|COMMIT\s*;)\b/i);
    assert.match(migration, /INSERT OR IGNORE INTO sa_schema_versions/);
  }
  assert.doesNotMatch(sql, /supabase\.co|service_role|sb_secret_/i);
});

test("D1 schema has the required access, content and notification entities", () => {
  const tables = Array.from(sql.matchAll(/CREATE TABLE IF NOT EXISTS\s+(sa_[a-z0-9_]+)/gi), m => m[1]);
  assert.equal(new Set(tables).size, tables.length, "duplicate table");
  assert.equal(tables.length, 25, "all PWA feature tables should exist");
  for (const table of [
    "sa_organizations", "sa_users", "sa_sessions", "sa_memberships", "sa_user_permissions",
    "sa_addresses", "sa_people", "sa_jobs", "sa_work_schedules",
    "sa_photo_metadata", "sa_staff_messages", "sa_staff_message_receipts",
    "sa_push_subscriptions", "sa_push_outbox", "sa_activity_log",
    "sa_recruitment_links", "sa_account_directory", "sa_staff_message_purge_audit"
  ]) assert.ok(tables.includes(table), table + " missing");
  const targets = Array.from(sql.matchAll(/REFERENCES\s+(sa_[a-z0-9_]+)\s*\(/gi), m => m[1]);
  for (const target of targets) assert.ok(tables.includes(target), "FK target missing: " + target);
});

test("Cloudflare Pages probe is read-only and fail-closed", () => {
  const code = read("functions/api/health.ts");
  assert.match(code, /onRequestGet/);
  assert.match(code, /D1_BINDING_MISSING/);
  assert.match(code, /SCHEMA_NOT_APPLIED/);
  assert.match(code, /DATABASE_NOT_READY/);
  assert.match(code, /no-store/);
  assert.doesNotMatch(code, /\.run\(\)|DELETE\s+FROM|INSERT\s+INTO/);
});

test("Vite build base defaults to Pages root", () => {
  const config = read("vite.config.ts");
  assert.match(config, /VITE_PWA_BASE_PATH\\s*\\|\\|\\s*["']\\/["']/);
  assert.doesNotMatch(config, /base:\\s*process\\.env\\.VITE_PWA_BASE_PATH\\s*\\|\\|\\s*["']\\/svari-aplinka-pwa\\/["']/);
});

test("PWA install target uses Cloudflare domain root", () => {
  const manifest = JSON.parse(read("public/manifest.webmanifest"));
  assert.equal(manifest.start_url, "/");
  assert.equal(manifest.scope, "/");
  assert.equal(manifest.id, "/");
});

test("Legacy photo Worker stays isolated until approved cutover", () => {
  const config = read("cloudflare/legacy-photo-worker/wrangler.toml");
  assert.equal(existsSync(new URL("../../wrangler.toml", import.meta.url)), false, "Pages Preview must not read the legacy root Worker configuration");
  assert.match(config, /svari-aplinka-photos/);
  assert.match(config, /cloudflare\/photo-worker\.mjs/);
  assert.match(config, /svari-aplinka-foto/);
});
