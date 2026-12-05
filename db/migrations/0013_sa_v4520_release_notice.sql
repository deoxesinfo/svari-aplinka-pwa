-- Additive, no existing message or employee rows touched. One monotonic cursor per account.
CREATE TABLE IF NOT EXISTS sa_release_notice_acknowledgements (
 organization_id TEXT NOT NULL,
 user_id TEXT NOT NULL,
 last_release INTEGER NOT NULL CHECK(typeof(last_release)='integer' AND last_release BETWEEN 1 AND 999999999),
 PRIMARY KEY(organization_id,user_id),
 FOREIGN KEY(organization_id,user_id) REFERENCES sa_memberships(organization_id,user_id) ON DELETE CASCADE
);
INSERT OR IGNORE INTO sa_schema_versions(version) VALUES('0013');
