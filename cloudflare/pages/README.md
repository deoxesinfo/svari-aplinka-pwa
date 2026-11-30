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
