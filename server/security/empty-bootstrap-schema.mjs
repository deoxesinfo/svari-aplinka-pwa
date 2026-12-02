// Only exact reviewed schema generations; never adopt existing account data.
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
export async function emptyBootstrapPredicate(db){
 const row=await db.prepare("SELECT "+MEDIA_OBJECTS+" AS n, "+MEDIA_EXPECTED+" AS expected, "+LEASE_EXPECTED+" AS leases").first();
 if(row?.n===0&&row.expected===0)return EMPTY_BOOTSTRAP_7;
 if(row?.n===8&&row.expected===8)return EMPTY_BOOTSTRAP_8;
 if(row?.n===10&&row.expected===8&&row.leases===2)return EMPTY_BOOTSTRAP_9;
 throw Error("BOOTSTRAP_SCHEMA_INCOMPLETE");
}
