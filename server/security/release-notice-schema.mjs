// 0013 is additive. Inspect only schema metadata, never acknowledgement values.
export const RELEASE_NOTICE_OBJECTS="(SELECT count(*) FROM sqlite_master WHERE name='sa_release_notice_acknowledgements' AND type='table' AND tbl_name=name)";
export const RELEASE_NOTICE_COLUMNS="(SELECT count(*) FROM pragma_table_info('sa_release_notice_acknowledgements') WHERE (name='organization_id' AND upper(type)='TEXT' AND \"notnull\"=1 AND pk=1) OR (name='user_id' AND upper(type)='TEXT' AND \"notnull\"=1 AND pk=2) OR (name='last_release' AND upper(type)='INTEGER' AND \"notnull\"=1 AND pk=0))";
export const RELEASE_NOTICE_RAW_COLUMNS="(SELECT count(*) FROM pragma_table_info('sa_release_notice_acknowledgements'))";
export const RELEASE_NOTICE_FKS="(SELECT count(*) FROM pragma_foreign_key_list('sa_release_notice_acknowledgements') WHERE \"table\"='sa_memberships' AND \"from\"=\"to\" AND \"from\" IN('organization_id','user_id') AND on_delete='CASCADE')";
export const RELEASE_NOTICE_SCHEMA=RELEASE_NOTICE_OBJECTS+"=1 AND "+RELEASE_NOTICE_COLUMNS+"=3 AND "+RELEASE_NOTICE_RAW_COLUMNS+"=3 AND "+RELEASE_NOTICE_FKS+"=2";
