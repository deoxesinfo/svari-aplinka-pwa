# ŠA V3.0 – Cloudflare Native PWA | preparation branch

Status: **SOURCE PREPARATION ONLY**. This branch is not deployed to Cloudflare and is not a D1 migration execution.

## Verified baseline (2026-11-30)
- Repository: deoxesinfo/svari-aplinka-pwa, LIVE main commit 7eef35409124faae2892e6b1fe06e0ca137f65e4.
- Existing LIVE: GitHub Pages (Vite output dist), Supabase Auth + PostgreSQL + Edge Functions/Cron, R2 photo Worker.
- DC client: svari-aplinka. Cloudflare account + existing private R2 bucket linked. Pages project: none; D1 database: none.
- DC's universal release status: adapter_required. DC GitHub project binding: github_project_not_connected.
- ChatGPT GitHub connector can read/write the old deoxesinfo repository without DC GitHub, but it does not transfer repository ownership.
- GitHub Actions must not be added, enabled or used for this migration.

## Rollout order and hard stops
1. Branch off immutable LIVE SHA; prepare only migration and Pages-function source, no LIVE change.
2. Verify GitHub ownership/access after any future organization transfer; never assume transfer preserves old GitHub Pages site URL or ChatGPT app authorization.
3. Before Cloudflare Pages creation: root Wrangler conflict is isolated on V3 feature branch. Its unchanged snapshot is in `cloudflare/legacy-photo-worker/wrangler.toml`; the V3 root has no Wrangler file. LIVE main remains untouched. Pages dashboard/DC settings are the source of truth.
4. Cloudflare Pages Git Preview: build command npm run build, output dist, env VITE_PWA_BASE_PATH=/ (preview only), no custom DNS, no production deployment. Existing site uses TanStack hash history; the V3 branch manifest is set to /; verify Push SW registration scope and auth redirects in a separate Preview change.
5. Cloudflare D1: create isolated TEST database only after owner-approved DC PLAN -> APPROVE -> EXECUTE -> VERIFY. Apply REVIEWED SQL from db/migrations to TEST, confirm FK and smoke tests before any binding. Separate LIVE DB will be created after tests and its own approval.
6. Cloudflare Pages Functions: add SA_DB D1 binding and SA_PHOTOS private R2 binding, Preview only. /api/health is infrastructure-only; it is not an authenticated app.
7. Port auth/account lifecycle, per-module permissions, data API, photos/GPS, messages, Push, error handling, privacy and logging. Keep fail-closed server ACL and strict tenant isolation; D1 has no Supabase RLS.
8. Validate real users on TEST; only then prepare LIVE release and Supabase retirement as separately approved steps.

## Exact environment/binding contract
- Cloudflare Pages Function D1 binding: SA_DB (TEST ID in Preview; LIVE ID in Production).
- Private R2 binding: SA_PHOTOS. Do not expose public R2 URLs.
- Session signing/encryption and email provider credentials: Cloudflare secrets ONLY; never frontend VITE_ variables or repository files.
- Auth is NOT implemented by the SQL schema itself. Do not consider access safe until the server middleware, user enrollment and ACL tests pass.
- A zero-data launch means no Supabase user/password/job/address rows imported. Existing live Supabase stays untouched until final approval.

## Audit checklist
- GitHub main branch/head unchanged
- No Pages, D1, or R2 resource created yet
- No LIVE worker, domain, DNS, Supabase or GitHub Actions writes
- Schema tested with SQLite FK enforcement locally and eventually on D1 TEST
- GitHub source and DB migration SQL reviewed, backed up and tracked per commit
- Restore & rollback defined BEFORE Production release

Known blocker: DC infrastructure "universal_release" currently has no linked ŠA Pages adapter; the DC D1 migration operation is feature-gated. No automatic end-to-end migration should be claimed until real provider verification passes.
