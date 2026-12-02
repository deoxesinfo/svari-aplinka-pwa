# ŠA V4.1 Core modules migration — staged P0/P1

Baseline: V4.0 P4.2 verified Preview `4c754740fda7237854e9feaa49a3eff407356f95`; original source `7eef35409124faae2892e6b1fe06e0ca137f65e4`.

## Current work
- Preserve original source via Git blob references; do not activate source files importing Supabase or seed data.
- Reuse original typed models, schedule sorting/carryover, employee calendar range/filter/print, personnel date fields, job follow-up and GPS helpers unchanged; their import graph still needs validation when routes are activated.
- Candidate core read service: one tenant-bound D1 batch, 5 collections, bounded to 1000 rows per collection; fail closed, no silent truncation. Job assignment comes from sa_job_account_assignments, not a name or arbitrary JSON. No worker access until server-side assignment scope is proven. Admin-only pilot.
- Original features explicitly tracked: personnel employment periods and archive/rehire, recruitment links; address list/detail, priority, location pin, archive/restore and future-job suspension; job list/detail, creation/edit, history/comments/inspection, archive/delete/restore, GPS protection; calendar day/week/month, worker filter, printable schedules, recurring rules/transport/pass, occurrence deduplication.
- Person record is NOT an authentication account. Account link, role, permissions, activation/suspend/restore require separately validated lifecycle service. Resend postponed, no public signup or fabricated invite.
- No UI success before server write acknowledgement; concurrent edits must conflict rather than silently overwrite. No raw client table-name/SQL/tenant selection. Retain tombstones and foreign-key dependencies.

## Pending gates before Preview
1. Exact schema-based integration tests of D1 read and write service, including denied/expired/revoked/cross-org access and atomic writes.
2. Server-validated personnel, address, job and schedule mutations, including archive cascade and recurrence idempotency.
3. Original component import closure and UI action binding; preserve original controls and design. No DEMO fallback; media/GPS proof operations remain explicitly gated until V4.2.
4. Account life-cycle and role/assignment enforcement; avoid permission expansion.
5. Reproducible dependency lock, local compile/syntax checks and full test suite. Separate explicit PLAN/APPROVE/EXECUTE for Preview. No Production/D1 migration until separate approval.

No existing runtime route changed by P0/P1. No actual user data imported. The read service is not exposed or deployed.


## Personnel write candidate (P1)
- `person-contract.mjs`: validated original personnel form fields, employment periods, archive/rehire, same profile ID, version conflict and duplicate checks. No account role, password or avatar write.
- `write-person.ts`: candidate POST-only service, strict configured origin, existing session, admin role rechecked within transaction, tenant scoped duplicate checks, guarded activity log + profile change + readback. No active endpoint. Linked profiles fail closed until related schedules, jobs and account lifecycle are coordinated.
- Direct JS tests: 16 additional assertions. Local synthetic SQLite: 10 scenarios PASS. Full original-schema Node integration test added; not executed. No runtime or deployment change.


## P2 address/job/schedule candidates (2026-12-02)
- `address-job-contract.mjs`: 30 direct assertions passed. Original form fields and status, lifecycle, canonical relational IDs, address-confirmed GPS pin, server-owned history. Protected completion and protection removal fail closed until V4.2. Address archive and soft-delete return explicit future-job suspension plan; restoration requires the matching archive marker.
- `core-write-sql.mjs` + `write-core.ts`: 12 direct plan/result assertions passed. Fixed server SQL only, guarded admin session and revisions, activity-log gate, transactional write/cascade/assignment/readback. Real SQLite/D1 execution and full schema integration tests still pending. No active endpoint.
- `schedule-contract.mjs`: 20 direct assertions passed. Rule validation and rolling 28 calendar days (today inclusive) with unique schedule/date/service keys, existing occurrences including soft-deleted jobs not recreated. Old UI called RPC with horizon 28; underlying original SQL not found. The chosen inclusive boundary and vacation-worker rule need end-to-end verification. No D1 schedule mutation or automatic filler yet.
- Restore original personnel date semantics (active end date allowed, missing end date allowed when editing former personnel; explicit archive still requires date). Two extra tests added, not yet run.
- Remaining: full schema test for address/job mutations, real recurring schedule writes with unique occurrence transaction, account linking, UI adapters and role scope. Original React component wiring not yet active. No Preview request.


## P3 schedule write candidate
- `schedule-write-sql.mjs` + `write-schedule.ts`: 12 direct contract assertions passed. Candidate bounded transactional create/fill, duplicate active rule guard, tenant/revision/active role checks, deterministic occurrence key uniqueness, address/person relation, job/occurrence/account assignment counts and readback. No active endpoint or automatic filler yet.
- Local synthetic SQLite test scenarios mirrored the staged SQL statements: address/job 16/16, schedule 11/11. Added two original migration schema integration tests in `tests/admin-env.test.mjs`, not executed. No live D1 writes or verified Cloudflare runtime.
- Scale blocker: current read snapshot has 1000-row per collection cap; add bounded pagination and separate range-based job queries before activating core UI. Preserve fail-closed behavior and no silent truncation. Full role/account lifecycle, original UI wiring, recurring fill trigger and GPS evidence remain pending.


