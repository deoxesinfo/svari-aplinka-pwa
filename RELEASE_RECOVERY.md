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
Release V4.5.34; candidate f74fe4eb75ed5740f88d6c8434689814de328d9d; preview branch feat/sa-v4-photo-ui confirmed at candidate; Production main 8ea8002ddf2b82eb3891aedc3eb630b222a35673 (V4.5.33, deployment a970a430-e481-4aa3-b09d-0b0834d7a41c, 600 PASS).
22 candidate files changed. Static review: new reply reopen tests included by workspace test glob and both test suites run in Cloudflare build. No successful V4.5.34 TEST deployment or test result yet. DC TEST draft plan 057f8996-2426-4743-93c2-20575ca797b6, hash 8455a3d6c59a4d82d3e9d89137783499842b5ff391eb0c98811b64d2b43b5880; stage prepare succeeded; expires 2026-12-06T14:32:57.628576Z. No approval or execution performed. Next: reconcile plan status, use exact owner-confirmed MASTER TEST APPROVE with identical manifest, verify deployment/build and runtime; STOP BEFORE LIVE. If expired, prepare fresh plan only after reconciliation.
