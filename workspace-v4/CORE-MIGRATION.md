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
