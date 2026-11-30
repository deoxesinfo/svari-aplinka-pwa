-- SA V3.0 | D1/SQLite | messaging, R2 metadata and audit. NO historic rows.
CREATE TABLE IF NOT EXISTS sa_photo_metadata (
  id TEXT PRIMARY KEY NOT NULL,
  organization_id TEXT NOT NULL,
  address_id TEXT NOT NULL,
  job_id TEXT,
  uploaded_by TEXT NOT NULL,
  object_key TEXT NOT NULL UNIQUE,
  thumbnail_key TEXT,
  mime_type TEXT NOT NULL,
  byte_size INTEGER NOT NULL CHECK(byte_size >= 0),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  trashed_at TEXT,
  purged_at TEXT,
  FOREIGN KEY(organization_id,address_id) REFERENCES sa_addresses(organization_id,id),
  FOREIGN KEY(organization_id,job_id) REFERENCES sa_jobs(organization_id,id),
  FOREIGN KEY(uploaded_by) REFERENCES sa_users(id)
);
CREATE INDEX IF NOT EXISTS sa_photo_org_address ON sa_photo_metadata(organization_id,address_id,created_at);
CREATE INDEX IF NOT EXISTS sa_photo_job ON sa_photo_metadata(organization_id,job_id);
CREATE TABLE IF NOT EXISTS sa_staff_messages (
  id TEXT PRIMARY KEY NOT NULL,
  organization_id TEXT NOT NULL,
  sender_id TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  kind TEXT NOT NULL CHECK(kind IN ('info','read','response')),
  scheduled_for TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  deleted_at TEXT,
  UNIQUE(organization_id,id),
  FOREIGN KEY(organization_id,sender_id) REFERENCES sa_memberships(organization_id,user_id)
);
CREATE INDEX IF NOT EXISTS sa_messages_org_time ON sa_staff_messages(organization_id,created_at);
CREATE TABLE IF NOT EXISTS sa_staff_message_receipts (
  id TEXT PRIMARY KEY NOT NULL,
  organization_id TEXT NOT NULL,
  message_id TEXT NOT NULL,
  recipient_id TEXT NOT NULL,
  read_at TEXT,
  response TEXT CHECK(response IN ('sutinku','nesutinku') OR response IS NULL),
  responded_at TEXT,
  reply_text TEXT,
  replied_at TEXT,
  hidden_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE(organization_id,message_id,recipient_id),
  FOREIGN KEY(organization_id,message_id) REFERENCES sa_staff_messages(organization_id,id),
  FOREIGN KEY(organization_id,recipient_id) REFERENCES sa_memberships(organization_id,user_id)
);
CREATE INDEX IF NOT EXISTS sa_receipts_inbox ON sa_staff_message_receipts(organization_id,recipient_id,hidden_at,read_at);
CREATE TABLE IF NOT EXISTS sa_notifications (
  id TEXT PRIMARY KEY NOT NULL,
  organization_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL DEFAULT '',
  target_path TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  read_at TEXT,
  FOREIGN KEY(organization_id,user_id) REFERENCES sa_memberships(organization_id,user_id)
);
CREATE INDEX IF NOT EXISTS sa_notifications_unread ON sa_notifications(organization_id,user_id,read_at,created_at);
CREATE TABLE IF NOT EXISTS sa_push_subscriptions (
  id TEXT PRIMARY KEY NOT NULL,
  organization_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  endpoint TEXT NOT NULL,
  p256dh TEXT NOT NULL,
  auth_secret TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  revoked_at TEXT,
  UNIQUE(organization_id,user_id,endpoint),
  FOREIGN KEY(organization_id,user_id) REFERENCES sa_memberships(organization_id,user_id)
);
CREATE TABLE IF NOT EXISTS sa_push_outbox (
  id TEXT PRIMARY KEY NOT NULL,
  organization_id TEXT NOT NULL,
  recipient_id TEXT NOT NULL,
  message_id TEXT,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  target_path TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK(status IN ('pending','processing','sent','failed')),
  attempt_count INTEGER NOT NULL DEFAULT 0 CHECK(attempt_count >= 0),
  available_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  last_error_code TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  processed_at TEXT,
  FOREIGN KEY(organization_id,recipient_id) REFERENCES sa_memberships(organization_id,user_id),
  FOREIGN KEY(organization_id,message_id) REFERENCES sa_staff_messages(organization_id,id)
);
CREATE INDEX IF NOT EXISTS sa_push_ready ON sa_push_outbox(status,available_at);
CREATE TABLE IF NOT EXISTS sa_activity_log (
  id TEXT PRIMARY KEY NOT NULL,
  organization_id TEXT NOT NULL,
  actor_id TEXT,
  action TEXT NOT NULL,
  subject_type TEXT NOT NULL,
  subject_id TEXT,
  details_json TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(details_json)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  FOREIGN KEY(organization_id) REFERENCES sa_organizations(id),
  FOREIGN KEY(actor_id) REFERENCES sa_users(id)
);
CREATE INDEX IF NOT EXISTS sa_activity_org_time ON sa_activity_log(organization_id,created_at);
CREATE TABLE IF NOT EXISTS sa_account_lifecycle_events (
  id TEXT PRIMARY KEY NOT NULL,
  organization_id TEXT NOT NULL,
  subject_user_id TEXT NOT NULL,
  actor_user_id TEXT NOT NULL,
  event_type TEXT NOT NULL,
  details_json TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(details_json)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  FOREIGN KEY(organization_id,subject_user_id) REFERENCES sa_memberships(organization_id,user_id),
  FOREIGN KEY(actor_user_id) REFERENCES sa_users(id)
);
CREATE INDEX IF NOT EXISTS sa_account_lifecycle_org_time ON sa_account_lifecycle_events(organization_id,created_at);
CREATE TABLE IF NOT EXISTS sa_message_reminders (
  id TEXT PRIMARY KEY NOT NULL,
  organization_id TEXT NOT NULL,
  message_id TEXT NOT NULL,
  recipient_id TEXT NOT NULL,
  remind_at TEXT NOT NULL,
  sent_at TEXT,
  FOREIGN KEY(organization_id,message_id) REFERENCES sa_staff_messages(organization_id,id),
  FOREIGN KEY(organization_id,recipient_id) REFERENCES sa_memberships(organization_id,user_id)
);
CREATE INDEX IF NOT EXISTS sa_reminders_due ON sa_message_reminders(remind_at,sent_at);
INSERT OR IGNORE INTO sa_schema_versions(version) VALUES('0002');
