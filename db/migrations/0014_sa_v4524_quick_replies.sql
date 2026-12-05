-- Additive: old messages retain the exact agreement/legacy semantics.
ALTER TABLE sa_staff_messages ADD COLUMN response_mode TEXT NOT NULL DEFAULT 'agreement'
 CHECK(response_mode IN ('agreement','yes_no','done','attendance') AND (response_mode='agreement' OR kind='response'));
-- The independent quick-answer delivery is needed only while the sender owns
-- the message. Existing receipt archive and last-owner garbage collection remain.
CREATE TRIGGER sa_quick_answer_sender_gc AFTER UPDATE OF purged_at ON sa_message_sender_hidden
 WHEN OLD.purged_at IS NULL AND NEW.purged_at IS NOT NULL
 BEGIN
 DELETE FROM sa_push_outbox WHERE organization_id=NEW.organization_id AND message_id=NEW.message_id
 AND id GLOB 'sa-answer:*' AND recipient_id=NEW.sender_id;
 END;
INSERT INTO sa_schema_versions(version) VALUES('0014');
