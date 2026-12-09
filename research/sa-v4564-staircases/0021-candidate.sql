-- SUPERSEDED RESEARCH ONLY: DO NOT EXECUTE. The approved path is the declarative
-- db/migrations/0021_schedule_staircases.json via DC additive controller with backup.
-- The raw candidate below is retained solely for development history.
-- CANDIDATE ONLY. No automatic migration or LIVE write. Review exact schema and backup before approval.
-- Additive nullable column. Existing rules remain unchanged and continue to mean all current address entrances.
INSERT INTO sa_schema_versions(version) SELECT NULL WHERE EXISTS(SELECT 1 FROM sa_schema_versions WHERE version='0021') OR NOT EXISTS(SELECT 1 FROM sa_schema_versions WHERE version='0019') OR EXISTS(SELECT 1 FROM pragma_table_info('sa_schedule_rules') WHERE name='stair_entrance_numbers');
ALTER TABLE sa_schedule_rules ADD COLUMN stair_entrance_numbers TEXT CHECK(stair_entrance_numbers IS NULL OR (json_valid(stair_entrance_numbers) AND json_type(stair_entrance_numbers)='array' AND json_array_length(stair_entrance_numbers) BETWEEN 1 AND 10000));
INSERT INTO sa_schema_versions(version) VALUES('0021');
INSERT INTO sa_schema_versions(version) SELECT NULL WHERE EXISTS(SELECT 1 FROM pragma_foreign_key_check);