## P4 pagination and original personnel UI candidate
- `core-page.mjs`/`read-core-page.ts`: bounded 100-row keyset pages, strict query and cursor, tenant from authenticated admin, no silent truncation. 12 direct paging assertions using minimal rowOf stub; actual Node tests and full schema integration pending.
- `core-target.mjs`: selected-record reads replace whole-collection snapshots in all three staged mutation services; 7 direct target query assertions. SQL duplicate/revision/authorization guards remain. Old snapshot read endpoint remains unexposed. Client full scan is capped at 200 pages per collection (20,000 rows), explicit error not partial counts; future date-range optimization and consistent multi-page view still needed.
- `write-recruitment.ts` and validation: 6 direct assertions; audited admin-scoped HTTPS link creation/removal.
- `core-data.tsx` + client contract: complete page load, bounded timeouts, in-flight mutation lock, validated acknowledgements, explicit uncertain-write state and refresh. 10 direct assertions. Original `PeopleCandidate` uses original filters/cards/forms and async D1 commands; photo/avatar still gated; linked personnel updates still guarded pending lifecycle. Original Radix dialog and alert-dialog copied, shared Field/Confirm restored. Static local-import checks found no missing files in 7 candidate UI files. No route registered or exposed.
- Two additional full-schema integration scenarios added (1205 jobs and recruitment links) and D1 fixture success flags corrected; not executed. React dependency installation/build still pending. No new deploy or D1 write.


## P5 original address/job/calendar UI candidates
- Adapted original address and job forms (allowlisted input, canonical person IDs, asynchronous D1 acknowledgement), swipe cards, address details, assignment form/list, job detail dialog, calendar day/week/month, date and person filters, A4 print reauthorization, maps and pin picker. Direct job-detail URL will reuse the adapted original dialog.
- Four direct form-payload assertions passed; static local-import scan of 18 files found no missing local files or legacy store/Supabase import paths. No full compilation or runtime test. Leaflet pinned to original dependency version; confirm original map services/CSP compatibility and print CSS before publishing.
- Explicit gaps: inspections/follow-up commands, automatic recurring filler, photo counts/upload and GPS evidence, linked personnel and account role/lifecycle, complete UI wiring, runtime API routes and integrated tests. Completion requires separately saved draft comment; protected completion blocked. No dummy media data. No Preview deployment.


## P6 integration candidate
- Four original module routes + two detail routes registered in isolated source; one global toaster. Six new Pages Functions are guarded by exact stable Preview origin and existing authentication flag, then server admin/tenant/session checks. Production cannot invoke these endpoints. Guard integration test added; full Node suite not run.
- Workspace-only CSP override uses documented ordered detach/set; permits original OSM map tiles, Photon/Nominatim geocoding and style attributes. No inline scripts or eval, login policy unchanged. Must verify actual headers and mobile rendering on Preview. Third-party geocode requests remain user initiated.
- Calendar open automatically fills up to 20 eligible active schedules in series and reports remaining, with explicit continuation. No CRON/background process, no writes on this turn; server still checks tenant/role/revisions and occurrence uniqueness. 8 direct assertions passed. Large collection cap and concurrent changes during multi-page refresh remain explicit limits.
- Re-executed 148 exact stored pure JavaScript tests from 11 files in isolated JS harness, all passed. Node/SQLite-dependent test file and full root integration suite excluded. npm/network blocker; no full React build or lockfile. No deployed changes.


## P7 account administration candidate
- Existing P6 Cloudflare Preview verified SUCCESS (129 root tests visible, additional log summary truncated); user screenshot confirms overview, not complete four-module workflow.
- `account-contract.mjs`, `account-write-sql.mjs`, `account-admin.ts`: admin-only pending identity preparation linked to existing personnel, default all module permissions none, explicit permission map, suspension/restoration and logical account deletion with email confirmation. Server validates person role/status/revision, unique email and link, actor session, tenant and latest account lifecycle event. Passwordless pending account membership is active solely for future invite eligibility, activation remains required. No invitation, token or password creation. Session revocation on permission changes and session/token revocation on suspension/removal. Deleted accounts not restorable here; history and links retained. GET list bounded to 500; no endpoint registered.
- `AccountManagementCandidate.tsx`: adapts original layout with personnel selection, account states, role-derived identities, permission editing and clear acknowledgement/error handling. No email/manual link, no actual invitation, no route wiring. Reuse original deletion confirmation helper.
- Linked person non-identity updates allowed when name/role/status/dates unchanged; linked role/name/status/date changes remain blocked. Manager JSON links included in guard. Full identity lifecycle, user-account backfill on activation, and scoped manager/worker reads/writes must be implemented and tested before enabling non-admin access.
- Actual Git-blob tests in JS harness: 16 account contract, 12 SQL plan, 22 personnel (4 new). 50 PASS, 0 FAIL. SQL plans not executed against actual D1/SQLite; full schema integration test added but not executed. No new build, account or data created. No deployment until separate approval.


