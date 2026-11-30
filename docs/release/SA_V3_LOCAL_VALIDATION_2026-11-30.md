# ŠA V3.0 – offline validation evidence (2026-11-30)

**Scope:** isolated local validation. No Cloudflare, Supabase, GitHub Pages LIVE or DC Production write. Existing live `main` unchanged.

## Tested code
- GitHub `deoxesinfo/svari-aplinka-pwa`, feature branch `feat/sa-v3-cloudflare-preparation-20261130`.
- D1 SQL review source: `db/migrations/0001_sa_v3_core.sql`, `0002_sa_v3_messaging_photos.sql`, `0003_sa_v3_compatibility.sql`.
- Git blob SHAs (exact reviewed source in GitHub): `bb531abf57dc70eed7f94cf50cb68bb425fc2422`, `2af708458b72a5a68828a663faa85a29595f6ac1`, `ffc7986b125f15a7b2549d6b5c6d42be5fd007b3`.
- Offline local SQL test copies were minified/reconstructed from those files; the local tests **do not** constitute a full byte-identical checkout or `npm ci` + project-wide build.
- The API tested corresponds to the read-only `server/sa-v3-access.ts` feature-branch source, not a deployed Pages Function.
- DC schema validator tested in local isolation corresponds to `lib/dc-sa-v3-d1-test-schema.mjs` on DC branch `feat/sa-v3-d1-test-guard-20261130`.

## Actual local execution
- Runtime: Node.js 22.16.0, global TypeScript 5.8.3, Python 3.13.5, SQLite 3.46.1.
- `tsc --noEmit --strict --target ES2022 --module ESNext --lib ES2022,DOM --moduleResolution Bundler sa-v3-access.ts` – **PASS**, on the isolated read-only access module (not the whole PWA).
- Node.js built-in `node:sqlite` – **12 tests PASS / 0 FAIL**, executed together:
  - 3 migrations sequentially create exactly **13 → 22 → 25** tables.
  - Schema-version rows exist and foreign keys validate.
  - Database contains no migrated user, personnel, job, address or message records.
  - SQL composite FK rejects cross-organization references.
  - Inactive / suspended / deleted / unactivated organization account restrictions work.
  - DC helper's reviewed schema objects accept only the correct migration order and exact table/index sets; foreign client, added table and added index are rejected.
  - Read-only server API tests validate cookie/session checks, organization membership, individual module permissions, tenant isolation, suspended/deleted users and sessions.
- Python SQLite three scenario groups – **3 PASS / 0 FAIL** (additional local confirmation).
- No actual `npm ci` / Vitest suite / whole-project TypeScript or Vite build was run, because repository checkout/download was unavailable in this execution environment.

## Reproducible review gates in GitHub
- `npm run test:v3:sqlite`: original Node 22+ migration tests.
- `npm run test:v3:api-integration`: new Node 22.16+ `--experimental-strip-types` API + in-memory SQLite tests; synthetic data only.
- `npm run test:v3:access`: existing mocked D1 Vitest tests.
- `npm run typecheck:server`: Pages Functions/server TypeScript check.
- `npm run build`: actual Vite artifact build.

These source-controlled commands **still require running on an authorized full checkout**. The local verification above was performed on isolated review copies, not the complete GitHub repository.

## Mandatory hard stops before any Cloudflare mutation
1. Run complete source-controlled commands on an exact GitHub SHA checkout; do not activate GitHub Actions.
2. Run DC full regression / D1 TEST compatibility tests, and verify DC Vercel Preview of the exact candidate SHA after separate approval.
3. Only after owner-approved DC Preview and Production gate, prepare three new D1 TEST PLAN/APPROVE/EXECUTE sequences, each with provider-read schema verification.
4. Cloudflare Pages TEST creation, bindings and deployments require independent approvals; no `pages.dev` site exists yet.
5. The old GitHub Pages + Supabase + R2 Worker path remains unchanged and is the fallback until a verified LIVE cutover.
