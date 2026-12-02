-- SA V4.2-P7 additive migration. Requires separate approval, backup and maintenance/drain.
-- No data migration or deletion.
CREATE TABLE sa_v4_media_write_leases (
 organization_id TEXT NOT NULL,
 photo_id TEXT NOT NULL,
 lease_id TEXT NOT NULL UNIQUE,
 created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 PRIMARY KEY (organization_id,photo_id),
 FOREIGN KEY (photo_id) REFERENCES sa_v4_media_uploads(id)
);
CREATE TRIGGER sa_v4_media_lease_scope BEFORE INSERT ON sa_v4_media_write_leases
WHEN NOT EXISTS(SELECT 1 FROM sa_v4_media_uploads i WHERE i.id=NEW.photo_id AND i.organization_id=NEW.organization_id)
BEGIN SELECT RAISE(ABORT,'SA_MEDIA_LEASE_SCOPE_INVALID'); END;
INSERT INTO sa_schema_versions(version) VALUES('0009');
