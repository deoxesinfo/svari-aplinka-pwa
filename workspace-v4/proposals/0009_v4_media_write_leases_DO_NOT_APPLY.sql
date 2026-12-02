-- P7 proposal only. DO NOT APPLY without separate review, backup, TEST migration and bootstrap compatibility checks.
-- Serialize any R2 writer for a photo against permanent deletion. No automatic expiry:
-- an uncertain terminated writer leaves the lease in place until safely reconciled.
CREATE TABLE sa_v4_media_write_leases (
 organization_id TEXT NOT NULL,
 photo_id TEXT NOT NULL,
 lease_id TEXT NOT NULL UNIQUE,
 created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 PRIMARY KEY (organization_id,photo_id),
 FOREIGN KEY (photo_id) REFERENCES sa_v4_media_uploads(id)
);
-- The 0009 schema marker is intentionally omitted pending canonical migration approval.
