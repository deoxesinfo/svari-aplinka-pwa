-- SA V3.0 | D1/SQLite | TEST DRAFT, NEVER RUN AGAINST OLD SUPABASE.
-- Empty schema only: NO account, personnel, job, or address data is migrated.
-- D1 migration files intentionally omit BEGIN/COMMIT and PRAGMA foreign_keys=OFF.
CREATE TABLE IF NOT EXISTS sa_schema_versions (
  version TEXT PRIMARY KEY NOT NULL,
  installed_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE TABLE IF NOT EXISTS sa_organizations (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE TABLE IF NOT EXISTS sa_users (
  id TEXT PRIMARY KEY NOT NULL,
  email TEXT NOT NULL COLLATE NOCASE UNIQUE,
  display_name TEXT NOT NULL DEFAULT '',
  -- Only a vetted, adaptive password hash may be stored here; never plaintext.
  password_hash TEXT,
  password_algorithm TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  suspended_at TEXT,
  deleted_at TEXT,
  CHECK ((password_hash IS NULL AND password_algorithm IS NULL)
    OR (password_hash IS NOT NULL AND password_algorithm IS NOT NULL))
);
CREATE TABLE IF NOT EXISTS sa_memberships (
  organization_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('admin','manager','worker')),
  active INTEGER NOT NULL DEFAULT 0 CHECK(active IN (0,1)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  PRIMARY KEY (organization_id, user_id),
  FOREIGN KEY (organization_id) REFERENCES sa_organizations(id),
  FOREIGN KEY (user_id) REFERENCES sa_users(id)
);
CREATE INDEX IF NOT EXISTS sa_memberships_by_user ON sa_memberships(user_id, active);
CREATE TABLE IF NOT EXISTS sa_user_permissions (
  organization_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  module TEXT NOT NULL CHECK(module IN (
    'overview','calendar','jobs','addresses','people','messages','analytics',
    'photos','storage','inspections','changes','history','account','settings'
  )),
  access TEXT NOT NULL DEFAULT 'none' CHECK(access IN ('none','view','edit')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  PRIMARY KEY(organization_id,user_id,module),
  FOREIGN KEY(organization_id,user_id) REFERENCES sa_memberships(organization_id,user_id)
);
CREATE TABLE IF NOT EXISTS sa_sessions (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL,
  session_token_hash TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  expires_at TEXT NOT NULL,
  revoked_at TEXT,
  FOREIGN KEY(user_id) REFERENCES sa_users(id)
);
CREATE INDEX IF NOT EXISTS sa_sessions_expiry ON sa_sessions(expires_at);
CREATE INDEX IF NOT EXISTS sa_sessions_user ON sa_sessions(user_id,revoked_at);
CREATE TABLE IF NOT EXISTS sa_account_tokens (
  id TEXT PRIMARY KEY NOT NULL,
  organization_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  purpose TEXT NOT NULL CHECK(purpose IN ('invite','reset_password','verify_email')),
  token_hash TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  expires_at TEXT NOT NULL,
  used_at TEXT,
  FOREIGN KEY(organization_id,user_id) REFERENCES sa_memberships(organization_id,user_id)
);
CREATE INDEX IF NOT EXISTS sa_account_tokens_expiry ON sa_account_tokens(expires_at,used_at);
CREATE TABLE IF NOT EXISTS sa_people (
  id TEXT PRIMARY KEY NOT NULL,
  organization_id TEXT NOT NULL,
  data_json TEXT NOT NULL CHECK(json_valid(data_json)),
  status TEXT NOT NULL DEFAULT 'aktyvus',
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  deleted_at TEXT,
  UNIQUE(organization_id,id),
  FOREIGN KEY(organization_id) REFERENCES sa_organizations(id)
);
CREATE INDEX IF NOT EXISTS sa_people_org ON sa_people(organization_id,status,deleted_at);
CREATE TABLE IF NOT EXISTS sa_addresses (
  id TEXT PRIMARY KEY NOT NULL,
  organization_id TEXT NOT NULL,
  data_json TEXT NOT NULL CHECK(json_valid(data_json)),
  status TEXT NOT NULL DEFAULT 'naujas',
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  archived_at TEXT,
  deleted_at TEXT,
  UNIQUE(organization_id,id),
  FOREIGN KEY(organization_id) REFERENCES sa_organizations(id)
);
CREATE INDEX IF NOT EXISTS sa_addresses_org ON sa_addresses(organization_id,deleted_at,status);
CREATE TABLE IF NOT EXISTS sa_address_assignments (
  id TEXT PRIMARY KEY NOT NULL,
  organization_id TEXT NOT NULL,
  address_id TEXT NOT NULL,
  person_id TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE(organization_id,address_id,person_id),
  FOREIGN KEY(organization_id,address_id) REFERENCES sa_addresses(organization_id,id),
  FOREIGN KEY(organization_id,person_id) REFERENCES sa_people(organization_id,id)
);
CREATE INDEX IF NOT EXISTS sa_assignments_person ON sa_address_assignments(organization_id,person_id);
CREATE TABLE IF NOT EXISTS sa_jobs (
  id TEXT PRIMARY KEY NOT NULL,
  organization_id TEXT NOT NULL,
  address_id TEXT NOT NULL,
  data_json TEXT NOT NULL CHECK(json_valid(data_json)),
  status TEXT NOT NULL DEFAULT 'laukia' CHECK(status IN ('laukia','atlikta')),
  scheduled_date TEXT,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  archived_at TEXT,
  deleted_at TEXT,
  UNIQUE(organization_id,id),
  FOREIGN KEY(organization_id,address_id) REFERENCES sa_addresses(organization_id,id)
);
CREATE INDEX IF NOT EXISTS sa_jobs_org_date ON sa_jobs(organization_id,scheduled_date,status);
CREATE INDEX IF NOT EXISTS sa_jobs_address ON sa_jobs(organization_id,address_id,deleted_at);
CREATE TABLE IF NOT EXISTS sa_work_schedules (
  id TEXT PRIMARY KEY NOT NULL,
  organization_id TEXT NOT NULL,
  person_id TEXT NOT NULL,
  work_date TEXT NOT NULL,
  data_json TEXT NOT NULL CHECK(json_valid(data_json)),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  FOREIGN KEY(organization_id,person_id) REFERENCES sa_people(organization_id,id)
);
CREATE INDEX IF NOT EXISTS sa_schedules_org_date ON sa_work_schedules(organization_id,work_date);
CREATE TABLE IF NOT EXISTS sa_inspections (
  id TEXT PRIMARY KEY NOT NULL,
  organization_id TEXT NOT NULL,
  job_id TEXT NOT NULL,
  inspector_id TEXT,
  status TEXT NOT NULL CHECK(status IN ('patikrinta','taisyti')),
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  FOREIGN KEY(organization_id,job_id) REFERENCES sa_jobs(organization_id,id),
  FOREIGN KEY(inspector_id) REFERENCES sa_users(id)
);
CREATE INDEX IF NOT EXISTS sa_inspections_job ON sa_inspections(organization_id,job_id);
INSERT OR IGNORE INTO sa_schema_versions(version) VALUES('0001');
