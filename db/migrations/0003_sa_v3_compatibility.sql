-- SA V3.0 | D1/SQLite | preserve current PWA feature coverage with EMPTY tables only.
-- No Supabase rows are transferred, no demo accounts or users are inserted.
-- PWA recruitment links: stored as JSON to preserve the existing typed model.
CREATE TABLE IF NOT EXISTS sa_recruitment_links (
  id TEXT PRIMARY KEY NOT NULL,
  organization_id TEXT NOT NULL,
  data_json TEXT NOT NULL CHECK (json_valid(data_json)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE (organization_id,id),
  FOREIGN KEY (organization_id) REFERENCES sa_organizations(id)
);
CREATE INDEX IF NOT EXISTS sa_recruitment_links_org
  ON sa_recruitment_links(organization_id,created_at);

-- Account invitation and activation lifecycle, distinct from password/token storage.
CREATE TABLE IF NOT EXISTS sa_account_directory (
  organization_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  email TEXT NOT NULL COLLATE NOCASE,
  display_name TEXT NOT NULL DEFAULT '',
  invited_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  invited_by TEXT,
  suspended_at TEXT,
  deleted_at TEXT,
  state_changed_by TEXT,
  activation_required INTEGER NOT NULL DEFAULT 1 CHECK (activation_required IN (0,1)),
  activation_completed_at TEXT,
  PRIMARY KEY (organization_id,user_id),
  FOREIGN KEY (organization_id,user_id) REFERENCES sa_memberships(organization_id,user_id),
  FOREIGN KEY (invited_by) REFERENCES sa_users(id),
  FOREIGN KEY (state_changed_by) REFERENCES sa_users(id)
);
CREATE INDEX IF NOT EXISTS sa_account_directory_org_state
  ON sa_account_directory(organization_id,deleted_at,suspended_at,activation_required);

-- Immutable receipts for irreversible purge. Deliberately NO foreign key to
-- purged message rows: audit must remain after permanent deletion.
CREATE TABLE IF NOT EXISTS sa_staff_message_purge_audit (
  id TEXT PRIMARY KEY NOT NULL,
  organization_id TEXT NOT NULL,
  message_id TEXT NOT NULL,
  recipient_id TEXT NOT NULL,
  read_at TEXT,
  response TEXT CHECK (response IN ('sutinku','nesutinku') OR response IS NULL),
  responded_at TEXT,
  replied_at TEXT,
  purged_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  FOREIGN KEY (organization_id) REFERENCES sa_organizations(id)
);
CREATE INDEX IF NOT EXISTS sa_message_purge_org_time
  ON sa_staff_message_purge_audit(organization_id,purged_at);

INSERT OR IGNORE INTO sa_schema_versions(version) VALUES('0003');
