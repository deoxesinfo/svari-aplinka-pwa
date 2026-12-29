import {inventoryReminderKindEditSQL} from "./route-permissions.mjs";
import {ADMIN_PUSH,PRIVATE_ACTIVE_PUSH,COMPANY_ACTIVE_PUSH,preferenceGate} from "./push-common.mjs";
import {vehicleSchemaReady,ownedDB,grantExists} from "./private-vehicles.mjs";
import {sendPush} from "./web-push.mjs";
import {reminderMatches} from "./inventory-reminder-contract.mjs";
import {inventoryMarkerReady,inventoryDeliverySchemaGuard} from "./inventory-scheduler-readiness.mjs";
// The existing worker calls the Pages tick. No separate cron or new credentials.
// Date target must still match current record; stock cycles rearm only on crossing above the threshold.
const legacyGate="("+ADMIN_PUSH+" OR ("+COMPANY_ACTIVE_PUSH+" AND "+inventoryReminderKindEditSQL("p.organization_id","p.user_id","i.kind")+")) AND "+preferenceGate("CASE WHEN i.kind='vehicle' THEN 'cars' ELSE 'reminders' END");
const candidate="SELECT r.*,i.kind AS item_kind,i.details_json,i.archived_at,i.status,i.quantity_milli,p.id AS subscription_id,p.endpoint,p.p256dh,p.auth_secret AS auth FROM sa_inventory_reminders r JOIN sa_inventory_items i ON i.organization_id=r.organization_id AND i.id=r.item_id JOIN sa_push_subscriptions p ON p.organization_id=r.organization_id AND p.user_id=r.owner_id WHERE r.enabled=1 AND r.push=1 AND i.archived_at IS NULL AND i.status<>'inactive' AND ((r.kind='low_stock' AND i.quantity_milli<=r.threshold_milli) OR (r.kind<>'low_stock' AND r.due_at<=? AND (r.kind='custom' OR json_extract(i.details_json,CASE r.kind WHEN 'oil' THEN '$.oilDate' ELSE '$.'||r.kind END)=r.target_date))) AND "+legacyGate+" AND NOT EXISTS(SELECT 1 FROM sa_inventory_deliveries d WHERE d.organization_id=r.organization_id AND d.reminder_id=r.id AND d.revision=r.revision AND d.cycle='1' AND d.channel='push' AND d.destination_id=p.id)";
export async function runInventoryPush(db,config,now=Date.now(),send=sendPush){
 if(!await inventoryMarkerReady(db))return {enabled:false};
 const schemaGuard=inventoryDeliverySchemaGuard(db);
 const legacy=await runScope(db,config,now,send,false,schemaGuard);if(!legacy.enabled||!await vehicleSchemaReady(db))return legacy;
 const owned=await runScope(ownedDB(db),config,now,send,true,schemaGuard);
 if(!owned.enabled)return {enabled:false};
 return {enabled:true,claimed:legacy.claimed+owned.claimed,accepted:legacy.accepted+owned.accepted};
}
const ownedJoin="JOIN sa_private_vehicle_directory v ON v.owner_id=i.organization_id AND v.vehicle_id=i.id JOIN sa_push_subscriptions p ON p.organization_id=v.organization_id AND p.user_id=r.owner_id";
const ownedGate="r.owner_id=v.owner_id AND "+grantExists("v.organization_id","v.owner_id")+" AND "+PRIVATE_ACTIVE_PUSH+" AND "+preferenceGate("'cars'");
async function runScope(db,config,now,send,owned,schemaGuard){
 const scopeSql=sql=>owned?sql.replace("JOIN sa_push_subscriptions p ON p.organization_id=r.organization_id AND p.user_id=r.owner_id",ownedJoin).replace(legacyGate,ownedGate):sql;
 const stamp=new Date(now).toISOString(),q=await db.prepare(scopeSql(candidate)+" ORDER BY r.created_at,r.id,p.id LIMIT 2").bind(stamp).all();if(q.success!==true||!Array.isArray(q.results))throw Error("INVENTORY_PUSH_READ");
 // Read-only candidate lookup first. A schema table check is still mandatory
 // before every nonempty tick can claim or send anything (shared across scopes).
 if(q.results.length&&!await schemaGuard())return {enabled:false,claimed:0,accepted:0};
 let claimed=0,accepted=0;
 for(const row of q.results){
  const scoped=scopeSql(candidate)+" AND r.organization_id=? AND r.id=? AND r.revision=? AND p.id=?";
  const args=[stamp,row.organization_id,row.id,row.revision,row.subscription_id];
  const claim=await db.prepare("INSERT OR IGNORE INTO sa_inventory_deliveries(organization_id,reminder_id,revision,cycle,channel,destination_id,state,claimed_at) SELECT x.organization_id,x.id,x.revision,'1','push',x.subscription_id,'claimed',? FROM ("+scoped+") x").bind(stamp,...args).run();
  if(claim.success!==true)throw Error("INVENTORY_PUSH_CLAIM");if(claim.meta?.changes!==1)continue;claimed++;
  // Recheck target and active owner/device immediately before dispatch; claimed delivery cannot be retried.
  const current=await db.prepare(scopeSql("SELECT r.*,i.kind AS item_kind,i.details_json,i.archived_at,i.status,i.quantity_milli,p.id AS subscription_id,p.endpoint,p.p256dh,p.auth_secret AS auth FROM sa_inventory_reminders r JOIN sa_inventory_items i ON i.organization_id=r.organization_id AND i.id=r.item_id JOIN sa_push_subscriptions p ON p.organization_id=r.organization_id AND p.user_id=r.owner_id WHERE r.organization_id=? AND r.id=? AND r.revision=? AND p.id=? AND r.enabled=1 AND r.push=1 AND "+legacyGate)).bind(row.organization_id,row.id,row.revision,row.subscription_id).first();
  let result={accepted:false};try{if(current&&reminderMatches({...current,kind:current.item_kind},current.kind,current.target_date)&&(current.kind==="low_stock"?current.quantity_milli<=current.threshold_milli:current.due_at<=stamp))result=await send(current,{kind:"inventory-reminder",eventId:row.id,itemId:row.item_id,itemKind:row.item_kind,reminderKind:row.kind,revision:row.revision},config);}catch{}
  const saved=await db.prepare("UPDATE sa_inventory_deliveries SET state=?,settled_at=? WHERE organization_id=? AND reminder_id=? AND revision=? AND cycle='1' AND channel='push' AND destination_id=? AND state='claimed'").bind(result.accepted?"accepted":"failed",new Date().toISOString(),row.organization_id,row.id,row.revision,row.subscription_id).run();if(saved.success!==true||saved.meta?.changes!==1)throw Error("INVENTORY_PUSH_RESULT");if(result.accepted)accepted++;
 }
 return {enabled:true,claimed,accepted};
}
