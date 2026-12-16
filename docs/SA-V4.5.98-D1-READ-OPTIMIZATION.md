# V4.5.98 SMART D1 READ OPTIMIZATION — TEST candidate (2026-12-16)

DATA PROTECTION FIRST preflight: canonical LIVE commit 53e39dc4a65f322fbe2c2400fec6f2fe76110e18, deployment/rollback 7e48353c-97a9-44b1-a086-f1f31d33a28f; main and authorized Preview branch feat/sa-v4-photo-ui matched this base, no automatic branch builds. Provider configuration: separate SA_DB production/preview UUIDs and separate EU R2 buckets; no shared mutable bindings observed, Preview PUSH and scheduler disabled. Credential values were not inspected. Code-only compatible change; no DDL, data writes, config changes, new Cron, Connections or paid operation. Existing write/rollback/data protections are preserved.

Provider baseline (read-only D1 Insights, 2026-12-15 UTC): account 4,138,829 reads, 5,127 writes, 63,407 queries. LIVE 3,985,168 reads, 3,222 writes, 60,130 queries; TEST 153,661 reads. Top sampled WITH fingerprints 6e9dfd98… (1,563,490 reads), f8010a73… (721,630), a6538b34… (404,171). Provider exposes fingerprint but no SQL; exact SHA256 matching against inspected scoped queries did not establish an exact identity. Do not equate these samples with the optimized SQL or claim a measured LIVE savings. Current UTC day at 04:48 UTC: 3,444 account reads; zero observed writes; 4,996,556 reads of Free reference remaining (plan not independently verified); no observed TEST query metrics. No provider SQL executed for diagnostics.

## Source changes
- In restricted jobs/overview SQL, materialize the existing actor *only within the current query*. The current access SQL yields at most one row; unique organization/user personnel relation bounds actor to one. The scalar organization predicate and job-first CROSS JOIN allow the existing organization/id index to stream in cursor order, retaining the exact actor, granted module, role, active personnel, session, tenant, visibility, job and limit conditions. No shared or persistent auth cache. All non-job scoped queries, admin reads and write predicates remain unchanged.
- The staff periodic/focus access poll uses the already-authorized staff-access endpoint with strict opt-in session=1 query. It returns the existing live access snapshot only after the independent staff eligibility query succeeds. The exact existing 30 s cadence, focus handling, invalid-session behavior, initial login flow and default endpoint contract remain. One HTTP request rather than two on each eligible poll. No changes to unread polling interval, schedule generation or existing dependent collection readback; narrowing uncertain dependencies would risk stale data.
- Existing build branch is reused; no TEST-only QA data or code added to LIVE.

## Local controlled measurements (SQLite, 2,000 synthetic jobs)
Actual SQL executed in memory from repository migrations with the same rows, permissions, cursors, and projections; an instrumented predicate counted locally evaluated job candidates. These counts are NOT Cloudflare D1 billed rows or timing:
| scope | first page before -> after | after j0500 before -> after |
|---|---:|---:|
| jobs | 2000 -> 112 | 1499 -> 113 |
| calendar | 2000 -> 112 | 1499 -> 113 |
| photos | 2000 -> 132 | 1499 -> 133 |
| inspections | 2000 -> 196 | 1499 -> 193 |
| analytics | 2000 -> 106 | 1499 -> 106 |

Each row result is equal to the exact legacy SQL layout. EXPLAIN QUERY PLAN confirms existing index search and no temporary ORDER BY sort for these pages. Rechecked revoked session, disabled membership, removed module, deleted personnel, suspended directory, cross-tenant request, details, overview, role variants and historical data. 89 targeted automated tests PASS, 0 FAIL, including prior schedule display synchronization, core page, independent access, demand reads and policy checks. Actual Cloudflare same-workload TEST D1 metrics, authenticated runtime checks and full provider Build/regression remain required before LIVE approval. Do not label local SQLite evidence as provider-measured D1 savings.
