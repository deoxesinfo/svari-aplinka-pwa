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

IMPORTANT: Initially, frontend auth/CRUD still calls Supabase and PWA manifest/push scope still points to GitHub Pages path. A Pages asset upload alone does NOT constitute a Cloudflare-native migration. Do not publish a fake successful "migrated" PWA or switch LIVE traffic until each dependency is replaced and validated.

Before creating a new Pages project, pick an explicit strategy to isolate the legacy root Wrangler configuration from the Pages project. Do not silently overwrite it or assume Cloudflare ignores it.

Official documentation:
- https://developers.cloudflare.com/pages/functions/get-started/
- https://developers.cloudflare.com/pages/functions/bindings/
- https://developers.cloudflare.com/pages/functions/wrangler-configuration/
- https://developers.cloudflare.com/d1/reference/migrations/