## P8 staff access isolation candidate
- `scoped-core-contract.mjs` and `read-scoped-core.ts`: dedicated scoped read candidate, not an exposed route. SQL CTE rechecks current authenticated session, membership, exact role, module permission and current eligible personnel link. Worker jobs by assigned person ID (populated account ID must agree); manager jobs by assigned manager person ID (populated manager account ID must agree). Scoped direct ID reads, separate jobs/calendar permissions, active object scope, no names as credentials. Non-admin response field allowlists exclude door codes, private personnel fields, comments, notes and history. Own personnel only, own worker schedules only, overview aggregate only. No changes to admin endpoints.
- `staff-scope.mjs`: route-specific read plan, no prefetch of forbidden collections; all non-admin mutations remain gated. Employee completion must retain original GPS/photo proof requirement. Need original restricted UI integration, manager mutation rules, access-code disclosure policy, account activation and assignment lifecycle before enabling non-admin access.
- 22 exact stored JS server contract tests re-executed, 10 direct client plan assertions, 13 synthetic local SQLite scenarios using actual CURRENT_ACCESS_SQL and reproduced candidate query text, all passed. Full migration-schema integration test added to root suite, not executed. No new route, build, deployment or D1 changes.


## P9 account and restricted staff UI integration candidate
- Admin account management registered at /paskyra with Preview-only accounts endpoint; own profile shown for staff. Admin CoreDataGate refuses non-admin before loading collections. Restricted staff route uses separate per-module GET requests and no writes. AppShell only shows permitted implemented modules. Staff calendar is currently a read-only assigned-job list, not the complete original calendar. No staff GPS/door codes/edits or account password management.
- Staff entry and scoped endpoints require exact Preview origin plus SA_V4_STAFF_PREVIEW_ENABLED=true; no configuration change. Server checks session, role, organization and linked eligible personnel before granting read-only entry. Existing auth dispatch untouched. Existing unregistered legacy broad collection handlers are not exposed.
- Invite readiness display checks pending linked personnel role/status. No token, password or delivery operation performed; reviewed existing token issuance and redemption functions, delivery remains disabled. Readiness is not authorization to issue a token. Full activation/reset, original UI parity and linked lifecycle still pending.
- 11 exact stored pure JavaScript tests executed (all PASS); 11 integration file local-import checks found no missing files. Added full-schema gate assertions, not run; React build and actual Preview runtime not verified. No deployments or database/config changes.


## V4.2 P1 media/GPS recovered upload candidate
- Recovered actual image/GPS Git blobs and re-executed 41 pure JS tests; rebuilt reservation SQL with legacy pending-intent quota included, 15 stored SQL-plan tests passed. Original photo components/helpers/worker retained as reference. Browser processing prefers WebP, falls back to JPEG only for compatibility/size, bounded full/thumbnail sizes; structural checks are not complete decoding. Safari/HEIC and real compression ratio require device validation.
- Proposed 0008 table only under proposals, not active schema. Job-scoped photo reservation and deduplication, current session/tenant/assignment/revision guard; no overwrite, conditional R2 put and byte digest readback, commit D1 metadata only after both objects verified. 11 stored mock-R2 test bodies passed in JS harness with Headers shim and independently calculated fixture hashes. Upload handler staged, not registered. Explicit private SA_MEDIA binding and media preview flag are required and not configured. Staff flag stays off.
- GPS coordinates are browser claims; derived verification only. Worker completion contract demands own committed GPS photo matching current target revisions, plus fresh location. Completion transaction not wired. Address-only photos, avatar photos, gallery/download/trash/restore, safe pending recovery and final original UI wiring still required. Pending reservations may occupy quota until reconciliation. No D1 migrations, R2 writes, deployments or new provider configurations. Full SQL/Node/React/browser/runtime tests pending.


## V4.2 P2 simple object GPS policy (supersedes P1)
- Only current address gpsProtectionEnabled=true requires GPS. Default off, fixed 50 m radius/accuracy cap. Legacy job flags are ignored, stripped on edits and no longer stored by schedule generation. No account-level toggle, no admin override. Worker requires own committed photo regardless of GPS; GPS proof/revisions and current fix only for protected objects. Existing admin protected-job status route remains blocked until dedicated completion transaction.
- Original job form no longer offers GPS settings; address form sole checkbox. Candidate photo capture checks GPS before camera and again before upload when protected; zero geolocation calls when off. Device instructions and official links in GpsHelpDialog, typed errors, retry/cancel. WebP unchanged. Candidate requires actual media-enabled status and acknowledged upload callback; not mounted/exposed yet. Browser capture attribute is a hint, device coordinates are not tamper-proof photo provenance. Actual mobile UX/permissions and full build not yet verified.
- 95 exact stored JavaScript test bodies executed in JS harness (32 GPS, 32 address/job, 20 schedules, 4 form payload, 7 client flow); all pass. No full SQL/Node/browser tests. No active schema/config/deployment changes.
