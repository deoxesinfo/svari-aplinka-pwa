import {isQuickKind} from "../src/lib/quick-replies.mjs";
export function quickAnswerSql(actor,view,due,id,kind,answer,time){
 if(!isQuickKind(kind)||!["yes","no"].includes(answer))throw Error("QUICK_ANSWER_INVALID");
 // The authenticated recipient owns this receipt; the server checks semantic
 // mode, visibility, due time, and immutable single response before writing.
 const sql=actor+"UPDATE sa_staff_message_receipts AS r SET read_at=coalesce(read_at,?),response=?,responded_at=? WHERE r.id=? AND r.hidden_at IS NULL AND r.response IS NULL AND EXISTS(SELECT 1 FROM actor a WHERE a.organizationId=r.organization_id AND a.userId=r.recipient_id AND "+view+") AND EXISTS(SELECT 1 FROM sa_staff_messages m WHERE m.organization_id=r.organization_id AND m.id=r.message_id AND m.deleted_at IS NULL AND "+due+" AND m.kind='response' AND m.response_mode=?) RETURNING id";
 return {sql,args:[time,answer==="yes"?"sutinku":"nesutinku",time,id,kind]};
}
