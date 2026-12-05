// Only exact reviewed schema generations; never adopt existing account data.
import {RELEASE_NOTICE_OBJECTS,RELEASE_NOTICE_SCHEMA} from "./release-notice-schema.mjs";
import {QUICK_REPLY_SCHEMA,quickReplyReady} from "./quick-reply-schema.mjs";
const VERSIONS7="(SELECT count(*) FROM sa_schema_versions)=7 AND (SELECT count(*) FROM sa_schema_versions WHERE version IN ('0001','0002','0003','0004','0005','0006','0007'))=7";
const VERSIONS8="(SELECT count(*) FROM sa_schema_versions)=8 AND (SELECT count(*) FROM sa_schema_versions WHERE version IN ('0001','0002','0003','0004','0005','0006','0007','0008'))=8";
const VERSIONS9="(SELECT count(*) FROM sa_schema_versions)=9 AND (SELECT count(*) FROM sa_schema_versions WHERE version IN ('0001','0002','0003','0004','0005','0006','0007','0008','0009'))=9";
const LEASE_EXPECTED="(SELECT count(*) FROM sqlite_master WHERE (type='table' AND name='sa_v4_media_write_leases' AND tbl_name='sa_v4_media_write_leases') OR (type='trigger' AND name='sa_v4_media_lease_scope' AND tbl_name='sa_v4_media_write_leases'))";
const EMPTY_ACCOUNTS="NOT EXISTS(SELECT 1 FROM sa_organizations) AND NOT EXISTS(SELECT 1 FROM sa_users) AND NOT EXISTS(SELECT 1 FROM sa_memberships) AND NOT EXISTS(SELECT 1 FROM sa_sessions) AND NOT EXISTS(SELECT 1 FROM sa_account_tokens) AND NOT EXISTS(SELECT 1 FROM sa_account_directory) AND NOT EXISTS(SELECT 1 FROM sa_account_lifecycle_events)";
const MEDIA_OBJECTS="(SELECT count(*) FROM sqlite_master WHERE name GLOB 'sa_v4_media_*' AND type IN ('table','index','trigger'))";
const MEDIA_EXPECTED="(SELECT count(*) FROM sqlite_master WHERE (type='table' AND name='sa_v4_media_uploads' AND tbl_name='sa_v4_media_uploads') OR (type='index' AND name IN ('sa_v4_media_job','sa_v4_media_pending') AND tbl_name='sa_v4_media_uploads') OR (type='trigger' AND name IN ('sa_v4_media_address_match','sa_v4_media_insert_pending','sa_v4_media_immutable','sa_v4_media_commit_guard') AND tbl_name='sa_v4_media_uploads') OR (type='trigger' AND name='sa_v4_media_job_move' AND tbl_name='sa_jobs'))";
export const EMPTY_BOOTSTRAP_7=VERSIONS7+" AND "+MEDIA_OBJECTS+"=0 AND "+EMPTY_ACCOUNTS;
export const EMPTY_BOOTSTRAP_8=VERSIONS8+" AND "+MEDIA_OBJECTS+"=8 AND "+MEDIA_EXPECTED+"=8 AND NOT EXISTS(SELECT 1 FROM sa_v4_media_uploads) AND "+EMPTY_ACCOUNTS;
export const EMPTY_BOOTSTRAP_9=VERSIONS9+" AND "+MEDIA_OBJECTS+"=10 AND "+MEDIA_EXPECTED+"=8 AND "+LEASE_EXPECTED+"=2 AND NOT EXISTS(SELECT 1 FROM sa_v4_media_uploads) AND NOT EXISTS(SELECT 1 FROM sa_v4_media_write_leases) AND "+EMPTY_ACCOUNTS;
const VERSIONS10="(SELECT count(*) FROM sa_schema_versions)=10 AND (SELECT count(*) FROM sa_schema_versions WHERE version IN ('0001','0002','0003','0004','0005','0006','0007','0008','0009','0010'))=10";
const AD_OBJECTS="(SELECT count(*) FROM sqlite_master WHERE name GLOB 'sa_ad_*' AND type IN ('table','index','trigger'))";
const AD_EXPECTED="(SELECT count(*) FROM sqlite_master WHERE (type='table' AND name IN ('sa_ad_reminders','sa_ad_reminder_events','sa_ad_push_deliveries')) OR (type='index' AND name IN ('sa_ad_reminders_due','sa_ad_reminder_events_owner')) OR (type='trigger' AND name='sa_ad_push_delivery_scope' AND tbl_name='sa_ad_push_deliveries'))";
export const EMPTY_BOOTSTRAP_10=EMPTY_BOOTSTRAP_9.replace(VERSIONS9,VERSIONS10)+" AND "+AD_OBJECTS+"=6 AND "+AD_EXPECTED+"=6 AND NOT EXISTS(SELECT 1 FROM sa_ad_reminders) AND NOT EXISTS(SELECT 1 FROM sa_ad_reminder_events) AND NOT EXISTS(SELECT 1 FROM sa_ad_push_deliveries)";
const VERSIONS11="(SELECT count(*) FROM sa_schema_versions)=11 AND (SELECT count(*) FROM sa_schema_versions WHERE version IN ('0001','0002','0003','0004','0005','0006','0007','0008','0009','0010','0011'))=11";
const NEW_OBJECTS="(SELECT count(*) FROM sqlite_master WHERE name IN ('sa_message_thread_replies','sa_message_thread_scope','sa_message_sender_hidden','sa_account_access_templates') AND type IN ('table','index','trigger'))";
const NEW_EXPECTED="(SELECT count(*) FROM sqlite_master WHERE (type='table' AND name IN ('sa_message_thread_replies','sa_message_sender_hidden','sa_account_access_templates') AND name=tbl_name) OR (type='trigger' AND name='sa_message_thread_scope' AND tbl_name='sa_message_thread_replies'))";
export const EMPTY_BOOTSTRAP_11=EMPTY_BOOTSTRAP_10.replace(VERSIONS10,VERSIONS11)+" AND "+NEW_OBJECTS+"=4 AND "+NEW_EXPECTED+"=4 AND NOT EXISTS(SELECT 1 FROM sa_message_thread_replies) AND NOT EXISTS(SELECT 1 FROM sa_message_sender_hidden) AND NOT EXISTS(SELECT 1 FROM sa_account_access_templates)";
const VERSIONS12="(SELECT count(*) FROM sa_schema_versions)=12 AND (SELECT count(*) FROM sa_schema_versions WHERE version IN ('0001','0002','0003','0004','0005','0006','0007','0008','0009','0010','0011','0012'))=12";
// A new empty install may bootstrap only with the complete reviewed mailbox schema.
export const MAILBOX_OBJECTS="(SELECT count(*) FROM sqlite_master WHERE name IN ('sa_message_purge_message','sa_mailbox_archive_receipt','sa_mailbox_message_gc','sa_mailbox_receipt_gc','sa_mailbox_sender_gc','sa_mailbox_sender_permanent'))";
export const MAILBOX_EXPECTED="(SELECT count(*) FROM sqlite_master WHERE (type='index' AND name='sa_message_purge_message' AND tbl_name='sa_staff_message_purge_audit') OR (type='trigger' AND name='sa_mailbox_archive_receipt' AND tbl_name='sa_staff_message_receipts') OR (type='trigger' AND name='sa_mailbox_message_gc' AND tbl_name='sa_staff_messages') OR (type='trigger' AND name='sa_mailbox_receipt_gc' AND tbl_name='sa_staff_message_receipts') OR (type='trigger' AND name='sa_mailbox_sender_gc' AND tbl_name='sa_message_sender_hidden') OR (type='trigger' AND name='sa_mailbox_sender_permanent' AND tbl_name='sa_message_sender_hidden'))";
export const MAILBOX_COLUMNS="((SELECT count(*) FROM pragma_table_info('sa_message_sender_hidden') WHERE name='purged_at' AND upper(type)='TEXT' AND \"notnull\"=0)+(SELECT count(*) FROM pragma_table_info('sa_staff_message_purge_audit') WHERE name IN ('retained_reply_text','retained_thread_json','retained_push_json') AND upper(type)='TEXT' AND \"notnull\"=0))";
export const MAILBOX_RAW_COLUMNS="((SELECT count(*) FROM pragma_table_info('sa_message_sender_hidden') WHERE name='purged_at')+(SELECT count(*) FROM pragma_table_info('sa_staff_message_purge_audit') WHERE name IN ('retained_reply_text','retained_thread_json','retained_push_json')))";
export const EMPTY_BOOTSTRAP_12=EMPTY_BOOTSTRAP_11.replace(VERSIONS11,VERSIONS12)+" AND "+MAILBOX_OBJECTS+"=6 AND "+MAILBOX_EXPECTED+"=6 AND "+MAILBOX_COLUMNS+"=4 AND NOT EXISTS(SELECT 1 FROM sa_staff_message_purge_audit)";
const VERSIONS13="(SELECT count(*) FROM sa_schema_versions)=13 AND (SELECT count(*) FROM sa_schema_versions WHERE version IN ('0001','0002','0003','0004','0005','0006','0007','0008','0009','0010','0011','0012','0013'))=13";
export const EMPTY_BOOTSTRAP_13=EMPTY_BOOTSTRAP_12.replace(VERSIONS12,VERSIONS13)+" AND "+RELEASE_NOTICE_SCHEMA+" AND NOT EXISTS(SELECT 1 FROM sa_release_notice_acknowledgements)";
const VERSIONS14=VERSIONS13.replace("=13 AND","=14 AND").replace("\x270013\x27))=13","\x270013\x27,\x270014\x27))=14");
export const EMPTY_BOOTSTRAP_14=EMPTY_BOOTSTRAP_13.replace(VERSIONS13,VERSIONS14)+" AND "+QUICK_REPLY_SCHEMA+" AND NOT EXISTS(SELECT 1 FROM sa_staff_messages)";
export async function emptyBootstrapPredicate(db){
 const mailbox=await db.prepare("SELECT "+MAILBOX_OBJECTS+" AS n, "+MAILBOX_EXPECTED+" AS expected, "+MAILBOX_RAW_COLUMNS+" AS rawColumns, "+MAILBOX_COLUMNS+" AS columns").first();
 const oldMailbox=mailbox?.n===0&&mailbox.expected===0&&mailbox.rawColumns===0&&mailbox.columns===0;
 const newMailbox=mailbox?.n===6&&mailbox.expected===6&&mailbox.rawColumns===4&&mailbox.columns===4;
 if(!oldMailbox&&!newMailbox)throw Error("BOOTSTRAP_SCHEMA_INCOMPLETE");
 const newer=await db.prepare("SELECT "+NEW_OBJECTS+" AS n, "+NEW_EXPECTED+" AS expected").first();
 if(newer?.n!==0&&!(newer?.n===4&&newer.expected===4)||newMailbox&&newer?.n!==4)throw Error("BOOTSTRAP_SCHEMA_INCOMPLETE");
 const row=await db.prepare("SELECT "+MEDIA_OBJECTS+" AS n, "+MEDIA_EXPECTED+" AS expected, "+LEASE_EXPECTED+" AS leases").first();
 if(row?.n===0&&row.expected===0&&newer.n===0)return EMPTY_BOOTSTRAP_7;
 if(row?.n===8&&row.expected===8&&newer.n===0)return EMPTY_BOOTSTRAP_8;
 if(row?.n===10&&row.expected===8&&row.leases===2){const extra=await db.prepare("SELECT "+AD_OBJECTS+" AS n, "+AD_EXPECTED+" AS expected").first();if(extra?.n===0&&extra.expected===0&&newer.n===0)return EMPTY_BOOTSTRAP_9;if(extra?.n===6&&extra.expected===6){if(newer.n===0)return EMPTY_BOOTSTRAP_10;if(newer.n===4&&newer.expected===4){if(!newMailbox)return EMPTY_BOOTSTRAP_11;const n=await db.prepare("SELECT "+RELEASE_NOTICE_OBJECTS+" AS n,("+RELEASE_NOTICE_SCHEMA+") AS valid").first();if(n?.n===0)return EMPTY_BOOTSTRAP_12;if(n?.n===1&&n.valid===1)return await quickReplyReady(db)?EMPTY_BOOTSTRAP_14:EMPTY_BOOTSTRAP_13;throw Error("BOOTSTRAP_SCHEMA_INCOMPLETE");}}}
 throw Error("BOOTSTRAP_SCHEMA_INCOMPLETE");
}
