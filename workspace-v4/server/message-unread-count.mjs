// Keep the actor CTE and existing visibility predicates; never count other accounts.
export function unreadMessageCountSql(actor,view,edit,due,senderHidden){
 const base=" FROM actor a JOIN sa_staff_message_receipts r ON r.organization_id=a.organizationId JOIN sa_staff_messages m ON m.organization_id=r.organization_id AND m.id=r.message_id ";
 const common=" AND m.deleted_at IS NULL AND "+due;
 const incoming="SELECT r.id AS id,'gauti' AS tab"+base+"WHERE r.recipient_id=a.userId AND "+view+common+" AND r.hidden_at IS NULL AND r.read_at IS NULL";
 const replies="SELECT t.id AS id,CASE WHEN t.side='sender' THEN 'gauti' ELSE 'issiusti' END AS tab"+base+"JOIN sa_message_thread_replies t ON t.organization_id=r.organization_id AND t.message_id=r.message_id AND t.receipt_id=r.id WHERE "+view+common+" AND t.read_at IS NULL AND ((r.recipient_id=a.userId AND r.hidden_at IS NULL AND t.side='sender') OR ("+edit+" AND m.sender_id=a.userId AND NOT "+senderHidden+" AND t.side='recipient'))";
 const archived="SELECT json_extract(j.value,'$.id') AS id,'issiusti' AS tab FROM actor a JOIN sa_staff_messages m ON m.organization_id=a.organizationId AND m.sender_id=a.userId JOIN sa_staff_message_purge_audit r ON r.organization_id=m.organization_id AND r.message_id=m.id JOIN json_each(r.retained_thread_json) j WHERE "+edit+common+" AND NOT "+senderHidden+" AND json_extract(j.value,'$.side')='recipient' AND json_extract(j.value,'$.read_at') IS NULL";
 return actor+"SELECT count(*) AS count,coalesce(sum(tab='gauti'),0) AS incoming,coalesce(sum(tab='issiusti'),0) AS sent FROM ("+incoming+" UNION ALL "+replies+" UNION ALL "+archived+")";
}
