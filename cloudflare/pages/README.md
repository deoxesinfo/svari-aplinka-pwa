# ŠA Cloudflare Pages Preview – deployment guard

The current repository root **wrangler.toml** targets the existing `svari-aplinka-photos` Worker and `R2_BUCKET` binding. It must remain unchanged in current production. Treat it as a conflict until an isolated Pages configuration is validated.

## Preview-only build target
- Runtime: Cloudflare Pages + Functions from root-level `functions/`
- Build: `npm run build` (current Vite setup)
- Output: `dist`
- Preview build env: `VITE_PWA_BASE_PATH=/`
- D1 binding: `SA_DB` -> isolated ŠA D1 TEST
- Private R2: `SA_PHOTOS` -> existing bucket with explicitly reviewed access
- Route: `/api/health` (read-only D1 foundation check)
- No custom domain, no Worker routes, no Live DNS, no GitHub Actions

IMPORTANT: the V3 feature branch changes the PWA manifest start URL and scope to the new Pages root `/`. The frontend auth/CRUD still calls Supabase. The Push service worker relies on its registration scope, and old Supabase invitation and recovery links reference the former GitHub Pages host. These still require full API/Auth migration and end-to-end testing. A Pages asset upload alone does NOT constitute a Cloudflare-native migration.

Before creating a new Pages project, pick an explicit strategy to isolate the legacy root Wrangler configuration from the Pages project. Do not silently overwrite it or assume Cloudflare ignores it.

Manually run independent static guard tests: `node --test tests/security/sa-v3-foundation.test.mjs`

Official documentation:
- https://developers.cloudflare.com/pages/functions/get-started/
- https://developers.cloudflare.com/pages/functions/bindings/
- https://developers.cloudflare.com/pages/functions/wrangler-configuration/
- https://developers.cloudflare.com/d1/reference/migrations/
