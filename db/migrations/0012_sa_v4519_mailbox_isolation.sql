-- V4.5.19: additive mailbox retention. No existing records are rewritten or deleted by migration.
-- Receipt purge archives the thread for the remaining sender before the old FK CASCADE.
-- Existing sender-hidden records remain in sender trash; NULL purged_at is recoverable.
ALTER TABLE sa_message_sender_hidden ADD COLUMN purged_at TEXT;
ALTER TABLE sa_staff_message_purge_audit ADD COLUMN retained_reply_text TEXT;
ALTER TABLE sa_staff_message_purge_audit ADD COLUMN retained_thread_json TEXT;
ALTER TABLE sa_staff_message_purge_audit ADD COLUMN retained_push_json TEXT;
CREATE INDEX sa_message_purge_message ON sa_staff_message_purge_audit(organization_id,message_id);
DROP TRIGGER sa_message_thread_scope;
CREATE TRIGGER sa_message_thread_scope BEFORE INSERT ON sa_message_thread_replies
 WHEN NOT EXISTS(SELECT 1 FROM sa_staff_message_receipts r JOIN sa_staff_messages m ON m.organization_id=r.organization_id AND m.id=r.message_id
 WHERE r.id=NEW.receipt_id AND r.organization_id=NEW.organization_id AND r.message_id=NEW.message_id AND m.deleted_at IS NULL
 AND coalesce(m.scheduled_for,m.created_at)<=NEW.created_at
 AND ((NEW.side='sender' AND NEW.author_id=m.sender_id
 AND NOT EXISTS(SELECT 1 FROM sa_message_sender_hidden h WHERE h.organization_id=m.organization_id AND h.message_id=m.id AND h.sender_id=m.sender_id))
 OR (NEW.side='recipient' AND NEW.author_id=r.recipient_id AND r.hidden_at IS NULL AND (NEW.slot=2 OR r.reply_text IS NULL)
 AND NOT EXISTS(SELECT 1 FROM sa_message_sender_hidden h WHERE h.organization_id=m.organization_id AND h.message_id=m.id AND h.sender_id=m.sender_id AND h.purged_at IS NOT NULL))))
 BEGIN SELECT RAISE(ABORT,'SA_THREAD_SCOPE_INVALID'); END;
-- Protect permanent sender deletion from a future restore operation.
CREATE TRIGGER sa_mailbox_sender_permanent BEFORE UPDATE OF purged_at ON sa_message_sender_hidden
 WHEN OLD.purged_at IS NOT NULL AND NEW.purged_at IS NOT OLD.purged_at
 BEGIN SELECT RAISE(ABORT,'SA_MAILBOX_ALREADY_PURGED'); END;
-- Legacy V4.5.18 purge already inserts this exact audit receipt. Retain its contents
-- automatically before CASCADE even if an old deployment is temporarily active.
CREATE TRIGGER sa_mailbox_archive_receipt BEFORE DELETE ON sa_staff_message_receipts
 WHEN EXISTS(SELECT 1 FROM sa_staff_message_purge_audit a WHERE a.id=OLD.id AND a.organization_id=OLD.organization_id AND a.message_id=OLD.message_id AND a.recipient_id=OLD.recipient_id)
 BEGIN
 UPDATE sa_staff_message_purge_audit SET retained_reply_text=OLD.reply_text,
 retained_thread_json=(SELECT json_group_array(json_object('id',t.id,'side',t.side,'text',t.text,'created_at',t.created_at,'read_at',t.read_at,
 'push_status',CASE WHEN p.status IN ('sent','failed') THEN p.status ELSE 'not_required' END,'push_code',p.last_error_code))
 FROM sa_message_thread_replies t LEFT JOIN sa_push_outbox p ON p.id='sa-thread:'||t.id AND p.organization_id=t.organization_id AND p.message_id=t.message_id
 WHERE t.receipt_id=OLD.id AND t.organization_id=OLD.organization_id AND t.message_id=OLD.message_id),
 retained_push_json=(SELECT json_object(
 'push_status',coalesce((SELECT CASE WHEN p.status IN ('sent','failed') THEN p.status ELSE 'not_required' END FROM sa_push_outbox p WHERE p.id='sa-msg:'||OLD.id AND p.organization_id=OLD.organization_id AND p.message_id=OLD.message_id),'not_required'),
 'push_code',(SELECT p.last_error_code FROM sa_push_outbox p WHERE p.id='sa-msg:'||OLD.id AND p.organization_id=OLD.organization_id AND p.message_id=OLD.message_id),
 'reply_push_status',coalesce((SELECT CASE WHEN p.status IN ('sent','failed') THEN p.status ELSE 'not_required' END FROM sa_push_outbox p WHERE p.id='sa-reply:'||OLD.id AND p.organization_id=OLD.organization_id AND p.message_id=OLD.message_id),'not_required'),
 'reply_push_code',(SELECT p.last_error_code FROM sa_push_outbox p WHERE p.id='sa-reply:'||OLD.id AND p.organization_id=OLD.organization_id AND p.message_id=OLD.message_id)))
 WHERE id=OLD.id AND organization_id=OLD.organization_id AND message_id=OLD.message_id AND recipient_id=OLD.recipient_id;
 DELETE FROM sa_push_outbox WHERE organization_id=OLD.organization_id AND message_id=OLD.message_id
 AND (id='sa-msg:'||OLD.id OR ((id='sa-reply:'||OLD.id OR id IN (SELECT 'sa-thread:'||t.id FROM sa_message_thread_replies t WHERE t.receipt_id=OLD.id AND t.organization_id=OLD.organization_id AND t.message_id=OLD.message_id))
 AND (status IN ('sent','failed') OR (id='sa-reply:'||OLD.id AND OLD.reply_text IS NULL)
 OR id IN (SELECT 'sa-thread:'||t.id FROM sa_message_thread_replies t WHERE t.receipt_id=OLD.id AND t.organization_id=OLD.organization_id AND t.message_id=OLD.message_id AND t.side='sender')
 OR EXISTS(SELECT 1 FROM sa_staff_messages m JOIN sa_message_sender_hidden h ON h.organization_id=m.organization_id AND h.message_id=m.id AND h.sender_id=m.sender_id WHERE m.organization_id=OLD.organization_id AND m.id=OLD.message_id AND h.purged_at IS NOT NULL))));
 DELETE FROM sa_message_reminders WHERE organization_id=OLD.organization_id AND message_id=OLD.message_id AND recipient_id=OLD.recipient_id;
 END;
