import { beforeAll, describe, expect, it, vi } from "vitest";
import { webcrypto } from "node:crypto";
import { ownOrganizations, readOwnedCollection, requireAccess, sessionUser, readOwnedPeople, readOwnedRecruitmentLinks, type SAContext } from "../../server/sa-v3-access";

beforeAll(() => vi.stubGlobal("crypto", webcrypto));

const ORG = "11111111-2222-4333-8444-555555555555";
const TOKEN = "A".repeat(43);
const validSession = { user_id:"user-1", email:"worker@example.invalid", display_name:"Darbuotojas" };
function mockDb(overrides: {
  session?: typeof validSession | null; role?: string | null; access?: string | null;
  addresses?: unknown[]; jobs?: unknown[]; people?: unknown[]; recruitment?: unknown[]; organizations?: unknown[];
} = {}) {
  const calls: { sql: string; args: unknown[] }[] = [];
  return {
    calls,
    prepare(sql: string) {
      const statement = {
        bind(...args: unknown[]) {
          calls.push({ sql, args });
          return statement;
        },
        async first<T>() {
          if (sql.includes("FROM sa_sessions s")) return (overrides.session === undefined ? validSession : overrides.session) as T | null;
          if (sql.includes("FROM sa_memberships WHERE")) return (overrides.role === undefined ? { role: "manager" } : overrides.role ? { role: overrides.role } : null) as T | null;
          if (sql.includes("FROM sa_user_permissions WHERE")) return (overrides.access === undefined ? { access: "view" } : overrides.access ? { access: overrides.access } : null) as T | null;
          throw new Error("Unrecognized scalar query");
        },
        async all<T>() {
          if (sql.includes("FROM sa_memberships m")) return { results: (overrides.organizations || []) as T[] };
          if (sql.includes("FROM sa_addresses")) return { results: (overrides.addresses || []) as T[] };
          if (sql.includes("FROM sa_jobs")) return { results: (overrides.jobs || []) as T[] };
          if (sql.includes("FROM sa_people")) return { results: (overrides.people || []) as T[] };
          if (sql.includes("FROM sa_recruitment_links")) return { results: (overrides.recruitment || []) as T[] };
          throw new Error("Unrecognized list query");
        }
      };
      return statement;
    }
  };
}
function context(db?: ReturnType<typeof mockDb>, headers: Record<string,string> = {}): SAContext {
  return {
    request: new Request("https://example.pages.dev/api/v3/jobs", {
      headers: { cookie: "__Host-sa_session=" + TOKEN, "x-organization-id": ORG, ...headers }
    }),
    env: { SA_DB: db }
  };
}
async function status(value: Promise<Response | unknown>): Promise<number> {
  const result = await value;
  return result instanceof Response ? result.status : 200;
}

