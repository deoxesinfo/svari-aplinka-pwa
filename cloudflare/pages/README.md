# ŠA Cloudflare Pages Preview – deployment guard

The EXISTING LIVE `main` branch still has its legacy root `wrangler.toml`. This isolated V3 branch has removed the root Worker configuration and retained an IDENTICAL copy at `cloudflare/legacy-photo-worker/wrangler.toml`. This prevents a Git-linked Pages Preview from interpreting the legacy Worker config. Do NOT merge this change into LIVE `main` before the separate approved cutover.

## Preview-only build target
- Runtime: Cloudflare Pages + Functions from root-level `functions/`
- Build: `npm run build` (current Vite setup)
- Output: `dist`
- V3 feature branch Vite base: `/` by default; optional Preview env `VITE_PWA_BASE_PATH=/` for explicitness.
- D1 binding: `SA_DB` -> isolated ŠA D1 TEST
- Private R2: `SA_PHOTOS` -> existing bucket with explicitly reviewed access
- Route: `/api/health` (read-only D1 foundation check)
- No custom domain, no Worker routes, no Live DNS, no GitHub Actions

IMPORTANT: the V3 feature branch changes the PWA manifest start URL and scope to the new Pages root `/`. The frontend auth/CRUD still calls Supabase. The Push service worker relies on its registration scope, and old Supabase invitation and recovery links reference the former GitHub Pages host. These still require full API/Auth migration and end-to-end testing. A Pages asset upload alone does NOT constitute a Cloudflare-native migration.

V3 Preview intentionally has NO root Wrangler configuration. Pages settings and D1/R2 bindings must be managed through the exact Cloudflare Pages project dashboard/DC binding tools and checked by provider readback. Do not add a root Pages config unless it mirrors the reviewed project settings. Legacy photo Worker deployment uses the unchanged `main` root Wrangler; it is not automatically deployed from the V3 branch.

Manually run independent guard tests (no GitHub Actions): `node --test tests/security/sa-v3-foundation.test.mjs tests/security/sa-v3-sqlite.test.mjs`. Review the output before any real D1 migration.

Official documentation:
- https://developers.cloudflare.com/pages/functions/get-started/
- https://developers.cloudflare.com/pages/functions/bindings/
- https://developers.cloudflare.com/pages/functions/wrangler-configuration/
- https://developers.cloudflare.com/d1/reference/migrations/

## Git recovery checkpoint
GPT GitHub connector can manage the V3 branch independently of DC's Cloudflare connector. DC GitHub authorization is not required for this workflow. Two previously approved Cloudflare Git project creations failed with HTTP 401 / 8000011; do not retry without new provider-side evidence. Official troubleshooting: https://developers.cloudflare.com/pages/configuration/git-integration/troubleshooting/ . Do not uninstall the shared Cloudflare GitHub App. Owner may inspect the existing dashboard Git setup without deploying; do not click Save and Deploy before separate approval. Direct Upload requires a separate project mode decision, a verified build artifact and compiled Functions; it cannot later be converted to Git integration. Do not upload legacy frontend or use dashboard drag-and-drop as a substitute for Functions.

The D1 login route is now registered in source but disabled by default; single-membership guard matches current access snapshot. Six actual local Node SQLite route tests passed with synthetic database and earlier access-helper excerpt; route, login and test blobs match. Real KDF runtime, full application compile and browser integration remain unverified. No migrations or deploys.

## Safe static setup branch
`sa-v3-pages-bootstrap-20261130` at `ba7b7bdbeb76395bad883eab0fbbfcd603d368e0` contains exactly three verified files: README.md, public/index.html, public/_headers. No application, credentials, dependency installation or workflows. Four local static assertions passed. This is a safe proposed source for initial native Git project setup only, not a Preview or LIVE application. Select production branch `sa-v3-pages-bootstrap-20261130`, framework None, root repo, no build command, output `public`. Do not click Save and Deploy or create the project before separate owner approval; disable automatic Git deployments. Cloudflare Git installation error remains unresolved. Final app must use its own reviewed build settings and separate Preview approval.

Photo route integration: 20 local tests passed across R2 staging, reservation, upload and actual GPS route; synthetic SQLite and simulated R2. Fixed GPS exactOptionalPropertyTypes compiler error by omitting absent reason. Targeted strict TypeScript passed using relevant Address and access helper excerpts. Changed GPS blob matches tested SHA. Full checkout, dependencies, app build, actual Cloudflare runtime and UI cutover still unverified. No provider changes.
