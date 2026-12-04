PRAGMA foreign_keys=ON;
CREATE TABLE sa_organizations(id TEXT PRIMARY KEY);
CREATE TABLE sa_memberships(organization_id TEXT,user_id TEXT,UNIQUE(organization_id,user_id));
CREATE TABLE sa_staff_messages(id TEXT,organization_id TEXT,sender_id TEXT,scheduled_for TEXT,created_at TEXT,deleted_at TEXT,UNIQUE(organization_id,id));
CREATE TABLE sa_staff_message_receipts(id TEXT PRIMARY KEY,organization_id TEXT,message_id TEXT,recipient_id TEXT,read_at TEXT,replied_at TEXT,hidden_at TEXT,reply_text TEXT,response TEXT,responded_at TEXT);
CREATE TABLE sa_staff_message_purge_audit(id TEXT PRIMARY KEY,organization_id TEXT,message_id TEXT,recipient_id TEXT,read_at TEXT,response TEXT,responded_at TEXT,replied_at TEXT,purged_at TEXT);
CREATE TABLE sa_message_reminders(id TEXT PRIMARY KEY,organization_id TEXT,message_id TEXT,recipient_id TEXT,remind_at TEXT,sent_at TEXT);
CREATE TABLE sa_notifications(id TEXT PRIMARY KEY,organization_id TEXT,user_id TEXT,type TEXT,target_path TEXT);
CREATE TABLE sa_push_outbox(id TEXT PRIMARY KEY,organization_id TEXT,recipient_id TEXT,message_id TEXT,title TEXT,body TEXT,target_path TEXT,available_at TEXT,status TEXT DEFAULT 'pending',attempt_count INT DEFAULT 0,processed_at TEXT,last_error_code TEXT);
CREATE TABLE sa_schema_versions(version TEXT); INSERT INTO sa_schema_versions VALUES('0010');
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
INSERT INTO sa_organizations VALUES('o'),('other');
INSERT INTO sa_memberships VALUES('o','a'),('o','b'),('o','c'),('other','d');
INSERT INTO sa_staff_messages VALUES('m','o','a',NULL,'2026-12-04T10:00:00Z',NULL),('otherm','other','d',NULL,'2026-12-04T10:00:00Z',NULL);
INSERT INTO sa_staff_message_receipts VALUES('r','o','m','b',NULL,'2026-12-04T10:01:00Z',NULL,'legacy','ok','2026-12-04T10:01:00Z'),('r2','o','m','c',NULL,NULL,NULL,NULL,NULL,NULL);
INSERT INTO sa_message_thread_replies VALUES('t1','r','o','m','a','sender',1,'one','2026-12-04T10:02:00Z',NULL),('t2','r','o','m','b','recipient',2,'two','2026-12-04T10:03:00Z',NULL);
INSERT INTO sa_push_outbox(id,organization_id,recipient_id,message_id,status,last_error_code) VALUES('sa-msg:r','o','b','m','sent',NULL),('sa-reply:r','o','a','m','pending',NULL),('sa-thread:t1','o','b','m','failed','PUSH_HTTP_410'),('sa-thread:t2','o','a','m','sent',NULL),('sa-msg:r2','o','c','m','pending',NULL);
