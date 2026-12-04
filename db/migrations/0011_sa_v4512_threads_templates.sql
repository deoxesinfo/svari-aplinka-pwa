-- ŠA V4.5.12 additive migration candidate. TEST then separately approved production.
-- No historic rows are rewritten; legacy reply_text remains the first recipient reply.
CREATE TABLE sa_message_thread_replies (
 id TEXT PRIMARY KEY NOT NULL,
 receipt_id TEXT NOT NULL,
 organization_id TEXT NOT NULL,
 message_id TEXT NOT NULL,
 author_id TEXT NOT NULL,
 side TEXT NOT NULL CHECK(side IN ('sender','recipient')),
 slot INTEGER NOT NULL CHECK(slot IN (1,2)),
 text TEXT NOT NULL CHECK(length(trim(text)) BETWEEN 1 AND 300),
 created_at TEXT NOT NULL,
 read_at TEXT,
 UNIQUE(receipt_id,side,slot),
 FOREIGN KEY(receipt_id) REFERENCES sa_staff_message_receipts(id) ON DELETE CASCADE,
 FOREIGN KEY(organization_id,message_id) REFERENCES sa_staff_messages(organization_id,id),
 FOREIGN KEY(organization_id,author_id) REFERENCES sa_memberships(organization_id,user_id)
);
CREATE TRIGGER sa_message_thread_scope BEFORE INSERT ON sa_message_thread_replies
 WHEN NOT EXISTS(SELECT 1 FROM sa_staff_message_receipts r JOIN sa_staff_messages m ON m.organization_id=r.organization_id AND m.id=r.message_id
 WHERE r.id=NEW.receipt_id AND r.organization_id=NEW.organization_id AND r.message_id=NEW.message_id AND m.deleted_at IS NULL AND r.hidden_at IS NULL
 AND coalesce(m.scheduled_for,m.created_at)<=NEW.created_at
 AND ((NEW.side='sender' AND NEW.author_id=m.sender_id) OR (NEW.side='recipient' AND NEW.author_id=r.recipient_id AND (NEW.slot=2 OR r.reply_text IS NULL))))
 BEGIN SELECT RAISE(ABORT,'SA_THREAD_SCOPE_INVALID'); END;
CREATE TABLE sa_message_sender_hidden (
 organization_id TEXT NOT NULL,
 message_id TEXT NOT NULL,
 sender_id TEXT NOT NULL,
 hidden_at TEXT NOT NULL,
 PRIMARY KEY(organization_id,message_id,sender_id),
 FOREIGN KEY(organization_id,message_id) REFERENCES sa_staff_messages(organization_id,id),
 FOREIGN KEY(organization_id,sender_id) REFERENCES sa_memberships(organization_id,user_id)
);
CREATE TABLE sa_account_access_templates (
 organization_id TEXT NOT NULL,
 role TEXT NOT NULL CHECK(role IN ('worker','manager')),
 permissions_json TEXT NOT NULL CHECK(json_valid(permissions_json)),
 updated_at TEXT NOT NULL,
 PRIMARY KEY(organization_id,role),
 FOREIGN KEY(organization_id) REFERENCES sa_organizations(id)
);
INSERT INTO sa_schema_versions(version) VALUES('0011');
