# ŠA V3 Cloudflare Pages bootstrap only
This branch is NOT the application. It contains only static maintenance HTML and response headers. No dependencies, network requests, service worker, credentials, data bindings, application code or workflows.

Proposed native Git Pages setup (approval required before any Save and Deploy or infrastructure creation):
- Repository: deoxesinfo/svari-aplinka-pwa
- Project name: svari-aplinka-v3-preview
- Production branch: sa-v3-pages-bootstrap-20261130
- Framework: None; root: repository root; build command: empty; output directory: public
- Disable automatic Git deployments for both production and preview. No custom domain, D1/R2 binding or secrets at bootstrap.

This setup branch never contains the legacy app. A successful static bootstrap is not WEB/PWA acceptance. Keep the existing GitHub Pages LIVE and Supabase untouched. The full V3 feature branch remains separate. Switching branch or changing build/binding configuration, Preview, migration and LIVE require independent approval. Do not retry the previous Git installation failure without new evidence. No GitHub Actions.
