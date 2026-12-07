-- Candidate only. Existing 0016 grant is the parent and remains unchanged.
-- No scope is granted by migration. Use the reviewed D1 workflow and private backup.
CREATE TABLE sa_dc_control_scopes (
 grant_id TEXT PRIMARY KEY NOT NULL REFERENCES sa_dc_personnel_grants(id),
 organization_id TEXT NOT NULL REFERENCES sa_organizations(id),
 revision TEXT NOT NULL CHECK(length(revision)=36),
 scopes_json TEXT NOT NULL CHECK(json_valid(scopes_json) AND json_type(scopes_json)='object'),
 updated_by TEXT NOT NULL,
 updated_at TEXT NOT NULL,
 FOREIGN KEY(organization_id,updated_by) REFERENCES sa_memberships(organization_id,user_id)
);
