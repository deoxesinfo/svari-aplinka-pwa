-- PROPOSAL ONLY: no active migration or schema marker change.
CREATE TABLE sa_v4_media_uploads (
 id TEXT PRIMARY KEY NOT NULL, organization_id TEXT NOT NULL, request_id TEXT NOT NULL,
 address_id TEXT NOT NULL, job_id TEXT NOT NULL, user_id TEXT NOT NULL,
 address_revision TEXT NOT NULL, job_revision TEXT NOT NULL,
 sha256 TEXT NOT NULL CHECK(length(sha256)=64 AND sha256 NOT GLOB '*[^0-9a-f]*'),
 thumb_sha256 TEXT NOT NULL CHECK(length(thumb_sha256)=64 AND thumb_sha256 NOT GLOB '*[^0-9a-f]*'),
 mime_type TEXT NOT NULL CHECK(mime_type IN('image/webp','image/jpeg')),
 thumb_mime_type TEXT NOT NULL CHECK(thumb_mime_type IN('image/webp','image/jpeg')),
 byte_size INTEGER NOT NULL CHECK(byte_size BETWEEN 20 AND 3145728),
 thumb_byte_size INTEGER NOT NULL CHECK(thumb_byte_size BETWEEN 20 AND 524288),
 width INTEGER NOT NULL CHECK(width BETWEEN 1 AND 2000), height INTEGER NOT NULL CHECK(height BETWEEN 1 AND 2000),
 thumb_width INTEGER NOT NULL CHECK(thumb_width BETWEEN 1 AND 400), thumb_height INTEGER NOT NULL CHECK(thumb_height BETWEEN 1 AND 400),
 tag TEXT NOT NULL CHECK(tag IN('pries','po','problema')),
 proof_json TEXT NOT NULL CHECK(json_valid(proof_json) AND COALESCE(json_extract(proof_json,'$.mode'),'') IN('none','gps_live','admin_override')),
 created_at TEXT NOT NULL,
 state TEXT NOT NULL DEFAULT 'pending' CHECK(state IN('pending','committed')),
 UNIQUE(organization_id,user_id,request_id), UNIQUE(organization_id,job_id,sha256),
 FOREIGN KEY(organization_id,address_id) REFERENCES sa_addresses(organization_id,id),
 FOREIGN KEY(organization_id,job_id) REFERENCES sa_jobs(organization_id,id),
 FOREIGN KEY(organization_id,user_id) REFERENCES sa_memberships(organization_id,user_id)
);
CREATE INDEX sa_v4_media_job ON sa_v4_media_uploads(organization_id,job_id,state);
CREATE INDEX sa_v4_media_pending ON sa_v4_media_uploads(organization_id,state,created_at);
CREATE TRIGGER sa_v4_media_address_match BEFORE INSERT ON sa_v4_media_uploads
WHEN NOT EXISTS(SELECT 1 FROM sa_jobs j WHERE j.organization_id=NEW.organization_id AND j.id=NEW.job_id AND j.address_id=NEW.address_id)
BEGIN SELECT RAISE(ABORT,'SA_MEDIA_JOB_ADDRESS_MISMATCH'); END;
CREATE TRIGGER sa_v4_media_job_move BEFORE UPDATE OF organization_id,id,address_id ON sa_jobs
WHEN EXISTS(SELECT 1 FROM sa_v4_media_uploads i WHERE i.organization_id=OLD.organization_id AND i.job_id=OLD.id AND (i.organization_id<>NEW.organization_id OR i.job_id<>NEW.id OR i.address_id<>NEW.address_id))
BEGIN SELECT RAISE(ABORT,'SA_MEDIA_JOB_ADDRESS_MISMATCH'); END;