-- Complete deletion only with affirmative permanent sender deletion AND no live or trashed receipts.
CREATE TRIGGER sa_mailbox_message_gc BEFORE DELETE ON sa_staff_messages
 WHEN EXISTS(SELECT 1 FROM sa_message_sender_hidden h WHERE h.organization_id=OLD.organization_id AND h.message_id=OLD.id AND h.sender_id=OLD.sender_id AND h.purged_at IS NOT NULL)
 AND NOT EXISTS(SELECT 1 FROM sa_staff_message_receipts r WHERE r.organization_id=OLD.organization_id AND r.message_id=OLD.id)
 BEGIN
 DELETE FROM sa_push_outbox WHERE organization_id=OLD.organization_id AND message_id=OLD.id;
 DELETE FROM sa_message_reminders WHERE organization_id=OLD.organization_id AND message_id=OLD.id;
 DELETE FROM sa_notifications WHERE organization_id=OLD.organization_id AND user_id=OLD.sender_id AND type='staff_reply' AND target_path LIKE '/pranesimai?tab=issiusti&message='||OLD.id||'&receipt=%';
 DELETE FROM sa_staff_message_purge_audit WHERE organization_id=OLD.organization_id AND message_id=OLD.id;
 DELETE FROM sa_message_sender_hidden WHERE organization_id=OLD.organization_id AND message_id=OLD.id AND sender_id=OLD.sender_id;
 END;
CREATE TRIGGER sa_mailbox_receipt_gc AFTER DELETE ON sa_staff_message_receipts
 WHEN EXISTS(SELECT 1 FROM sa_staff_message_purge_audit a WHERE a.id=OLD.id AND a.organization_id=OLD.organization_id AND a.message_id=OLD.message_id AND a.recipient_id=OLD.recipient_id)
 AND EXISTS(SELECT 1 FROM sa_staff_messages m JOIN sa_message_sender_hidden h ON h.organization_id=m.organization_id AND h.message_id=m.id AND h.sender_id=m.sender_id WHERE m.organization_id=OLD.organization_id AND m.id=OLD.message_id AND h.purged_at IS NOT NULL)
 BEGIN
 DELETE FROM sa_staff_message_purge_audit WHERE id=OLD.id AND organization_id=OLD.organization_id AND message_id=OLD.message_id AND recipient_id=OLD.recipient_id;
 DELETE FROM sa_staff_messages WHERE organization_id=OLD.organization_id AND id=OLD.message_id
 AND EXISTS(SELECT 1 FROM sa_message_sender_hidden h WHERE h.organization_id=sa_staff_messages.organization_id AND h.message_id=sa_staff_messages.id AND h.sender_id=sa_staff_messages.sender_id AND h.purged_at IS NOT NULL)
 AND NOT EXISTS(SELECT 1 FROM sa_staff_message_receipts r WHERE r.organization_id=OLD.organization_id AND r.message_id=OLD.message_id);
 END;
CREATE TRIGGER sa_mailbox_sender_gc AFTER UPDATE OF purged_at ON sa_message_sender_hidden
 WHEN OLD.purged_at IS NULL AND NEW.purged_at IS NOT NULL
 AND EXISTS(SELECT 1 FROM sa_staff_messages m WHERE m.organization_id=NEW.organization_id AND m.id=NEW.message_id AND m.sender_id=NEW.sender_id)
 BEGIN
 -- No other participant owns a purged receipt's archived thread. Remove only this message's obsolete event rows.
 DELETE FROM sa_push_outbox WHERE organization_id=NEW.organization_id AND message_id=NEW.message_id AND
 (id IN (SELECT 'sa-msg:'||a.id FROM sa_staff_message_purge_audit a WHERE a.organization_id=NEW.organization_id AND a.message_id=NEW.message_id)
 OR id IN (SELECT 'sa-reply:'||a.id FROM sa_staff_message_purge_audit a WHERE a.organization_id=NEW.organization_id AND a.message_id=NEW.message_id)
 OR (id GLOB 'sa-thread:*' AND NOT EXISTS(SELECT 1 FROM sa_message_thread_replies t WHERE t.organization_id=NEW.organization_id AND t.message_id=NEW.message_id AND 'sa-thread:'||t.id=sa_push_outbox.id)));
 DELETE FROM sa_staff_message_purge_audit WHERE organization_id=NEW.organization_id AND message_id=NEW.message_id;
 DELETE FROM sa_notifications WHERE organization_id=NEW.organization_id AND user_id=NEW.sender_id AND type='staff_reply' AND target_path LIKE '/pranesimai?tab=issiusti&message='||NEW.message_id||'&receipt=%';
 DELETE FROM sa_staff_messages WHERE organization_id=NEW.organization_id AND id=NEW.message_id AND sender_id=NEW.sender_id
 AND NOT EXISTS(SELECT 1 FROM sa_staff_message_receipts r WHERE r.organization_id=NEW.organization_id AND r.message_id=NEW.message_id);
 END;
INSERT INTO sa_schema_versions(version) VALUES('0012');
