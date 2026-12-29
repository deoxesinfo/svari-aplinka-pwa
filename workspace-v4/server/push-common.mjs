import {inventoryAnyReminderEditSQL} from "./route-permissions.mjs";
import {validPushKey} from "./ad-reminder-contract.mjs";
// Category gates never broaden the existing recipient/device permission predicates.
export const categoryGate=key=>{if(!["jobs","tasks","reminders","messages","cars","quality","updates"].includes(key))throw Error("PUSH_CATEGORY_INVALID");return preferenceGate("'"+key+"'")};
export const preferenceGate=categorySQL=> "COALESCE((SELECT json_extract(l.details_json,'$.value') FROM sa_activity_log l WHERE l.organization_id=p.organization_id AND l.actor_id=p.user_id AND l.subject_type='push_preference' AND l.subject_id='enabled' AND l.action='push.preference' ORDER BY l.created_at DESC,l.id DESC LIMIT 1),1)<>0 AND COALESCE((SELECT json_extract(l.details_json,'$.value') FROM sa_activity_log l WHERE l.organization_id=p.organization_id AND l.actor_id=p.user_id AND l.subject_type='push_preference' AND l.subject_id=("+categorySQL+") AND l.action='push.preference' ORDER BY l.created_at DESC,l.id DESC LIMIT 1),1)<>0";
export const PUSH_PREFIX="sa-device:durable:";
export const pushConfig=e=>e?.SA_PUSH_ENABLED==="true"&&validPushKey(e.SA_PUSH_VAPID_PUBLIC_KEY)&&typeof e.SA_PUSH_VAPID_PRIVATE_JWK==="string"&&e.SA_PUSH_VAPID_PRIVATE_JWK.length>0&&typeof e.SA_PUSH_VAPID_SUBJECT==="string"&&e.SA_PUSH_VAPID_SUBJECT.length>0?{publicKey:e.SA_PUSH_VAPID_PUBLIC_KEY,privateJwk:e.SA_PUSH_VAPID_PRIVATE_JWK,subject:e.SA_PUSH_VAPID_SUBJECT}:null;
// Device delivery survives passive session expiry only. Explicit revocation and all current account, personnel and permission guards remain mandatory.
export const DEVICE_OWNER="p.revoked_at IS NULL AND EXISTS(SELECT 1 FROM sa_sessions s JOIN sa_users u ON u.id=s.user_id JOIN sa_memberships m ON m.user_id=u.id JOIN sa_account_directory d ON d.organization_id=m.organization_id AND d.user_id=u.id WHERE (p.id='sa-device:'||s.id OR p.id='sa-device:durable:'||s.id) AND s.user_id=p.user_id AND m.organization_id=p.organization_id AND m.active=1 AND m.role IN ('admin','worker','manager') AND s.revoked_at IS NULL AND u.suspended_at IS NULL AND u.deleted_at IS NULL AND d.suspended_at IS NULL AND d.deleted_at IS NULL AND (d.activation_required=0 OR d.activation_completed_at IS NOT NULL) AND (SELECT count(*) FROM sa_memberships x WHERE x.user_id=p.user_id)=1 AND (m.role='admin' OR (EXISTS(SELECT 1 FROM sa_user_permissions perm WHERE perm.organization_id=m.organization_id AND perm.user_id=m.user_id AND perm.module='messages' AND perm.access IN ('view','edit')) AND EXISTS(SELECT 1 FROM sa_person_accounts pa JOIN sa_people person ON person.organization_id=pa.organization_id AND person.id=pa.person_id WHERE pa.organization_id=m.organization_id AND pa.user_id=m.user_id AND person.deleted_at IS NULL AND person.status IN ('aktyvus','atostogos') AND json_extract(person.data_json,'$.role')=CASE m.role WHEN 'worker' THEN 'darbuotojas' WHEN 'manager' THEN 'vadybininkas' END))))";
// Legacy subscriptions keep their original expiry until the same authenticated browser renews opt-in.
export const ACTIVE_PUSH=DEVICE_OWNER.replace("(p.id='sa-device:'||s.id OR p.id='sa-device:durable:'||s.id)","((p.id='sa-device:'||s.id AND s.expires_at>strftime('%Y-%m-%dT%H:%M:%fZ','now')) OR p.id='sa-device:durable:'||s.id)");
export const ADMIN_PUSH=ACTIVE_PUSH+" AND EXISTS(SELECT 1 FROM sa_memberships a WHERE a.organization_id=p.organization_id AND a.user_id=p.user_id AND a.role='admin' AND a.active=1)";

// Inventory opt-in does not grant message delivery rights.
const messageGrant="EXISTS(SELECT 1 FROM sa_user_permissions perm WHERE perm.organization_id=m.organization_id AND perm.user_id=m.user_id AND perm.module='messages' AND perm.access IN ('view','edit'))";
const privateGrant="EXISTS(SELECT 1 FROM sa_private_vehicle_grants vg WHERE vg.organization_id=m.organization_id AND vg.user_id=m.user_id AND vg.allowed=1)";
export const PRIVATE_DEVICE_OWNER=DEVICE_OWNER.replace(messageGrant,"("+messageGrant+" OR "+privateGrant+")");
export const PRIVATE_ACTIVE_PUSH=ACTIVE_PUSH.replace(messageGrant,"("+messageGrant+" OR "+privateGrant+")");

// Only the inventory scheduler and the device opt-in endpoint use these broader device predicates.
const withCompanyInventory=sql=>sql.replace(messageGrant,"("+messageGrant+" OR "+inventoryAnyReminderEditSQL("m.organization_id","m.user_id")+")");
export const COMPANY_ACTIVE_PUSH=withCompanyInventory(ACTIVE_PUSH);
export const inventoryDeviceOwner=privateReady=>withCompanyInventory(privateReady?PRIVATE_DEVICE_OWNER:DEVICE_OWNER);
export const inventoryActivePush=privateReady=>withCompanyInventory(privateReady?PRIVATE_ACTIVE_PUSH:ACTIVE_PUSH);
