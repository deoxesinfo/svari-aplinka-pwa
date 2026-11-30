// Run manually with Node 22.16+: node --experimental-strip-types --test tests/security/sa-v3-readonly-api-sqlite.test.mjs
// No external provider, no GitHub Actions, no Supabase data; all rows are synthetic and in-memory.
import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import {
  sessionUser, requireAccess, ownOrganizations, readOwnedCollection,
  readOwnedPeople, readOwnedRecruitmentLinks
} from "../../server/sa-v3-access.ts";

const orgA = "11111111-2222-4333-8444-555555555555";
const orgB = "22222222-3333-4444-8555-666666666666";
const token = "A".repeat(43); // TEST ONLY, not a credential used outside this in-memory DB
const hash = createHash("sha256").update(token).digest("hex");
const migrations = [1,2,3].map(n => readFileSync(
  new URL("../../db/migrations/000"+n+"_sa_v3_"+["core","messaging_photos","compatibility"][n-1]+".sql", import.meta.url), "utf8"
));

function fixture() {
  const db = new DatabaseSync(":memory:");
  db.exec("PRAGMA foreign_keys=ON");
  migrations.forEach(sql => db.exec(sql));
  for (const org of [orgA,orgB])
    db.prepare("INSERT INTO sa_organizations(id,name) VALUES (?,?)").run(org,org);
  db.prepare("INSERT INTO sa_users(id,email,display_name) VALUES (?,?,?)")
    .run("u1","u1@example.invalid","Worker");
  db.prepare("INSERT INTO sa_memberships(organization_id,user_id,role,active) VALUES (?,?,?,?)")
    .run(orgA,"u1","manager",1);
  db.prepare("INSERT INTO sa_account_directory(organization_id,user_id,email,activation_required) VALUES (?,?,?,?)")
    .run(orgA,"u1","u1@example.invalid",0);
  for (const module of ["jobs","addresses","people"])
    db.prepare("INSERT INTO sa_user_permissions(organization_id,user_id,module,access) VALUES (?,?,?,?)")
      .run(orgA,"u1",module,"view");
  db.prepare("INSERT INTO sa_sessions(id,user_id,session_token_hash,expires_at) VALUES (?,?,?,?)")
    .run("session1","u1",hash,"2099-12-31T23:59:59.999Z");
  db.prepare("INSERT INTO sa_addresses(id,organization_id,data_json) VALUES (?,?,?)")
    .run("a1",orgA,'{"name":"Test address"}');
  db.prepare("INSERT INTO sa_addresses(id,organization_id,data_json) VALUES (?,?,?)")
    .run("b1",orgB,'{"name":"Other organization"}');
  db.prepare("INSERT INTO sa_jobs(id,organization_id,address_id,data_json) VALUES (?,?,?,?)")
    .run("j1",orgA,"a1",'{"name":"Test job"}');
  db.prepare("INSERT INTO sa_jobs(id,organization_id,address_id,data_json) VALUES (?,?,?,?)")
    .run("j2",orgB,"b1",'{"name":"Other job"}');
  db.prepare("INSERT INTO sa_people(id,organization_id,data_json) VALUES (?,?,?)")
    .run("p1",orgA,'{"name":"Test person"}');
  db.prepare("INSERT INTO sa_recruitment_links(id,organization_id,data_json) VALUES (?,?,?)")
    .run("r1",orgA,'{"title":"Test role"}');
  const prepare = sql => ({ bind(...args) {
    const statement = db.prepare(sql);
    return { first: async () => statement.get(...args) ?? null,
      all: async () => ({results:statement.all(...args)}) };
  }});
  const ctx = (org = orgA, cookie = token) => ({
    request:new Request("https://example.pages.dev/api/v3/jobs", {
      headers:{cookie:cookie===null?"":`__Host-sa_session=${cookie}`,"x-organization-id":org}
    }),
    env:{SA_DB:{prepare}}
  });
  return {db,ctx};
}
const status = result => result instanceof Response ? result.status : 200;

