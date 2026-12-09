-- Additive, reviewed candidate 0020. No existing rows changed or permissions granted.
-- Owned vehicles use the authenticated owner's UUID as the storage namespace.
-- Legacy inventory APIs cannot see these tables, even after a code rollback.
CREATE TABLE sa_owned_inventory_schema (
 version INTEGER PRIMARY KEY CHECK(version=1),
 installed_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE TABLE sa_owned_inventory_categories (
 organization_id TEXT NOT NULL REFERENCES sa_users(id),
 id TEXT NOT NULL,
 kind TEXT NOT NULL CHECK(kind IN('supply','tool')),
 name TEXT NOT NULL CHECK(length(trim(name)) BETWEEN 1 AND 100),
 icon TEXT NOT NULL DEFAULT 'package',
 archived_at TEXT,
 PRIMARY KEY(organization_id,id),
 UNIQUE(organization_id,id,kind)
);
CREATE UNIQUE INDEX sa_owned_inventory_category_name ON sa_owned_inventory_categories(organization_id,kind,lower(trim(name))) WHERE archived_at IS NULL;
CREATE TABLE sa_owned_inventory_items (
 organization_id TEXT NOT NULL REFERENCES sa_users(id),
 id TEXT NOT NULL,
 kind TEXT NOT NULL CHECK(kind IN('vehicle','supply','tool')),
 category_id TEXT,
 name TEXT NOT NULL CHECK(length(trim(name)) BETWEEN 1 AND 150),
 unit TEXT NOT NULL CHECK(length(trim(unit)) BETWEEN 1 AND 32),
 quantity_milli INTEGER NOT NULL DEFAULT 0 CHECK(quantity_milli BETWEEN 0 AND 1000000000000),
 minimum_milli INTEGER CHECK(minimum_milli BETWEEN 0 AND 1000000000000),
 location TEXT NOT NULL DEFAULT '',
 status TEXT NOT NULL CHECK(status IN('active','service','inactive')),
 icon TEXT NOT NULL DEFAULT 'package',
 visual TEXT NOT NULL DEFAULT 'icon' CHECK(visual IN('icon','photo','realistic')),
 details_json TEXT NOT NULL CHECK(json_valid(details_json) AND json_type(details_json)='object'),
 revision INTEGER NOT NULL DEFAULT 1 CHECK(revision>=1),
 created_at TEXT NOT NULL,
 updated_at TEXT NOT NULL,
 archived_at TEXT,
 PRIMARY KEY(organization_id,id),
 UNIQUE(organization_id,id,kind),
 FOREIGN KEY(organization_id,category_id,kind) REFERENCES sa_owned_inventory_categories(organization_id,id,kind),
 CHECK(kind<>'vehicle' OR (category_id IS NULL AND quantity_milli=1000 AND unit='vnt.'))
);
CREATE INDEX sa_owned_inventory_item_kind ON sa_owned_inventory_items(organization_id,kind,archived_at,name,id);
CREATE TABLE sa_owned_inventory_movements (
 organization_id TEXT NOT NULL,
 id TEXT NOT NULL,
 item_id TEXT NOT NULL,
 item_kind TEXT NOT NULL CHECK(item_kind IN('supply','tool')),
 actor_id TEXT NOT NULL,
 delta_milli INTEGER NOT NULL CHECK(delta_milli<>0 AND delta_milli BETWEEN -1000000000000 AND 1000000000000),
 note TEXT NOT NULL DEFAULT '',
 created_at TEXT NOT NULL,
 PRIMARY KEY(organization_id,id),
 FOREIGN KEY(organization_id,item_id,item_kind) REFERENCES sa_owned_inventory_items(organization_id,id,kind)
);
CREATE INDEX sa_owned_inventory_movements_item ON sa_owned_inventory_movements(organization_id,item_id,created_at,id);
CREATE TRIGGER sa_owned_inventory_apply_movement AFTER INSERT ON sa_owned_inventory_movements BEGIN
 UPDATE sa_owned_inventory_items SET quantity_milli=quantity_milli+NEW.delta_milli,revision=revision+1,updated_at=NEW.created_at
 WHERE organization_id=NEW.organization_id AND id=NEW.item_id AND kind=NEW.item_kind AND archived_at IS NULL;
 SELECT CASE WHEN changes()<>1 THEN RAISE(ABORT,'inventory_item_unavailable') END;
 SELECT CASE WHEN EXISTS(SELECT 1 FROM sa_owned_inventory_items i WHERE i.organization_id=NEW.organization_id AND i.id=NEW.item_id AND i.quantity_milli < coalesce((SELECT sum(a.quantity_milli) FROM sa_owned_inventory_assignments a WHERE a.organization_id=i.organization_id AND a.item_id=i.id AND a.returned_at IS NULL),0)) THEN RAISE(ABORT,'inventory_assigned_quantity') END;
END;
CREATE TABLE sa_owned_inventory_fuel (
 organization_id TEXT NOT NULL,
 id TEXT NOT NULL,
 vehicle_id TEXT NOT NULL,
 vehicle_kind TEXT NOT NULL DEFAULT 'vehicle' CHECK(vehicle_kind='vehicle'),
 actor_id TEXT NOT NULL,
 filled_on TEXT NOT NULL,
 liters_milli INTEGER NOT NULL CHECK(liters_milli BETWEEN 1 AND 1000000000),
 cents INTEGER NOT NULL CHECK(cents BETWEEN 0 AND 1000000000),
 odometer INTEGER CHECK(odometer BETWEEN 0 AND 99999999),
 station TEXT NOT NULL DEFAULT '',
 note TEXT NOT NULL DEFAULT '',
 created_at TEXT NOT NULL,
 deleted_at TEXT,
 PRIMARY KEY(organization_id,id),
 FOREIGN KEY(organization_id,vehicle_id,vehicle_kind) REFERENCES sa_owned_inventory_items(organization_id,id,kind)
);
CREATE INDEX sa_owned_inventory_fuel_vehicle ON sa_owned_inventory_fuel(organization_id,vehicle_id,filled_on,id);
CREATE TABLE sa_owned_inventory_assignments (
 organization_id TEXT NOT NULL,
 id TEXT NOT NULL,
 item_id TEXT NOT NULL,
 item_kind TEXT NOT NULL DEFAULT 'tool' CHECK(item_kind='tool'),
 person_id TEXT NOT NULL,
 person_name TEXT NOT NULL,
 quantity_milli INTEGER NOT NULL CHECK(quantity_milli>0),
 assigned_at TEXT NOT NULL,
 returned_at TEXT,
 note TEXT NOT NULL DEFAULT '',
 PRIMARY KEY(organization_id,id),
 FOREIGN KEY(organization_id,item_id,item_kind) REFERENCES sa_owned_inventory_items(organization_id,id,kind)
);
CREATE INDEX sa_owned_inventory_assignment_item ON sa_owned_inventory_assignments(organization_id,item_id,returned_at);
CREATE TABLE sa_owned_inventory_media (
 organization_id TEXT NOT NULL,
 id TEXT NOT NULL,
 item_id TEXT NOT NULL,
 purpose TEXT NOT NULL CHECK(purpose IN('photo','document','fuel_receipt')),
 fuel_id TEXT,
 description TEXT NOT NULL DEFAULT '',
 mime_type TEXT NOT NULL,
 bytes INTEGER NOT NULL CHECK(bytes>0),
 thumb_bytes INTEGER NOT NULL DEFAULT 0 CHECK(thumb_bytes>=0),
 width INTEGER,
 height INTEGER,
 full_sha256 TEXT NOT NULL CHECK(length(full_sha256)=64),
 thumb_sha256 TEXT,
 state TEXT NOT NULL CHECK(state IN('pending','active','trash','purge_pending')),
 is_cover INTEGER NOT NULL DEFAULT 0 CHECK(is_cover IN(0,1)),
 created_at TEXT NOT NULL,
 trashed_at TEXT,
 PRIMARY KEY(organization_id,id),
 FOREIGN KEY(organization_id,item_id) REFERENCES sa_owned_inventory_items(organization_id,id),
 FOREIGN KEY(organization_id,fuel_id) REFERENCES sa_owned_inventory_fuel(organization_id,id),
 CHECK((purpose='fuel_receipt')=(fuel_id IS NOT NULL)),
 CHECK(is_cover=0 OR (purpose='photo' AND state='active'))
);
CREATE UNIQUE INDEX sa_owned_inventory_media_cover ON sa_owned_inventory_media(organization_id,item_id) WHERE is_cover=1;
CREATE INDEX sa_owned_inventory_media_item ON sa_owned_inventory_media(organization_id,item_id,state,created_at,id);
CREATE TABLE sa_owned_inventory_reminders (
 organization_id TEXT NOT NULL,
 id TEXT NOT NULL,
 item_id TEXT NOT NULL,
 owner_id TEXT NOT NULL,
 kind TEXT NOT NULL CHECK(kind IN('inspection','insurance','oil','expiry','maintenance','low_stock','custom')),
 days_before INTEGER CHECK(days_before IN(7,14,30)),
 due_at TEXT,
 target_date TEXT,
 threshold_milli INTEGER CHECK(threshold_milli>=0),
 push INTEGER NOT NULL CHECK(push IN(0,1)),
 email INTEGER NOT NULL CHECK(email IN(0,1)),
 enabled INTEGER NOT NULL CHECK(enabled IN(0,1)),
 revision INTEGER NOT NULL CHECK(revision>=1),
 created_at TEXT NOT NULL,
 PRIMARY KEY(organization_id,id),
 FOREIGN KEY(organization_id,item_id) REFERENCES sa_owned_inventory_items(organization_id,id),
 CHECK(push=1 AND email=0),
 CHECK((kind='low_stock' AND threshold_milli IS NOT NULL AND days_before IS NULL AND due_at IS NULL) OR (kind<>'low_stock' AND threshold_milli IS NULL AND due_at IS NOT NULL AND days_before IS NOT NULL))
);
CREATE UNIQUE INDEX sa_owned_inventory_reminder_unique ON sa_owned_inventory_reminders(organization_id,item_id,owner_id,kind,coalesce(days_before,0)) WHERE enabled=1;
CREATE TRIGGER sa_owned_inventory_rearm_low_stock AFTER UPDATE OF quantity_milli ON sa_owned_inventory_items
 WHEN NEW.quantity_milli>OLD.quantity_milli BEGIN
 UPDATE sa_owned_inventory_reminders SET revision=revision+1 WHERE organization_id=NEW.organization_id AND item_id=NEW.id AND kind='low_stock' AND enabled=1 AND OLD.quantity_milli<=threshold_milli AND NEW.quantity_milli>threshold_milli;
END;
CREATE INDEX sa_owned_inventory_reminder_due ON sa_owned_inventory_reminders(enabled,due_at,organization_id);
CREATE TABLE sa_owned_inventory_deliveries (
 organization_id TEXT NOT NULL,
 reminder_id TEXT NOT NULL,
 revision INTEGER NOT NULL,
 cycle TEXT NOT NULL,
 channel TEXT NOT NULL CHECK(channel IN('push','email')),
 destination_id TEXT NOT NULL,
 state TEXT NOT NULL CHECK(state IN('claimed','accepted','failed')),
 claimed_at TEXT NOT NULL,
 settled_at TEXT,
 PRIMARY KEY(organization_id,reminder_id,revision,cycle,channel,destination_id),
 FOREIGN KEY(organization_id,reminder_id) REFERENCES sa_owned_inventory_reminders(organization_id,id)
);
INSERT INTO sa_owned_inventory_schema(version) VALUES(1);

CREATE TABLE sa_private_vehicle_grants (
 organization_id TEXT NOT NULL,
 user_id TEXT NOT NULL,
 allowed INTEGER NOT NULL CHECK(allowed IN(0,1)),
 updated_by TEXT NOT NULL,
 updated_at TEXT NOT NULL,
 PRIMARY KEY(organization_id,user_id),
 FOREIGN KEY(organization_id,user_id) REFERENCES sa_memberships(organization_id,user_id)
);
CREATE TABLE sa_private_vehicle_directory (
 organization_id TEXT NOT NULL,
 vehicle_id TEXT NOT NULL,
 owner_id TEXT NOT NULL,
 is_private INTEGER NOT NULL CHECK(is_private IN(0,1)),
 change_token TEXT NOT NULL,
 PRIMARY KEY(organization_id,vehicle_id),
 UNIQUE(owner_id,vehicle_id),
 FOREIGN KEY(organization_id,owner_id) REFERENCES sa_memberships(organization_id,user_id),
 FOREIGN KEY(owner_id,vehicle_id) REFERENCES sa_owned_inventory_items(organization_id,id) ON DELETE CASCADE
);
CREATE INDEX sa_private_vehicle_owner ON sa_private_vehicle_directory(organization_id,owner_id,is_private);
