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


## Additional parity and pagination gate (same date, later revision)
- Compared current Supabase cloud-sync implementation with proposed D1 API: recruitment bookmarks are **admin-only** in the existing PWA, not generally readable with `people:view`. Fixed the V3 endpoint to deny workers and managers; updated source-controlled mocked D1 and in-memory SQLite tests.
- Identified a silent `LIMIT 200` regression for jobs, addresses, people and recruitment bookmarks versus the existing cloud-sync fetch loop. Replaced with validated, tenant-scoped `?page=N` pagination (200 rows/page, bounded to 500 pages; 413 instead of silent truncation beyond max).
- Local mirrored Node 22 + SQLite tests: original **12 PASS** after the role fix and pagination changes, plus **3 PASS** for a synthetic 206-record two-page query, invalid page rejection and recruitment admin/manager/worker matrix. Total **15 passing local test cases** over two runs. This is NOT a full repository checkout; no npm build / GitHub Actions / Cloudflare runtime was used.
- TypeScript check of locally mirrored access module: PASS.
- Changes are only in the `feat/sa-v3-cloudflare-preparation-20261130` GitHub branch; current live `main` unchanged.
- DC migration guard additionally requires UUID-form D1 database IDs in provider readback; added source-controlled negative test on DC feature branch (full DC suite not executed).


## Strict tsconfig parity gate
- An additional check using `--noUncheckedIndexedAccess --exactOptionalPropertyTypes --noImplicitReturns` detected a TypeScript error in cookie indexing. Fixed the session reader to guard a potentially undefined array element.
- On the isolated mirrored access module, `tsc --noEmit --strict --noUncheckedIndexedAccess --exactOptionalPropertyTypes --noImplicitReturns`: **PASS** after the fix.
- Rebuilt the mirrored module and ran local suites again: **15 PASS, 0 FAIL**, including the synthetic 206-record two-page query and admin-only recruitment.
- The full repository's `npm ci`, Vite build, Vitest and DC Preview **remain unexecuted** in this environment. Provider-side migrations and deployments are **not approved or executed** by these tests.
