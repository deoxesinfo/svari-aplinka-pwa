import {inventoryId,inventoryPhotoKey} from "./inventory-contract.mjs";
// All dependent rows are scoped to the exact archived item and authenticated organization.
// The JSON marker survives uncertain R2 operations; restore is blocked until purge finishes.
// Pending uploads are intentionally not purged while an upload might still write objects.
export async function purgeArchivedInventory({db,org,auth,guard,id,revision,media,authorize}){
 const fail=(status,code)=>({ok:false,status,code});
 const target="organization_id=? AND id=? AND revision=? AND archived_at IS NOT NULL AND (json_type(details_json,\'$._trashAt\')=\'text\' OR json_extract(details_json,\'$._archivePurgePending\')=1) AND "+guard;
 const args=[org,id,revision,...auth];
 const scoped=(sql,bind)=>db.prepare(sql).bind(...bind);
 const row=await scoped("SELECT id FROM sa_inventory_items WHERE "+target,args).first();
 if(!row)return fail(409,"INVENTORY_CONFLICT");
 const related=await scoped("SELECT id,item_id,state FROM sa_inventory_media WHERE organization_id=? AND item_id=? AND "+guard+" LIMIT 501",[org,id,...auth]).all();
 if(related.success!==true||!Array.isArray(related.results)||related.results.length>500||related.results.some(x=>x.item_id!==id||!inventoryId(x.id)))return fail(503,"INVENTORY_PURGE_UNCONFIRMED");
 if(related.results.some(x=>x.state==="pending"))return fail(409,"INVENTORY_UPLOAD_PENDING");
 if(related.results.length&&(!media||!["test","production"].includes(media.mode)||typeof media.bucket?.delete!=="function"||typeof media.bucket?.list!=="function"))return fail(503,"INVENTORY_PURGE_MEDIA_DISABLED");
 const allowed=target+" AND NOT EXISTS(SELECT 1 FROM sa_inventory_media x WHERE x.organization_id=sa_inventory_items.organization_id AND x.item_id=sa_inventory_items.id AND x.state='pending') AND NOT EXISTS(SELECT 1 FROM sa_inventory_assignments x WHERE x.organization_id=sa_inventory_items.organization_id AND x.item_id=sa_inventory_items.id AND x.returned_at IS NULL)";
 const locked=target+" AND json_extract(details_json,'$._archivePurgePending')=1";
 const exists="EXISTS(SELECT 1 FROM sa_inventory_items WHERE "+locked+")";
 // Both statements commit together. No new media reservations are possible after archive.
 const claim=await db.batch([
  scoped("UPDATE sa_inventory_items SET status='inactive',details_json=json_set(details_json,'$._archivePurgePending',1) WHERE "+allowed+" RETURNING id",args),
  scoped("UPDATE sa_inventory_media SET state='purge_pending',is_cover=0 WHERE organization_id=? AND item_id=? AND state<>'pending' AND "+exists,[org,id,...args])
 ]);
 if(claim.some(x=>x.success!==true)||claim[0].results?.[0]?.id!==id)return fail(409,"INVENTORY_CONFLICT");
 const current=await scoped("SELECT id,item_id,state FROM sa_inventory_media WHERE organization_id=? AND item_id=? AND "+exists+" LIMIT 501",[org,id,...args]).all();
 if(current.success!==true||!Array.isArray(current.results)||current.results.length>500||current.results.some(x=>x.item_id!==id||x.state!=="purge_pending"||!inventoryId(x.id)))return fail(503,"INVENTORY_PURGE_UNCONFIRMED");
 if(current.results.length&&(!media||typeof media.bucket?.delete!=="function"||typeof media.bucket?.list!=="function"))return fail(503,"INVENTORY_PURGE_MEDIA_DISABLED");
 if(current.results.length){
  if(!await authorize())return fail(403,"INVENTORY_ACCESS_DENIED");
  const keys=current.results.flatMap(photo=>["full","thumb"].map(variant=>inventoryPhotoKey(media.mode,org,id,photo.id,variant)));
  const prefix=keys[0].split("/").slice(0,4).join("/")+"/";
  // R2 supports a strongly consistent bulk deletion of at most 1000 keys.
  // Never delete arbitrary listed keys: use only exact authorized D1 media IDs.
  await media.bucket.delete(keys);
  const remaining=await media.bucket.list({prefix,limit:1});
  if(!Array.isArray(remaining?.objects)||remaining.objects.length!==0||remaining.truncated!==false)return fail(503,"INVENTORY_PURGE_UNCONFIRMED");
 }
 if(!await authorize())return fail(403,"INVENTORY_ACCESS_DENIED");
 const dep=(table,column,extra="")=>scoped("DELETE FROM "+table+" WHERE organization_id=? AND "+column+"=? "+extra+" AND "+exists,[org,id,...args]);
 // D1 batch is transactional; delete children before their foreign-key parents.
 const done=await db.batch([
  dep("sa_inventory_media","item_id","AND state='purge_pending'"),
  scoped("DELETE FROM sa_inventory_deliveries WHERE organization_id=? AND reminder_id IN(SELECT id FROM sa_inventory_reminders WHERE organization_id=? AND item_id=?) AND "+exists,[org,org,id,...args]),
  dep("sa_inventory_reminders","item_id"),
  dep("sa_inventory_fuel","vehicle_id"),
  dep("sa_inventory_movements","item_id"),
  dep("sa_inventory_assignments","item_id","AND returned_at IS NOT NULL"),
  scoped("DELETE FROM sa_inventory_items WHERE "+locked+" RETURNING id",args)
 ]);
 if(done.some(x=>x.success!==true)||done.at(-1)?.results?.[0]?.id!==id)return fail(409,"INVENTORY_CONFLICT");
 return {ok:true};
}
