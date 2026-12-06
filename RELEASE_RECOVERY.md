# ŠA release recovery / MICRO BATCH V2.0
Mandatory workflow guidance (documentation only; not a deployment authorization).
- On interruption/TĘSK, first inspect existing Git refs and DC plan ledger. Never repeat a write without independent verification.
- Read one source file or one narrow range at a time (normally 30–80 lines). No parallel batches of full source files. Process the full file inside the tool only when editing requires it; do not emit its contents into the conversation.
- Return only relevant matching lines, IDs, counters and errors; target at most 2,000 characters per tool response, at most 6,000 when strictly necessary. Use smaller follow-up batches instead of large diagnostic dumps.
- Keep one logical edit batch per checkpoint. Save candidate commit/tree and stage after each meaningful batch; verify branch heads with expected SHA. No force pushes.
- For build logs use exact deployment ID and bounded tail; output only PASS/FAIL/SKIP, final status and specific error snippets. Do not fetch the entire log into the conversation.
- Keep user messages concise, checkpoint before lengthy next operations. On repeated stream interruption continue in a fresh turn from checkpoint, never restart whole project.
- Preserve two-stage TEST/LIVE approval, client isolation, rollback, no DNS, paid services, new connections or GitHub Actions. Never store credentials or interpret documentation as authorization.
- DC cannot observe ChatGPT host streaming failures. Micro batching reduces context load but cannot guarantee uninterrupted transport.
- Documentation branch uses [skip ci]; skipped branch records may appear in provider latest metadata. Distinguish from actual successful Production deployment.

## Verified checkpoint
Release V4.5.34; original candidate f74fe4eb75ed5740f88d6c8434689814de328d9d; approved TEST plan 057f8996-2426-4743-93c2-20575ca797b6 executed once, deployment 31c1d034-a289-4fce-a93d-47df2a5ee4a8 provider-confirmed build failure, workspace 604 PASS / 1 FAIL / 0 SKIP; all four message reopen tests PASS. Failure v4521-fast-release.test.mjs:11 obsolete setNotice(next) assertion. Fixed only assertion to match existing setNotices(next); verified single-line diff, candidate 08d36f2420955c9bd079b6e76c3bdc3a67837168 on feat/sa-v4-photo-ui. No application changes in fix. Production baseline V4.5.33 commit 8ea8002ddf2b82eb3891aedc3eb630b222a35673 deployment a970a430-e481-4aa3-b09d-0b0834d7a41c unchanged by this workflow.
New TEST draft plan 186ecc1c-fd28-47a6-bbd1-9c119e0407dd hash 0f2cf98e016d91efaf19b159e4938861ec54670cb7fbb0d36fd3aaf768119bc1 stage prepared, expires 2026-12-06T14:35:56.68409Z. Owner approved exact TEST stage; executed once, deployment 95bc3b4e-8079-4f24-bf65-296603fa739c, confirmed active clone_repo. No final result yet. Next: verify this deployment and advance same approved manifest; no new deployment. STOP BEFORE LIVE.
