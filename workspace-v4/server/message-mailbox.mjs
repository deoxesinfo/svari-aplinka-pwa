// Fixed, authenticated actor CTE and permission predicates are supplied by messages.ts only.
export const senderHidden="EXISTS(SELECT 1 FROM sa_message_sender_hidden h WHERE h.organization_id=m.organization_id AND h.message_id=m.id AND h.sender_id=m.sender_id)";
export const senderPurged="EXISTS(SELECT 1 FROM sa_message_sender_hidden h WHERE h.organization_id=m.organization_id AND h.message_id=m.id AND h.sender_id=m.sender_id AND h.purged_at IS NOT NULL)";
export const senderTrash="EXISTS(SELECT 1 FROM sa_message_sender_hidden h WHERE h.organization_id=m.organization_id AND h.message_id=m.id AND h.sender_id=m.sender_id AND h.purged_at IS NULL)";
export function senderMailboxSql(actor,edit,due,action,ids,time){
 if(!["hide_sent","restore_sent","purge_sent"].includes(action))throw Error("MAILBOX_ACTION_INVALID");
 const state=action==="hide_sent"?"NOT "+senderPurged:senderTrash;
 const prefix=actor+", targets AS MATERIALIZED (SELECT m.organization_id,m.id,m.sender_id FROM actor a JOIN sa_staff_messages m ON m.organization_id=a.organizationId AND m.sender_id=a.userId WHERE "+edit+" AND m.deleted_at IS NULL AND "+due+" AND m.id IN (SELECT value FROM json_each(?)) AND "+state+") ";
 const guard="EXISTS(SELECT 1 FROM targets t WHERE t.organization_id=sa_message_sender_hidden.organization_id AND t.id=sa_message_sender_hidden.message_id AND t.sender_id=sa_message_sender_hidden.sender_id) AND (SELECT count(*) FROM targets)=? AND purged_at IS NULL";
 if(action==="hide_sent")return {sql:prefix+"INSERT OR IGNORE INTO sa_message_sender_hidden(organization_id,message_id,sender_id,hidden_at) SELECT organization_id,id,sender_id,? FROM targets WHERE (SELECT count(*) FROM targets)=?",args:[JSON.stringify(ids),time,ids.length]};
 if(action==="restore_sent")return {sql:prefix+"DELETE FROM sa_message_sender_hidden WHERE "+guard,args:[JSON.stringify(ids),ids.length]};
 return {sql:prefix+"UPDATE sa_message_sender_hidden SET purged_at=? WHERE "+guard,args:[JSON.stringify(ids),time,ids.length]};
}
export function archivedReadSql(actor,edit,due,id,ids,time){
 const prefix=actor+", targets AS MATERIALIZED (SELECT r.id FROM actor a JOIN sa_staff_messages m ON m.organization_id=a.organizationId AND m.sender_id=a.userId JOIN sa_staff_message_purge_audit r ON r.organization_id=m.organization_id AND r.message_id=m.id WHERE r.id=? AND "+edit+" AND m.deleted_at IS NULL AND "+due+" AND NOT "+senderHidden+") ";
 const matches="json_extract(j.value,'$.side')='recipient' AND json_extract(j.value,'$.id') IN (SELECT value FROM json_each(?))";
 return {sql:prefix+"UPDATE sa_staff_message_purge_audit AS r SET retained_thread_json=(SELECT json_group_array(json(CASE WHEN "+matches+" THEN json_set(j.value,'$.read_at',coalesce(json_extract(j.value,'$.read_at'),?)) ELSE j.value END)) FROM json_each(r.retained_thread_json) j) WHERE r.id IN (SELECT id FROM targets) AND (SELECT count(*) FROM json_each(r.retained_thread_json) j WHERE "+matches+")=?",args:[id,JSON.stringify(ids),time,JSON.stringify(ids),ids.length]};
}
