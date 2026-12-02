-- SA V4.2-P4 | additive media schema, reviewed TEST candidate only.
-- No historical data import, UPDATE/DELETE of existing rows, or R2 operations.
CREATE TABLE sa_v4_media_uploads (
 id TEXT PRIMARY KEY NOT NULL, organization_id TEXT NOT NULL, request_id TEXT NOT NULL,
 address_id TEXT NOT NULL, job_id TEXT NOT NULL, user_id TEXT NOT NULL,
 address_revision TEXT NOT NULL, job_revision TEXT NOT NULL,
 sha256 TEXT NOT NULL CHECK(length(sha256)=64 AND sha256 NOT GLOB '*[^0-9a-f]*'),
 thumb_sha256 TEXT NOT NULL CHECK(length(thumb_sha256)=64 AND thumb_sha256 NOT GLOB '*[^0-9a-f]*'),
 mime_type TEXT NOT NULL CHECK(mime_type IN('image/webp','image/jpeg')),
 thumb_mime_type TEXT NOT NULL CHECK(thumb_mime_type IN('image/webp','image/jpeg')),
 byte_size INTEGER NOT NULL CHECK(typeof(byte_size)='integer' AND byte_size BETWEEN 20 AND 3145728),
 thumb_byte_size INTEGER NOT NULL CHECK(typeof(thumb_byte_size)='integer' AND thumb_byte_size BETWEEN 20 AND 524288),
 width INTEGER NOT NULL CHECK(typeof(width)='integer' AND width BETWEEN 1 AND 2000),
 height INTEGER NOT NULL CHECK(typeof(height)='integer' AND height BETWEEN 1 AND 2000),
 thumb_width INTEGER NOT NULL CHECK(typeof(thumb_width)='integer' AND thumb_width BETWEEN 1 AND 400),
 thumb_height INTEGER NOT NULL CHECK(typeof(thumb_height)='integer' AND thumb_height BETWEEN 1 AND 400),
 tag TEXT NOT NULL CHECK(tag IN('pries','po','problema')),
 proof_json TEXT NOT NULL CHECK(json_valid(proof_json)),
 created_at TEXT NOT NULL,
 state TEXT NOT NULL DEFAULT 'pending' CHECK(state IN('pending','committed')),
 CHECK(COALESCE(json_type(proof_json)='object' AND json_type(proof_json,'$.verifiedAt')='text' AND json_extract(proof_json,'$.verifiedAt')=created_at AND (
  (json_extract(proof_json,'$.mode')='none' AND json_remove(proof_json,'$.mode','$.verifiedAt')='{}') OR
  (json_extract(proof_json,'$.mode')='gps_live' AND json_type(proof_json,'$.radius')='integer' AND json_extract(proof_json,'$.radius')=50
   AND json_type(proof_json,'$.distanceMeters') IN('integer','real') AND json_extract(proof_json,'$.distanceMeters') BETWEEN 0 AND 50
   AND json_type(proof_json,'$.accuracyMeters') IN('integer','real') AND json_extract(proof_json,'$.accuracyMeters')>0 AND json_extract(proof_json,'$.accuracyMeters')<=50
   AND json_remove(proof_json,'$.mode','$.verifiedAt','$.radius','$.distanceMeters','$.accuracyMeters')='{}')
 ),0)),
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
CREATE TRIGGER sa_v4_media_insert_pending BEFORE INSERT ON sa_v4_media_uploads
WHEN NEW.state<>'pending'
BEGIN SELECT RAISE(ABORT,'SA_MEDIA_STATE_INVALID'); END;
CREATE TRIGGER sa_v4_media_immutable BEFORE UPDATE OF id,organization_id,request_id,address_id,job_id,user_id,address_revision,job_revision,sha256,thumb_sha256,mime_type,thumb_mime_type,byte_size,thumb_byte_size,width,height,thumb_width,thumb_height,tag,proof_json,created_at ON sa_v4_media_uploads
BEGIN SELECT RAISE(ABORT,'SA_MEDIA_RESERVATION_IMMUTABLE'); END;
CREATE TRIGGER sa_v4_media_commit_guard BEFORE UPDATE OF state ON sa_v4_media_uploads
WHEN OLD.state<>'pending' OR NEW.state<>'committed' OR NOT EXISTS(
 SELECT 1 FROM sa_photo_metadata m WHERE m.id=NEW.id AND m.organization_id=NEW.organization_id AND m.address_id=NEW.address_id AND m.job_id=NEW.job_id AND m.uploaded_by=NEW.user_id
 AND m.mime_type=NEW.mime_type AND m.byte_size=NEW.byte_size AND m.created_at=NEW.created_at AND m.trashed_at IS NULL AND m.purged_at IS NULL
 AND ((m.object_key='sa-v3-test/'||NEW.organization_id||'/'||NEW.id||'/full' AND m.thumbnail_key='sa-v3-test/'||NEW.organization_id||'/'||NEW.id||'/thumb')
 OR (m.object_key='sa-v3-prod/'||NEW.organization_id||'/'||NEW.id||'/full' AND m.thumbnail_key='sa-v3-prod/'||NEW.organization_id||'/'||NEW.id||'/thumb'))
)
BEGIN SELECT RAISE(ABORT,'SA_MEDIA_COMMIT_INVALID'); END;
INSERT INTO sa_schema_versions(version) VALUES('0008');
