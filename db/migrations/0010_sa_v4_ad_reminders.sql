-- Additive, tenant/user-bound reminders. Apply separately in TEST, then approved Production.
CREATE TABLE sa_ad_reminders (
 organization_id TEXT NOT NULL,user_id TEXT NOT NULL,link_id TEXT NOT NULL,
 interval_minutes INTEGER NOT NULL DEFAULT 1440 CHECK(interval_minutes BETWEEN 15 AND 10080),
 reserve_minutes INTEGER NOT NULL DEFAULT 5 CHECK(reserve_minutes BETWEEN 0 AND 60),
 enabled INTEGER NOT NULL DEFAULT 1 CHECK(enabled IN(0,1)),
 last_updated_at TEXT,next_due_at TEXT,revision INTEGER NOT NULL DEFAULT 1 CHECK(revision>0),
 notified_at TEXT,updated_at TEXT NOT NULL,
 PRIMARY KEY(organization_id,user_id,link_id),
 FOREIGN KEY(organization_id,link_id) REFERENCES sa_recruitment_links(organization_id,id) ON DELETE CASCADE,
 FOREIGN KEY(organization_id,user_id) REFERENCES sa_memberships(organization_id,user_id)
);
CREATE INDEX sa_ad_reminders_due ON sa_ad_reminders(enabled,next_due_at,notified_at);
CREATE TABLE sa_ad_reminder_events (
 id TEXT PRIMARY KEY,organization_id TEXT NOT NULL,user_id TEXT NOT NULL,link_id TEXT NOT NULL,
 action TEXT NOT NULL CHECK(action IN('confirmed','snooze','configure')),created_at TEXT NOT NULL,
 FOREIGN KEY(organization_id,user_id,link_id) REFERENCES sa_ad_reminders(organization_id,user_id,link_id) ON DELETE CASCADE
);
CREATE INDEX sa_ad_reminder_events_owner ON sa_ad_reminder_events(organization_id,user_id,link_id,created_at DESC);
CREATE TABLE sa_ad_push_subscriptions (
 id TEXT PRIMARY KEY,organization_id TEXT NOT NULL,user_id TEXT NOT NULL,session_hash TEXT NOT NULL,
 endpoint TEXT NOT NULL UNIQUE,p256dh TEXT NOT NULL,auth TEXT NOT NULL,created_at TEXT NOT NULL,
 FOREIGN KEY(organization_id,user_id) REFERENCES sa_memberships(organization_id,user_id)
);
CREATE INDEX sa_ad_push_owner ON sa_ad_push_subscriptions(organization_id,user_id);
CREATE TABLE sa_ad_push_deliveries (
 organization_id TEXT NOT NULL,user_id TEXT NOT NULL,link_id TEXT NOT NULL,revision INTEGER NOT NULL,subscription_id TEXT NOT NULL,
 state TEXT NOT NULL CHECK(state IN('claimed','accepted','failed')),claimed_at TEXT NOT NULL,
 PRIMARY KEY(organization_id,user_id,link_id,revision,subscription_id),
 FOREIGN KEY(organization_id,user_id,link_id) REFERENCES sa_ad_reminders(organization_id,user_id,link_id) ON DELETE CASCADE,
 FOREIGN KEY(subscription_id) REFERENCES sa_ad_push_subscriptions(id) ON DELETE CASCADE
);
CREATE TRIGGER sa_ad_push_delivery_scope BEFORE INSERT ON sa_ad_push_deliveries
 WHEN NOT EXISTS(SELECT 1 FROM sa_ad_push_subscriptions s WHERE s.id=NEW.subscription_id AND s.organization_id=NEW.organization_id AND s.user_id=NEW.user_id)
 BEGIN SELECT RAISE(ABORT,'SA_PUSH_SCOPE_INVALID'); END;
INSERT INTO sa_schema_versions(version) VALUES('0010');