test("missing D1, missing session and malformed cookie reject access", async () => {
  const {db,ctx} = fixture();
  try {
    assert.equal(status(await sessionUser(ctx(orgA,null))),401);
    assert.equal(status(await sessionUser(ctx(orgA,"bad"))),401);
    assert.equal(status(await sessionUser({...ctx(),env:{}})),503);
  } finally {db.close();}
});
test("valid session reads only own tenant jobs, addresses, people and organizations", async () => {
  const {db,ctx} = fixture();
  try {
    assert.equal(status(await sessionUser(ctx())),200);
    const me=await ownOrganizations(ctx());
    assert.equal(me.status,200);
    assert.equal((await me.json()).organizations.length,1);
    for(const [reader,expected] of [
      [c=>readOwnedCollection(c,"jobs"),"j1"],
      [c=>readOwnedCollection(c,"addresses"),"a1"],
      [readOwnedPeople,"p1"]
    ]) {
      const response=await reader(ctx());
      assert.equal(response.status,200);
      assert.equal(response.headers.get("cache-control"),"no-store");
      const data=await response.json();
      assert.equal(data.items.length,1);
      assert.equal(data.items[0].id,expected);
    }
  } finally {db.close();}
});
test("201+ own-tenant records are available through stable bounded pages", async () => {
  const {db,ctx}=fixture();
  try {
    const insert=db.prepare("INSERT INTO sa_jobs(id,organization_id,address_id,data_json) VALUES (?,?,?,?)");
    for(let i=0;i<205;i++) {
      insert.run("bulk-"+String(i).padStart(3,"0"),orgA,"a1",'{"name":"TEST"}');
    }
    const first=await readOwnedCollection(ctx(),"jobs");
    assert.equal(first.status,200);
    const one=await first.json();
    assert.equal(one.items.length,200);
    assert.equal(one.page,1);
    assert.equal(one.nextPage,2);
    const page2={...ctx(),request:new Request("https://example.pages.dev/api/v3/jobs?page=2", {
      headers:{cookie:"__Host-sa_session="+token,"x-organization-id":orgA}
    })};
    const second=await readOwnedCollection(page2,"jobs");
    assert.equal(second.status,200);
    const two=await second.json();
    assert.equal(two.items.length,6);
    assert.equal(two.nextPage,null);
    const ids=[...one.items,...two.items].map(x=>x.id);
    assert.equal(ids.length,new Set(ids).size);
    assert.ok(!ids.includes("j2"),"other tenant job must never be returned");
    const bad={...page2,request:new Request("https://example.pages.dev/api/v3/jobs?page=501", {
      headers:{cookie:"__Host-sa_session="+token,"x-organization-id":orgA}
    })};
    assert.equal((await readOwnedCollection(bad,"jobs")).status,400);
  } finally {db.close();}
});
test("recruitment links remain strictly admin-only, as in the previous PWA", async () => {
  const {db,ctx}=fixture();
  try {
    assert.equal((await readOwnedRecruitmentLinks(ctx())).status,403);
    db.prepare("UPDATE sa_memberships SET role='manager' WHERE organization_id=? AND user_id=?").run(orgA,"u1");
    assert.equal((await readOwnedRecruitmentLinks(ctx())).status,403);
    db.prepare("UPDATE sa_memberships SET role='admin' WHERE organization_id=? AND user_id=?").run(orgA,"u1");
    const result=await readOwnedRecruitmentLinks(ctx());
    assert.equal(result.status,200);
    const body=await result.json();
    assert.equal(body.items.length,1);
    assert.equal(body.items[0].id,"r1");
    assert.equal((await readOwnedRecruitmentLinks(ctx(orgB))).status,403);
  } finally {db.close();}
});
test("header of a foreign organization cannot grant unauthorized access", async () => {
  const {db,ctx}=fixture();
  try {
    assert.equal(status(await requireAccess(ctx(orgB),"jobs")),403);
    assert.equal(status(await requireAccess(ctx("wrong-org-id"),"jobs")),400);
  } finally {db.close();}
});
test("module denial, account suspension, account removal and pending activation reject reads", async () => {
  const {db,ctx}=fixture();
  try {
    db.prepare("UPDATE sa_user_permissions SET access='none' WHERE organization_id=? AND module='people'").run(orgA);
    assert.equal((await readOwnedPeople(ctx())).status,403);
    assert.equal((await readOwnedRecruitmentLinks(ctx())).status,403);
    db.prepare("UPDATE sa_account_directory SET suspended_at=? WHERE organization_id=?")
      .run("2026-11-30T00:00:00.000Z",orgA);
    assert.equal(status(await requireAccess(ctx(),"jobs")),403);
    assert.equal((await (await ownOrganizations(ctx())).json()).organizations.length,0);
    db.prepare("UPDATE sa_account_directory SET suspended_at=NULL,deleted_at=? WHERE organization_id=?")
      .run("2026-11-30T00:00:00.000Z",orgA);
    assert.equal(status(await requireAccess(ctx(),"jobs")),403);
    db.prepare("UPDATE sa_account_directory SET deleted_at=NULL,activation_required=1,activation_completed_at=NULL WHERE organization_id=?").run(orgA);
    assert.equal(status(await requireAccess(ctx(),"jobs")),403);
  } finally {db.close();}
});
test("revoked session, expired session and suspended user cannot read", async () => {
  const {db,ctx}=fixture();
  try {
    db.prepare("UPDATE sa_sessions SET revoked_at='2026-11-30T00:00:00.000Z'").run();
    assert.equal(status(await sessionUser(ctx())),401);
    db.prepare("UPDATE sa_sessions SET revoked_at=NULL,expires_at='2020-01-01T00:00:00.000Z'").run();
    assert.equal(status(await sessionUser(ctx())),401);
    db.prepare("UPDATE sa_sessions SET expires_at='2099-12-31T23:59:59.999Z'").run();
    db.prepare("UPDATE sa_users SET suspended_at='2026-11-30T00:00:00.000Z'").run();
    assert.equal(status(await sessionUser(ctx())),401);
  } finally {db.close();}
});

test("write preflight rejects view-only, wrong tenant and cross-origin before business writes",async()=>{
 const {db,ctx}=fixture();
 try{
  const write=(org=orgA,origin="https://example.pages.dev")=>({...ctx(org),request:new Request("https://example.pages.dev/api/v3/jobs",{method:"POST",headers:{origin,cookie:"__Host-sa_session="+token,"x-organization-id":org}})});
  assert.equal(status(await requireAccess(write(),"jobs","write")),403);
  db.prepare("UPDATE sa_user_permissions SET access='edit' WHERE organization_id=? AND module='jobs'").run(orgA);
  assert.equal(status(await requireAccess(write(),"jobs","write")),200);
  assert.equal(status(await requireAccess(write(orgB),"jobs","write")),403);
  assert.equal(status(await requireAccess(write(orgA,"https://other.invalid"),"jobs","write")),403);
  assert.equal(status(await requireAccess(ctx(),"jobs","write")),403);
 }finally{db.close();}
});

test("worker cannot read whole tenant without assignment scope",async()=>{const {db,ctx}=fixture();try{db.exec("UPDATE sa_memberships SET role=\'worker\'");assert.equal((await readOwnedCollection(ctx(),"jobs")).status,403)}finally{db.close()}});
