# ŠA V4.5.17 – access and functionality audit

Baseline: V4.5.16, e7789279bd5c5387580d9d33b9c80e3fb1782bc9. This candidate does not change password KDF, invitation redemption, schema, credentials, Cloudflare settings or other projects.

## Access decisions (admin keeps existing original modules)

- `none`: no staff navigation/data request; backend enforces explicit role/permission on every operation.
- `view`: current permitted read projection, no new sends or scoped edit transactions. Existing receipt acknowledgement/replies remain supported.
- `edit`: permission-bound operational fields on the current permitted records; no assignment or tenant expansion. Existing worker completion requires job and photo edit plus proof; manager inspection requires job and inspection edit plus assigned manager.
- Overview: assigned today and overdue summary; no editable records.
- Calendar: assigned job day/week/month, filters, starting time of pending jobs with calendar edit. Schedule rule creation and occurrence generation remain admin-only; no date or assignment expansion.
- Jobs: assigned records, search/status, pending job instruction edit. Existing completion/photo and manager review remain. Creation, reassignment, archive and delete remain admin-only.
- Addresses: permitted live objects only; instruction edit. Address identity, GPS, access codes, service status and destructive operations remain administrator-controlled.
- People: own record only; phone edit only with explicit permission; names, status, roles, account lifecycle, other personnel remain administrator-controlled.
- Messages: own incoming and own outgoing, eligible same-organization recipients, new send/hide-sent and sender-side reply with edit; server rejects foreign recipients and other senders' rows. Admin still sees existing eligible recipients, not other senders' sent folder. Read receipt and existing responses remain scoped. Separate thread query avoids nested correlated aggregate; stage-specific diagnostics. Exact original production failure is not yet proven by a runtime trace.
- Photos: assigned jobs list; existing individual job gallery and upload guards; job access also required. Global storage and destructive media operations remain administrator-only.
- Inspections: assigned inspection/completed job list, existing manager review permissions; job access also required.
- Analytics, storage, changes, history, settings: remain administrator-controlled; organization-wide information or actions have not been safely delegated. Account: own display settings and Push; admin manages credentials, grants and other identities.

## Validation
- Added real SQLite-backed HTTP-handler tests for staff and manager sends, recipient isolation, own outbox, reply, permission revocation, scoped edits, revision conflicts, foreign targets, protected fields.
- Added three-level/role route matrix, whitelist checks and UI source regressions; existing tests remain.
- Cloudflare Preview build must run tests before LIVE is considered. Real authenticated Preview/PWA runtime and delivery to a physical phone are still required for end-to-end evidence. No new production accounts or deletion requests are created by this change.
