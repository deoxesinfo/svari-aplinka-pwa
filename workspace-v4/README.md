# ŠA V4 – original workspace migration candidate

Source pinned to 7eef35409124faae2892e6b1fe06e0ca137f65e4. Original AppShell adapted to D1, original theme, navigation, ACL, buttons and date helpers reused. 14 main pages + 2 detail pages preserved as exact reference blobs, NOT bundled. Administrator-only staging; manager/worker data access remains disabled. No Supabase, demo seed, old credentials, local business records, R2 or email calls in candidate runtime.

The existing tested login, site assets and root build are unchanged. Candidate requires separate dependency lock, full build and browser validation. Overview endpoint is staged outside active Pages Functions; no route or deploy enabled. Overview candidate reads only server-verified administrator organization, uses canonical D1 columns and Vilnius date, and fails closed on invalid/missing or over-limit data. Remaining 13 main routes are visibly unactivated, not migrated. Original job forms, details, notification bell, data edits and other modules await adapters. No claim of production readiness.

Local Node 22.16: 11 contract tests PASS, including SQLite tenant guard. Source contract blobs are checked against the locally tested bytes. npm registry DNS unavailable, so no React bundling or browser validation performed. Do not copy reference sources into dist.

## Controlled preview integration
The separate workspace route and build have now been staged for exactly one approved Preview; login shell remains available as fallback. Workspace UI is still only a read-only overview and 13 unactivated routes. The npm lock is resolved during the Preview build (direct versions pinned to original project versions); the generated lock hash is logged, but a committed reviewed dependency lock is mandatory before Production. Full Cloudflare integration and browser QA are not yet confirmed. No new D1 migrations or R2 bindings required for this step.
