# ŠA V3.0 server authorization (DRAFT; not active)

File: `server/security/authorization.ts`.

This is a pure, fail-closed policy used by future Cloudflare Pages Functions. It **does not authenticate a user**, read cookies, create an admin, check CSRF or query D1.

## Runtime contract before ANY D1 data API goes LIVE

1. Verify signed, HttpOnly, Secure, SameSite session cookie (never a role from the PWA client).
2. Hash and look up the opaque session token in SA_DB; ensure expiration and revocation.
3. Load `sa_users`, `sa_memberships` and `sa_user_permissions` from SA_DB for the requested organization; require active, not suspended and correct tenant. A deactivated member must lose access immediately, even if a browser holds a session.
4. For POST/PUT/PATCH/DELETE validate Origin/CSRF, request size, content type, field allowlist, server-side IDs, tenant scope and intended target.
5. Apply `requirePermission(verifiedPrincipal, organizationId, module, action, subjectUserId)` **before** any D1/R2 read or write.
6. Implement account invite/reset with one-time hashed expiry tokens, rate limits and auditable admin actions. No public sign-up, no hardcoded default admin.
7. For private photos, bind R2 to the approved Pages project only and enforce per-item authorization; do not make a public bucket.
8. Add automated integration tests proving cross-tenant and missing-permission requests return 403 without DB writes.

The authorization policy has unit tests in `tests/security/sa-v3-authorization.test.ts`, but these must be executed in a controlled environment and the complete session middleware implemented before the API can be called production-ready.

LIVE Supabase auth and the legacy R2 Worker remain entirely unchanged.
