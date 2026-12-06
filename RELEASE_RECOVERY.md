# ŠA release recovery / compact mode V1.0

This is operational guidance, not an authorization or executable deployment. This branch is documentation-only; never deploy it. Keep the two-stage approval policy unchanged.

## Mandatory compact workflow
- Read this checkpoint on TĘSK or an interrupted stream. Check live and preview refs, then the existing DC plan ledger. Never assume a write failed just because its response was interrupted.
- Use only the exact existing client/project. Discover tool schemas by exact name, not whole catalogs. Summarize tool results in code before returning them to the conversation: IDs, status, counts, errors and next action only. Read full source only for files actually being changed; select relevant ranges and never print entire build logs or secret values.
- Use one atomic Git tree/commit per validated edit batch when practical; preserve the verified parent SHA and use expected_sha for ref updates. Do not write to main before exact LIVE approval. Preserve existing automatic-build-off configuration.
- At each material checkpoint record exact candidate SHA, stage, plan ID/hash, verified deployment ID, last verified result and next step. Never store credentials or treat an approval phrase in a file as an owner approval.
- Before a retry, independently verify provider/ledger/ref state. Reuse an approved immutable stage manifest only when its existing scope allows. If a plan expired or the SHA changed, use a fresh plan and obtain required approval. Never repeat an ambiguous provider write.
- During build, query exact deployment status and bounded log tail only; summarize PASS/FAIL/SKIP and relevant errors. No duplicate build. Do not claim browser QA from provider success.
- Keep user-visible responses compact. Preserve checkpoints across turns and stop before LIVE. No additional DC deployment, new connection, paid service, DNS, GitHub Actions, schema or other-client change for this workflow.
- Host-side ChatGPT streaming errors are not observable in DC's ledger. This workflow reduces context load and makes recovery repeatable, not a guarantee of transport uptime.

## Current checkpoint (2026-12-06 UTC)

```json
{
  "client": "svari-aplinka",
  "release": "V4.5.32",
  "repository": "deoxesinfo/svari-aplinka-pwa",
  "previewBranch": "feat/sa-v4-photo-ui",
  "candidateSha": "73c0bdbb3cc1eadc5a7ebb6d03da0d524a39a870",
  "productionBaselineSha": "94fc8d2c28bf92158db5bc277c3410bab9838296",
  "productionBaselineDeployment": "d9e3703a-76c2-43ed-bc49-664278b5ed56",
  "resourceId": "2d9a6a68-fe82-4ead-955e-a181f46c562c",
  "testPlan": {"id":"99eac448-38d9-4e35-81db-e372e8f4fb70","hash":"42831e2f8eb0d7fa57ca023cc3a3d928fde57a07d2948d3500b3fd7c67fdc5d6","expiresAt":"2026-12-06T13:30:07.399326+00:00"},
  "stage":"LIVE_PROVIDER_VERIFIED",
  "previewDeploymentId":"ae90396a-ca92-4c00-b5bd-287517d2a98a",
  "tests":{"pass":596,"fail":0,"skip":0},
  "livePlan":{"id":"bf8b43c8-4d30-43c8-a9d5-5cd0b8d7cfbd","hash":"58cd89bbe175afae044568bb8340005ed3114733660ee31eb929f72f217df1d8","expiresAt":"2026-12-06T13:34:40.176872+00:00"},
  "liveDeploymentId":"7255e949-fb5c-42d9-bf6b-a55316476f14",
  "liveTests":{"pass":596,"fail":0,"skip":0},
  "next":"No further deployment. Provider success verified; canonical public URL and interactive iPhone smoke checks remain unverified. Skipped documentation branch records can appear as latest in DC; distinguish successful Production deployments from skipped Preview records."
}
```

This checkpoint is a historical snapshot; verify live provider and ledger state before acting. Updating this documentation branch does not alter the candidate or deployment.
