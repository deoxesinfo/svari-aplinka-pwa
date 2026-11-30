# ŠA V3.0 D1 server access foundation (read-only)

This module is **not a complete authentication system**. It cannot issue a session cookie and deliberately rejects every request without a valid pre-existing 256-bit session token created by a future, independently reviewed auth implementation.

Endpoints:
- GET /api/v3/me – only current authenticated user and own active organization memberships.
- GET /api/v3/addresses – list of own organization addresses, only if member with addresses:view/edit or admin.
- GET /api/v3/jobs – list of own organization jobs, only if member with jobs:view/edit or admin.
- GET /api/v3/people – personnel only with people:view/edit or admin.
- GET /api/v3/recruitment-links – recruitment bookmarks **admin-only** (existing V2 policy preserved).

Pagination contract:
- Collection endpoints `/api/v3/jobs`, `/api/v3/addresses`, `/api/v3/people` and `/api/v3/recruitment-links` support `?page=N` (N: 1–500; default 1).
- Each response has `items`, `page`, `pageSize=200`, `nextPage` (number or null).
- Data requests always use bound organization ID, limit and offset. Pagination does not bypass login, roles or organization membership.
- A collection reaching 100,000 rows must return `PAGE_LIMIT_REACHED` instead of silently reporting completion.
- A consumer MUST fetch all pages before building state; the current frontend still uses Supabase and is not wired to this V3 API.
- Offset pagination provides deterministic order by timestamp and ID but is not a transactional snapshot under concurrent edits. Evaluate keyset pagination for high-write datasets.

Security contracts:
1. Uses only SA_DB binding, never public D1 SQL/REST calls.
2. `__Host-sa_session` must be HttpOnly, Secure, SameSite=Strict, Path=/ and contain a cryptographically random session token (created elsewhere). D1 stores only SHA-256 token hashes, never raw tokens.
3. Session expiry, revocation, user suspension and deletion checked on each request.
4. Organizational scope from `x-organization-id` always verified against an active D1 membership AND a matching `sa_account_directory` record (not deleted, not suspended, activation completed or explicitly not required). Missing or invalid per-user permission fails closed. Suspended organization accounts must not appear in `/api/v3/me` either.
5. Every SQL variable is bound. Table names are fixed server-side, not supplied by clients.
6. No writes, bootstrap user creation or password auth in this change.
7. No frontend integration or enabled UI behind these endpoints yet.
8. Do not deploy until the D1 TEST migration, TypeScript build and real cross-tenant security tests pass.

The final auth system still needs secure password hashing, enrollment, session creation,
logout, CSRF defenses, throttling, password reset and an approved email provider.
