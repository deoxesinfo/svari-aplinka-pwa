# V4.5.71 – consolidated work checkpoint (not release-ready)
Baseline: V4.5.70 7d7d1ce1de3546ca96f63cb19d097086f0866c70, Cloudflare production 09c75c25-a5e6-4d57-b2a2-118fcbc782a4.

1. Staircase selector 1–10; retain existing higher values; no validation/storage migration. Source candidate.
2. Address import UI hidden; keep underlying imports and every existing export. Source candidate.
3. Universal UX across all accounts including workers: shared CalendarPanel and CalendarOutcomeList extracted from admin original and reused by scoped routes; same day/week/month, four status categories, grouped list and colors. Scoped history only minimal outcome metadata. Remaining job card/action parity and other module surfaces are not yet completed; no admin endpoint bypass.
4. Automatic update: initial source fix replaces permanent navigation-click dirty latch with actual draft tracker and safe automatic retry; explicit holds, dialogs and busy state remain. Inline form/write audit and runtime validation pending.
5. Push: owner confirms working notifications on phone and suspects private browsing for desktop failure. Restore exact V4.5.70 Push component and diagnostics; no subscription, endpoint, delivery, service worker or permission changes in this package. Regression verification only; private browsing cause not independently confirmed.
6. Role: source candidate adds explicit owner/admin role selection, snapshot-bound atomic linked personnel+membership repair, active work relation guard, preserves permissions/password/IDs, role-change sessions revoked only for technical transition. New account mismatch rejected instead of silently assigning worker. LIVE director repair is not yet executed; user must select explicitly or use an authorized equivalent operation; TEST pending.
7. Modal: source candidate reserves fixed desktop sidebar geometry and removes release drawer tint; all-dialog browser acceptance pending. Suspected sticky/scroll-lock interaction, not yet reproduced.

No deployment, migration, role change, permission expansion or data write. All seven must be completed and reviewed before MASTER TEST; no partial deployment.
