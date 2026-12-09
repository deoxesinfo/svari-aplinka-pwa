# Professional UX and smart permissions — candidate change log

Development branch only. No TEST or LIVE deployment or migration executed.
Production baseline: 7346c43921a042cafc0fb2a8f6dd187161dd9604; deployment 34b6c388-e7cf-4b70-ab99-b7da9c2b73ec.

## Implemented candidate changes
- Driver document date control containment, compact multi-select and category chips.
- Read-only personnel dialog includes account status/role using the existing authenticated account list, personnel metadata, existing admin-only driver document authorization, read-only assignments, no new data duplication. Driver expiry uses the existing iOS-friendly date component.
- Shared sidebar grouping and actual menu visibility policy; direct staff routes denied when grant missing or module unsupported; dedicated shared Tabelis audience (not administrator impersonation); shared dashboard statistics, progress and staff status components. Shared personnel identity (admin list/modal and scoped staff list/modal), address identity/service labels, and calendar display-mode selector. Staff person modal renders only existing scoped fields, with a generic avatar rather than an unauthorized private-photo request. Job cards receive street/city only with independently authorized addresses access in current session SQL and response projection; no additional private fields.
- Final owner-agreed visual UX: dropdown none/view/edit and synchronized eye. Eye remembers previous active level per account and module during the lifetime of the account management screen, including card collapse/reopen and save/reload inside that screen. Applying a different template, copying or restoring rights clears old remembered levels. Full page reload defaults a hidden row to view; no silent persisted edit grant.
- Existing role presets retained; named templates (up to 200 per organization), creation, application, editing, copy, deletion; account permission copying. Named templates store module and independent route grants. Separate private-vehicle and sharing grants remain independent.
- Saved/draft menu preview without impersonation or access to another account session.
- Account permission before/after snapshots in existing lifecycle audit, 50 recent events, restore to draft; no automatic changes to active account.
- Independent Tabelis subroute permission, hidden when parent Adresai is hidden without erasing child grant. Explicit access required in UI, session and tenant-scoped SQL. Read-only staff cannot mutate; admin-only history reset retained. Staff uses the same Tabelis presentation without access to admin CoreDataProvider.
- Additive candidate migration 0022 creates two tables; no existing tables rebuilt, no existing account or template data rewritten.
- Targeted exact-source JavaScript contract/mock checks: 34/34 PASS, 0 FAIL on route inheritance, account atomic batch, authorization clauses and named template readback. Earlier template/audit checks: 13/13 PASS at earlier candidate revision. Regression test source added/updated. No full build or full repository suite executed.

- Further targeted validation at this candidate revision: 37/37 PASS (22 existing scoped-core test cases plus 15 address-projection/UI source checks, including negative privacy checks). These use fetched JavaScript in isolation, not a full build, SQLite deployment or visual browser validation.

## Outstanding before TEST approval
- New exact-source JS navigation policy checks: 185/185 PASS. Local synthetic SQLite migration and Tabelis read/edit guard matrix: 75/75 PASS, including tenant and inactive-person denials. Not a real D1 deployment.
- Full build and repository suite; local GitHub DNS unavailable. Isolated TEST migration and server runtime/SQLite access matrix need explicit release-stage validation.
- Finish visual parity for remaining job controls, calendar body/summary, dashboard job list, photos and other scoped pages. Shared presentation already connected for identity cards, statistics, progress and calendar mode selector; full visual parity not yet established. Sensitive fields remain scoped.
- Remaining administrator-only or separately granted routes (e.g. inventory, archive, settings, account administration) are not unlocked by this candidate. Independent child ACL currently supports Tabelis only. Do not silently widen access or create an admin impersonation path.
- Validate personnel modal completeness, responsive date controls, eye restore behavior in browser after save/reopen and all session/rollback cases.
- Complete final release version and canonical change log only after scope is complete. Preserve LIVE accounts, Connections, OAuth, TEST/LIVE isolation and rollback. STOP BEFORE LIVE.
