# ŠA 0012 writer fence research — NOT deployable

Base: 00aaf23e1095bc7fc40bdbd3f283d1ba24b95edd (V4.5.19 Preview, 533 passing workspace tests). Existing LIVE: 136eb591d3eaac6035d213f2fa3b0146ae272fad. Preserve both.

The prototype uses a fixed writer epoch and a permit inserted and deleted inside the same D1 batch. It is an application-writer compatibility fence, not an authorization boundary against actors with arbitrary database SQL access. No runtime import, controller change, deployment, SQL execution or feature activation is authorized by this research. The DC guard remains closed.

Local Node 22.16.0 / SQLite tests: 7 pass, 0 fail, against a synthetic three-table schema and a transaction-emulating binding. This is not a D1 provider proof. A separate local synthetic demonstration used multiple SQLite connections and verified that old writes remain denied after new writes are enabled. Do not equate any of these results with a complete repository or Cloudflare test.

## Required before activation
- Inventory all exact application tables, triggers, foreign keys, D1 writers including auth/bootstrap, device registration and scheduler. Refuse missing or unexpected tables, bindings, schema objects or routes. Database provider-internal objects must not be changed.
- Validate a controlled freeze and a controller-only, separately approved atomic installation/migration transition, including the 0012 schema marker. Do not remove the existing guard or rename the migration to evade it. The current prototype does not implement this transition.
- Use only fixed, reviewed statements and preserve existing authorization. No arbitrary SQL input. Verify the capability table is empty outside a successful transaction; missing/partial schema, epoch mismatch or ambiguous results must fail closed. No auto retry of ambiguous writes.
- Explicitly migrate every actual writer to the compatible adapter; keep read-only paths unchanged where practical. Cover run, all, first, batch and any indirect writes, trigger/FK cascades, account lifecycle, scheduled delivery and R2 lease interactions. Verify old authenticated clients cannot make prohibited writes or access deleted data through stale views.
- A database fence does not cancel external calls already started by the scheduler or R2 upload flows. Drain or reconcile in-flight external side effects separately. Provider readbacks and tests must establish this before any production change.
- Verify atomic D1 batches on the isolated existing TEST database through the approved infrastructure controller, with exact inventory and backup/restore rehearsal, authenticated old/new writer probes, failed batch rollback, free-tier quota/cost checks and no production effects. No generic SQL endpoint or new connections.
- Rollback must use a compatible guarded writer or a verified restore procedure. Returning to an old immutable deployment while keeping the new fence closed is not a functional rollback. Never open old writers against a partially migrated schema.
- Production changes require separate exact PLAN / APPROVE / EXECUTE / VERIFY. Keep LIVE V4.5.18.1 untouched until all criteria are met.

References: https://developers.cloudflare.com/d1/worker-api/d1-database/ ; https://developers.cloudflare.com/d1/sql-api/sql-statements/ ; https://developers.cloudflare.com/d1/platform/limits/ ; https://developers.cloudflare.com/pages/configuration/preview-deployments/

Run local research tests from this directory: node --test v4519-fence-prototype.test.mjs
