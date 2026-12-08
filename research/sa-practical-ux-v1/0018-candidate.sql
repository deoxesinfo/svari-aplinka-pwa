-- Additive, deny by default, no existing rows changed, separate TEST/LIVE approval required.
CREATE TABLE sa_staff_share_permissions (
 organization_id TEXT NOT NULL,
 user_id TEXT NOT NULL,
 allowed INTEGER NOT NULL CHECK(allowed IN (0,1)),
 updated_by TEXT NOT NULL,
 updated_at TEXT NOT NULL,
 PRIMARY KEY(organization_id,user_id),
 FOREIGN KEY(organization_id,user_id) REFERENCES sa_memberships(organization_id,user_id),
 FOREIGN KEY(organization_id,updated_by) REFERENCES sa_memberships(organization_id,user_id)
);
