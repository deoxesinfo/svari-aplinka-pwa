# ŠA GPT CONTROL CENTER V2.0 — implementation ledger (candidate)
2026-12-07. User-approved 28-group package; STOP BEFORE LIVE.
## Baselines
ŠA Production V4.5.39 b92a6c8087c1cc9b3e5c4de5c6d394911f3ade24 / 4a04e586-53e4-4645-b09d-1e89eb48217b, 622 PASS. DC production source 053c5c3463a453122b5ecac194fd2a1c81aa84e6. Personnel grant remains live and 11 employee import verified. No changes to production, grants, users or data in this candidate.
## Inventory and delivery gates
Policy registry covers 28 groups; registry is not implemented operations. Existing handlers: people, addresses, jobs, schedules, collection, scoped, inventory, inventory-media, photos, object-plans, person-avatar, messages, ad-reminders, push-devices, accounts, recruitment, overview, history, release-notice. Audit every action and map to the actual handler, no arbitrary SQL/URL or trust of model identity. Derived scheduling, analytics, file features and diagnostics must be distinguished from supported existing mutations. Do not impersonate worker GPS proof, account activation or message recipients. Never read credentials, raw sessions or push secrets. Do not create a generalized superuser grant.
## Implementation sequence within one package
1. Pure operation registry and tests (candidate code in this commit). Existing grant only confers personnel. Explicit module scope required for all others.
2. Owner-controlled scoped expansion/revocation tied to existing grant; fresh actor/issuer, organization and environment checks at execution, audit and migration review. No automatic broadening. Add schema only when reviewed against both environments; protect existing personnel access.
3. Jobs, addresses, assignments, schedules, inspections and calendar: reuse existing validation and atomic writes, preview scheduling before commit, exact active object and assignees. Example job only explicitly labeled and no dispatch.
4. Inventory, vehicles, fuel, maintenance, supplies, tools: reuse revisions, kind restrictions, units, ledger and reminders.
5. Media, plans, files, messaging, announcements, push and reminders: preserve tenant R2 bindings, recipient authorization, dedup, delivery; no credentials; explicit send/purge confirmation.
6. Accounts, archive/trash, analytics, storage, diagnostics, settings, audit: use existing guarded paths; distinguish unsupported features; separate critical actions, no arbitrary privilege change. Code releases remain infrastructure approval workflows.
7. DC MCP integration against current verified source, exact action schemas and provider credentials only server-side. PLAN/APPROVE/EXECUTE/VERIFY, replay prevention, atomic fresh readback; test both sides; no new connections. Full coverage matrix per operation, not just 28 labels.
8. Build and practical isolated TEST fixtures, revoke checks, negative tests, existing 622+ PWA and DC regressions, rollback evidence, changelog, consolidated LIVE plan. STOP BEFORE LIVE. No production migration/deploy until exact owner approvals.
## Current limitations
Only registry/policy tests staged; no new handler or schema wired. No runtime tests executed yet. Actual backup restoration still untested. Free tier provider plan not independently verified; no paid changes. Existing grants must never be treated as consent for broader scopes.
