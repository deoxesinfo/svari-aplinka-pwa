-- CANDIDATE ONLY. Not in automatic migration directory. Requires exact schema and backed-up atomic D1 execution.
-- Preserve every original rule/occurrence ID, date, service and foreign key.
-- Every failed guard violates the existing NOT NULL marker constraint and aborts the provider transaction.
INSERT INTO sa_schema_versions(version) SELECT NULL WHERE EXISTS(SELECT 1 FROM sa_schema_versions WHERE version='0019') OR NOT EXISTS(SELECT 1 FROM sa_schema_versions WHERE version='0005') OR EXISTS(SELECT 1 FROM pragma_foreign_key_check);
INSERT INTO sa_schema_versions(version) SELECT NULL WHERE EXISTS(SELECT 1 FROM sqlite_schema WHERE tbl_name IN ('sa_schedule_rules','sa_schedule_occurrences') AND type IN ('trigger','index') AND sql IS NOT NULL);
INSERT INTO sa_schema_versions(version) SELECT NULL WHERE EXISTS(SELECT 1 FROM sqlite_schema s,pragma_foreign_key_list(s.name) f WHERE s.type='table' AND s.name NOT IN ('sa_schedule_rules','sa_schedule_occurrences') AND f.[table] IN ('sa_schedule_rules','sa_schedule_occurrences'));
CREATE TABLE sa_schedule_rules_v4542 (
 id TEXT PRIMARY KEY NOT NULL,organization_id TEXT NOT NULL,address_id TEXT NOT NULL,person_id TEXT NOT NULL,
 recurrence TEXT NOT NULL CHECK(recurrence IN ('once','weekly','biweekly','monthly')),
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
INSERT INTO sa_schedule_rules_v4542(id,organization_id,address_id,person_id,recurrence,service_types,stair_days,yard_days,single_date,start_date,start_time,travel_mode,company_pass,pass_valid_until,notes,active,created_at,updated_at)
 SELECT id,organization_id,address_id,person_id,recurrence,service_types,stair_days,yard_days,single_date,start_date,start_time,travel_mode,company_pass,pass_valid_until,notes,active,created_at,updated_at FROM sa_schedule_rules;
CREATE TABLE sa_schedule_occurrences_v4542 (
 organization_id TEXT NOT NULL,schedule_id TEXT NOT NULL,work_date TEXT NOT NULL,service TEXT NOT NULL CHECK(service IN('laiptine','teritorija')),job_id TEXT NOT NULL,
 PRIMARY KEY(organization_id,schedule_id,work_date,service),UNIQUE(organization_id,job_id),
 FOREIGN KEY(organization_id,schedule_id) REFERENCES sa_schedule_rules_v4542(organization_id,id),
 FOREIGN KEY(organization_id,job_id) REFERENCES sa_jobs(organization_id,id)
);
INSERT INTO sa_schedule_occurrences_v4542 SELECT organization_id,schedule_id,work_date,service,job_id FROM sa_schedule_occurrences;
INSERT INTO sa_schema_versions(version) SELECT NULL WHERE EXISTS(SELECT * FROM sa_schedule_rules EXCEPT SELECT * FROM sa_schedule_rules_v4542) OR EXISTS(SELECT * FROM sa_schedule_rules_v4542 EXCEPT SELECT * FROM sa_schedule_rules) OR (SELECT count(*) FROM sa_schedule_rules)<>(SELECT count(*) FROM sa_schedule_rules_v4542);
INSERT INTO sa_schema_versions(version) SELECT NULL WHERE EXISTS(SELECT * FROM sa_schedule_occurrences EXCEPT SELECT * FROM sa_schedule_occurrences_v4542) OR EXISTS(SELECT * FROM sa_schedule_occurrences_v4542 EXCEPT SELECT * FROM sa_schedule_occurrences) OR (SELECT count(*) FROM sa_schedule_occurrences)<>(SELECT count(*) FROM sa_schedule_occurrences_v4542);
DROP TABLE sa_schedule_occurrences;
DROP TABLE sa_schedule_rules;
ALTER TABLE sa_schedule_rules_v4542 RENAME TO sa_schedule_rules;
ALTER TABLE sa_schedule_occurrences_v4542 RENAME TO sa_schedule_occurrences;
INSERT INTO sa_schema_versions(version) VALUES('0019');
INSERT INTO sa_schema_versions(version) SELECT NULL WHERE EXISTS(SELECT 1 FROM pragma_foreign_key_check);