describe("ŠA V3.0 server-side D1 access – TEST only", () => {
  it("fails closed when D1 is missing", async () => {
    expect(await status(sessionUser(context()))).toBe(503);
  });
  it("rejects missing and malformed session cookies", async () => {
    const db = mockDb();
    expect(await status(sessionUser(context(db,{cookie:""})))).toBe(401);
    expect(await status(sessionUser(context(db,{cookie:"__Host-sa_session=short"})))).toBe(401);
    expect(db.calls).toHaveLength(0);
  });
  it("requires nonrevoked nonexpired session and active account in SQL", async () => {
    const db = mockDb({session:null});
    expect(await status(sessionUser(context(db)))).toBe(401);
    const sql = db.calls[0].sql;
    expect(sql).toContain("s.revoked_at IS NULL");
    expect(sql).toContain("s.expires_at >");
    expect(sql).toContain("u.suspended_at IS NULL");
    expect(sql).toContain("u.deleted_at IS NULL");
    expect(db.calls[0].args[0]).toMatch(/^[a-f0-9]{64}$/);
    expect(db.calls[0].args[0]).not.toBe(TOKEN);
  });
  it("requires valid organization UUID and active membership", async () => {
    const db = mockDb();
    expect(await status(requireAccess(context(db,{"x-organization-id":"not-a-uuid"}),"jobs"))).toBe(400);
    expect(db.calls.some(x=>x.sql.includes("FROM sa_memberships WHERE"))).toBe(false);
    expect(await status(requireAccess(context(mockDb({role:null})),"jobs"))).toBe(403);
  });
  it("fails closed on absent or denied per-module access", async () => {
    expect(await status(requireAccess(context(mockDb({access:null})),"jobs"))).toBe(403);
    expect(await status(requireAccess(context(mockDb({access:"none"})),"jobs"))).toBe(403);
    expect(await status(requireAccess(context(mockDb({access:"edit"})),"jobs"))).toBe(200);
  });
  it("requires non-suspended and fully activated account directory membership", async () => {
    const db = mockDb({role:"manager"});
    expect(await status(requireAccess(context(db),"jobs"))).toBe(200);
    const q = db.calls.find(c=>c.sql.includes("FROM sa_memberships WHERE"))!;
    expect(q.sql).toContain("EXISTS (SELECT 1 FROM sa_account_directory d");
    expect(q.sql).toContain("d.suspended_at IS NULL");
    expect(q.sql).toContain("d.deleted_at IS NULL");
    expect(q.sql).toContain("d.activation_completed_at IS NOT NULL");
    expect(q.args).toEqual([ORG,"user-1"]);
  });
  it("admin can read while worker without permission cannot", async () => {
    const db = mockDb({role:"admin",access:null});
    expect(await status(requireAccess(context(db),"jobs"))).toBe(200);
    expect(db.calls.some(x=>x.sql.includes("FROM sa_user_permissions WHERE"))).toBe(false);
  });
  it("only exposes own tenant collection using a bound parameter and no SQL writes", async () => {
    const db = mockDb({jobs:[{id:"job-1",data_json:'{"name":"Test"}',status:"laukia",updated_at:"2026-11-30T00:00:00Z",archived_at:null}]});
    const response = await readOwnedCollection(context(db), "jobs");
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect((await response.json()).items[0].data.name).toBe("Test");
    const q = db.calls.find(x=>x.sql.includes("FROM sa_jobs"))!;
    expect(q.sql).toContain("WHERE organization_id=? AND deleted_at IS NULL");
    expect(q.args).toEqual([ORG,201,0]);
    for (const call of db.calls) expect(call.sql).not.toMatch(/\b(?:INSERT|UPDATE|DELETE|DROP|TRUNCATE)\b/i);
  });
  it("preserves LIVE admin-only recruitment rules, even for managers with people:view", async () => {
    const denied = mockDb({access:"none"});
    expect((await readOwnedPeople(context(denied))).status).toBe(403);
    expect((await readOwnedRecruitmentLinks(context(denied))).status).toBe(403);
    expect(denied.calls.some(c=>c.sql.includes("FROM sa_people") || c.sql.includes("FROM sa_recruitment_links"))).toBe(false);

    const worker = mockDb({role:"manager",
      people:[{id:"p1",data_json:'{"name":"TEST"}',status:"aktyvus",updated_at:"2026-11-30T00:00:00Z"}],
      recruitment:[{id:"r1",data_json:'{"title":"PRIVATE"}',created_at:"2026-11-30T00:00:00Z"}]
    });
    const persons = await readOwnedPeople(context(worker));
    expect(persons.status).toBe(200);
    expect((await persons.json()).items[0].data.name).toBe("TEST");
    expect((await readOwnedRecruitmentLinks(context(worker))).status).toBe(403);
    expect(worker.calls.some(c=>c.sql.includes("FROM sa_recruitment_links"))).toBe(false);

    const admin = mockDb({role:"admin",recruitment:[
      {id:"r1",data_json:'{"title":"PRIVATE"}',created_at:"2026-11-30T00:00:00Z"}
    ]});
    const links = await readOwnedRecruitmentLinks(context(admin));
    expect(links.status).toBe(200);
    expect((await links.json()).items[0].data.title).toBe("PRIVATE");
    const q=admin.calls.filter(c=>c.sql.includes("FROM sa_recruitment_links"));
    expect(q).toHaveLength(1);
    expect(q[0].args).toEqual([ORG,201,0]);
  });

  it("rejects malformed or out-of-range pagination without touching collection rows", async () => {
    const bad = mockDb();
    const make = (query: string) => {
      const current = context(bad);
      return {...current, request:new Request("https://example.pages.dev/api/v3/jobs?" + query, {
        headers:{cookie:"__Host-sa_session=" + TOKEN,"x-organization-id":ORG}
      })};
    };
    for (const query of ["page=0","page=-1","page=501","page=x","page=1&page=2"]) {
      expect((await readOwnedCollection(make(query),"jobs")).status).toBe(400);
    }
    expect(bad.calls.some(call=>call.sql.includes("FROM sa_jobs"))).toBe(false);
  });

  it("organization listing is restricted to the session identity", async () => {
    const db = mockDb({organizations:[{id:ORG,name:"Švari Aplinka",role:"worker"}]});
    const response = await ownOrganizations(context(db));
    expect(response.status).toBe(200);
    const q = db.calls.find(x=>x.sql.includes("FROM sa_memberships m"))!;
    expect(q.args).toEqual(["user-1"]);
    expect(q.sql).toContain("JOIN sa_account_directory d");
    expect(q.sql).toContain("d.suspended_at IS NULL");
    expect(q.sql).toContain("d.deleted_at IS NULL");
    expect(q.sql).toContain("d.activation_completed_at IS NOT NULL");
  });
});
