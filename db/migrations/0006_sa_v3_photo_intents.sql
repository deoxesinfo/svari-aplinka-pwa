-- SA V3.0 | TEST schema only. Derived from SA_V3_PHOTO_INTENTS_PROPOSAL.sql.
CREATE TABLE sa_photo_upload_intents (
 id TEXT PRIMARY KEY NOT NULL, organization_id TEXT NOT NULL, job_id TEXT NOT NULL, address_id TEXT NOT NULL, user_id TEXT NOT NULL,
 address_snapshot TEXT NOT NULL CHECK(json_valid(address_snapshot)),
 sha256 TEXT NOT NULL CHECK(length(sha256)=64 AND sha256 NOT GLOB '*[^0-9a-f]*'),
 thumb_sha256 TEXT NOT NULL CHECK(length(thumb_sha256)=64 AND thumb_sha256 NOT GLOB '*[^0-9a-f]*'),
 mime_type TEXT NOT NULL CHECK(mime_type IN('image/jpeg','image/webp')),
 thumb_mime_type TEXT NOT NULL CHECK(thumb_mime_type IN('image/jpeg','image/webp')),
 byte_size INTEGER NOT NULL CHECK(byte_size BETWEEN 20 AND 3145728),
 tag TEXT NOT NULL CHECK(tag IN('pries','po','problema')),
 distance_meters REAL NOT NULL CHECK(distance_meters>=0),accuracy_meters REAL NOT NULL CHECK(accuracy_meters>0),radius_meters INTEGER NOT NULL CHECK(radius_meters IN(30,50,100)),
 verified_at TEXT NOT NULL, state TEXT NOT NULL DEFAULT 'pending' CHECK(state IN('pending','committed')),
 CHECK(distance_meters<=radius_meters AND accuracy_meters<=min(50,radius_meters)),
 UNIQUE(organization_id,sha256),
 FOREIGN KEY(organization_id,job_id) REFERENCES sa_jobs(organization_id,id),
 FOREIGN KEY(organization_id,address_id) REFERENCES sa_addresses(organization_id,id),
 FOREIGN KEY(organization_id,user_id) REFERENCES sa_memberships(organization_id,user_id)
);
CREATE INDEX sa_photo_intent_job ON sa_photo_upload_intents(organization_id,job_id,state);
INSERT OR IGNORE INTO sa_schema_versions(version) VALUES('0006');
