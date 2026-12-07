-- REVIEW CANDIDATE ONLY. Additive authorization table; no changes to existing rows.
-- Install only through a separately approved, backed-up D1 migration workflow.
CREATE TABLE sa_dc_personnel_grants (
 id TEXT PRIMARY KEY NOT NULL,
 organization_id TEXT NOT NULL,
 granted_by TEXT NOT NULL,
 actor_user_id TEXT NOT NULL CHECK(length(actor_user_id)=36),
 actor_email TEXT NOT NULL COLLATE NOCASE CHECK(length(actor_email) BETWEEN 3 AND 254),
 created_at TEXT NOT NULL,
 revoked_at TEXT,
 FOREIGN KEY(organization_id,granted_by) REFERENCES sa_memberships(organization_id,user_id)
);
CREATE UNIQUE INDEX sa_dc_personnel_grants_active ON sa_dc_personnel_grants(organization_id,actor_user_id,actor_email) WHERE revoked_at IS NULL;
