export const QUICK_REPLY_COLUMN="(SELECT count(*) FROM pragma_table_info('sa_staff_messages') WHERE name='response_mode')";
export const QUICK_REPLY_SCHEMA=QUICK_REPLY_COLUMN+"=1 AND (SELECT count(*) FROM pragma_table_info('sa_staff_messages') WHERE name='response_mode' AND upper(type)='TEXT' AND \"notnull\"=1 AND dflt_value=quote('agreement'))=1 AND (SELECT count(*) FROM sqlite_master WHERE type='trigger' AND name='sa_quick_answer_sender_gc' AND tbl_name='sa_message_sender_hidden')=1";
export async function quickReplyReady(db){
 const r=await db.prepare("SELECT (SELECT count(*) FROM sa_schema_versions WHERE version='0014') AS marker,("+QUICK_REPLY_SCHEMA+") AS valid,"+QUICK_REPLY_COLUMN+" AS present,(SELECT count(*) FROM sqlite_master WHERE name=\x27sa_quick_answer_sender_gc\x27) AS gc").first();
 if(r?.marker===0&&r.present===0&&r.gc===0)return false;
 if(r?.marker===1&&r.valid===1)return true;
 throw Error("QUICK_REPLY_SCHEMA_UNCONFIRMED");
}
