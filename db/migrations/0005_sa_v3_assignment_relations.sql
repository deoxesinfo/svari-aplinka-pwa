-- SA V3.0 | TEST schema only. Derived from SA_V3_ASSIGNMENTS_SCHEMA_PROPOSAL.sql.
-- No legacy data import. Preserve legacy identifiers.
CREATE TABLE sa_person_accounts (
 organization_id TEXT NOT NULL, person_id TEXT NOT NULL, user_id TEXT NOT NULL,
 PRIMARY KEY(organization_id,person_id), UNIQUE(organization_id,user_id),
 FOREIGN KEY(organization_id,person_id) REFERENCES sa_people(organization_id,id),
 FOREIGN KEY(organization_id,user_id) REFERENCES sa_memberships(organization_id,user_id)
);
CREATE TABLE sa_address_account_access (
 organization_id TEXT NOT NULL,address_id TEXT NOT NULL,user_id TEXT NOT NULL,
 PRIMARY KEY(organization_id,address_id,user_id),
 FOREIGN KEY(organization_id,address_id) REFERENCES sa_addresses(organization_id,id),
 FOREIGN KEY(organization_id,user_id) REFERENCES sa_memberships(organization_id,user_id)
);
CREATE TABLE sa_schedule_rules (
 id TEXT PRIMARY KEY NOT NULL,organization_id TEXT NOT NULL,address_id TEXT NOT NULL,person_id TEXT NOT NULL,
 recurrence TEXT NOT NULL CHECK(recurrence IN ('once','weekly')),
 service_types TEXT NOT NULL CHECK(json_valid(service_types) AND json_type(service_types)='array'),
 stair_days TEXT NOT NULL CHECK(json_valid(stair_days) AND json_type(stair_days)='array'),
 yard_days TEXT NOT NULL CHECK(json_valid(yard_days) AND json_type(yard_days)='array'),
 single_date TEXT,start_date TEXT NOT NULL,start_time TEXT,
 travel_mode TEXT NOT NULL CHECK(travel_mode IN ('self','public','company')),
 company_pass INTEGER NOT NULL CHECK(company_pass IN(0,1)),pass_valid_until TEXT,
 notes TEXT NOT NULL DEFAULT '',active INTEGER NOT NULL DEFAULT 1 CHECK(active IN(0,1)),
 created_at TEXT NOT NULL DEFAULT(strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 updated_at TEXT NOT NULL DEFAULT(strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 UNIQUE(organization_id,id),
 CHECK(recurrence<>'once' OR single_date IS NOT NULL),
 CHECK(company_pass=0 OR travel_mode='public'),
 FOREIGN KEY(organization_id,address_id) REFERENCES sa_addresses(organization_id,id),
 FOREIGN KEY(organization_id,person_id) REFERENCES sa_people(organization_id,id)
);
CREATE TABLE sa_job_account_assignments (
 organization_id TEXT NOT NULL,job_id TEXT NOT NULL,person_id TEXT,user_id TEXT,manager_user_id TEXT,
 PRIMARY KEY(organization_id,job_id),
 FOREIGN KEY(organization_id,job_id) REFERENCES sa_jobs(organization_id,id),
 FOREIGN KEY(organization_id,person_id) REFERENCES sa_people(organization_id,id),
 FOREIGN KEY(organization_id,user_id) REFERENCES sa_memberships(organization_id,user_id),
 FOREIGN KEY(organization_id,manager_user_id) REFERENCES sa_memberships(organization_id,user_id)
);
CREATE INDEX sa_job_account_worker ON sa_job_account_assignments(organization_id,user_id,job_id);
CREATE INDEX sa_job_account_manager ON sa_job_account_assignments(organization_id,manager_user_id,job_id);
CREATE TABLE sa_schedule_occurrences (
 organization_id TEXT NOT NULL,schedule_id TEXT NOT NULL,work_date TEXT NOT NULL,service TEXT NOT NULL CHECK(service IN('laiptine','teritorija')),job_id TEXT NOT NULL,
 PRIMARY KEY(organization_id,schedule_id,work_date,service),UNIQUE(organization_id,job_id),
 FOREIGN KEY(organization_id,schedule_id) REFERENCES sa_schedule_rules(organization_id,id),
 FOREIGN KEY(organization_id,job_id) REFERENCES sa_jobs(organization_id,id)
);
-- Photo proof is server-created only, after confirmed R2 object write.
CREATE UNIQUE INDEX sa_photo_org_identity ON sa_photo_metadata(organization_id,id);
CREATE TABLE sa_photo_gps_proofs (
 organization_id TEXT NOT NULL,photo_id TEXT NOT NULL,sha256 TEXT NOT NULL CHECK(length(sha256)=64 AND sha256 NOT GLOB '*[^0-9a-f]*'),
 verified_at TEXT NOT NULL,distance_meters REAL NOT NULL CHECK(distance_meters>=0),
 accuracy_meters REAL NOT NULL CHECK(accuracy_meters>0),radius_meters INTEGER NOT NULL CHECK(radius_meters IN(30,50,100)),
 PRIMARY KEY(organization_id,photo_id),UNIQUE(organization_id,sha256),
 CHECK(distance_meters<=radius_meters AND accuracy_meters<=min(50,radius_meters)),
 FOREIGN KEY(organization_id,photo_id) REFERENCES sa_photo_metadata(organization_id,id)
);
INSERT OR IGNORE INTO sa_schema_versions(version) VALUES('0005');
