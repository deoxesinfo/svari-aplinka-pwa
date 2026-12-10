-- Additive candidate. Existing role templates and account permissions remain unchanged.
CREATE TABLE sa_named_access_templates (
 organization_id TEXT NOT NULL,
 id TEXT NOT NULL,
 name TEXT NOT NULL CHECK(length(trim(name)) BETWEEN 1 AND 80),
 name_key TEXT NOT NULL CHECK(length(name_key) BETWEEN 1 AND 160),
 role TEXT NOT NULL CHECK(role IN ('worker','manager')),
 permissions_json TEXT NOT NULL CHECK(json_valid(permissions_json)),
 route_permissions_json TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(route_permissions_json)),
 revision TEXT NOT NULL,
 updated_at TEXT NOT NULL,
 updated_by TEXT NOT NULL,
 PRIMARY KEY(organization_id,id),
 UNIQUE(organization_id,name_key),
 FOREIGN KEY(organization_id) REFERENCES sa_organizations(id),
 FOREIGN KEY(organization_id,updated_by) REFERENCES sa_memberships(organization_id,user_id)
);
-- Fine-grained subroute ACL; never replace or rebuild the existing module ACL.
CREATE TABLE sa_user_route_permissions (
 organization_id TEXT NOT NULL,
 user_id TEXT NOT NULL,
 route_key TEXT NOT NULL CHECK(route_key IN ('tabelis')),
 access TEXT NOT NULL CHECK(access IN ('none','view','edit')),
 updated_at TEXT NOT NULL,
 PRIMARY KEY(organization_id,user_id,route_key),
 FOREIGN KEY(organization_id,user_id) REFERENCES sa_memberships(organization_id,user_id)
);
-- Existing health/bootstrap schema markers deliberately unchanged (same pattern as migration 0020).
