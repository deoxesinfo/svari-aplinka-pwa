-- V4.5.114 TEST candidate. Run only on isolated D1 after schema/backup verification.
INSERT INTO sa_schema_versions(version) SELECT NULL WHERE EXISTS(SELECT 1 FROM sa_schema_versions WHERE version='0023') OR NOT EXISTS(SELECT 1 FROM sa_schema_versions WHERE version='0019') OR EXISTS(SELECT 1 FROM pragma_foreign_key_check);
INSERT INTO sa_schema_versions(version) SELECT NULL WHERE EXISTS(SELECT 1 FROM sqlite_schema WHERE tbl_name='sa_schedule_occurrences' AND type IN ('trigger','index') AND sql IS NOT NULL);
INSERT INTO sa_schema_versions(version) SELECT NULL WHERE EXISTS(SELECT 1 FROM sqlite_schema s,pragma_foreign_key_list(s.name) f WHERE s.type='table' AND s.name<>'sa_schedule_occurrences' AND f.[table]='sa_schedule_occurrences');
CREATE TABLE sa_custom_job_tags (
 organization_id TEXT NOT NULL,tag_key TEXT NOT NULL,label TEXT NOT NULL,created_at TEXT NOT NULL,
 PRIMARY KEY(organization_id,tag_key),
 FOREIGN KEY(organization_id) REFERENCES sa_organizations(id)
);
CREATE TABLE sa_schedule_occurrences_v45114 (
 organization_id TEXT NOT NULL,schedule_id TEXT NOT NULL,work_date TEXT NOT NULL,
 service TEXT NOT NULL CHECK(service IN('laiptine','teritorija','kita')),job_id TEXT NOT NULL,
 PRIMARY KEY(organization_id,schedule_id,work_date,service),UNIQUE(organization_id,job_id),
 FOREIGN KEY(organization_id,schedule_id) REFERENCES sa_schedule_rules(organization_id,id),
 FOREIGN KEY(organization_id,job_id) REFERENCES sa_jobs(organization_id,id)
);
INSERT INTO sa_schedule_occurrences_v45114 SELECT organization_id,schedule_id,work_date,service,job_id FROM sa_schedule_occurrences;
INSERT INTO sa_schema_versions(version) SELECT NULL WHERE EXISTS(SELECT * FROM sa_schedule_occurrences EXCEPT SELECT * FROM sa_schedule_occurrences_v45114) OR EXISTS(SELECT * FROM sa_schedule_occurrences_v45114 EXCEPT SELECT * FROM sa_schedule_occurrences) OR (SELECT count(*) FROM sa_schedule_occurrences)<>(SELECT count(*) FROM sa_schedule_occurrences_v45114);
DROP TABLE sa_schedule_occurrences;
ALTER TABLE sa_schedule_occurrences_v45114 RENAME TO sa_schedule_occurrences;
INSERT INTO sa_schema_versions(version) VALUES('0023');
INSERT INTO sa_schema_versions(version) SELECT NULL WHERE EXISTS(SELECT 1 FROM pragma_foreign_key_check);
