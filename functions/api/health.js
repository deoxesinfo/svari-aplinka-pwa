const version="4.0.0-p3";
const json=(data,status)=>new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
export async function onRequest({request,env}) {
  if(request.method!=="GET")return json({ok:false,version},405);
  if(!env?.SA_DB)return json({ok:false,version},503);
  try{
    const row=await env.SA_DB.prepare("SELECT COUNT(*) AS total, SUM(CASE WHEN version IN ('0001','0002','0003','0004','0005','0006','0007') THEN 1 ELSE 0 END) AS matched, SUM(CASE WHEN version='0008' THEN 1 ELSE 0 END) AS media, EXISTS(SELECT 1 FROM sqlite_master WHERE type='table' AND name='sa_v4_media_uploads') AS mediaTable, SUM(CASE WHEN version='0009' THEN 1 ELSE 0 END) AS leases, EXISTS(SELECT 1 FROM sqlite_master WHERE type='table' AND name='sa_v4_media_write_leases' AND tbl_name='sa_v4_media_write_leases') AS leaseTable, EXISTS(SELECT 1 FROM sqlite_master WHERE type='trigger' AND name='sa_v4_media_lease_scope' AND tbl_name='sa_v4_media_write_leases') AS leaseTrigger, SUM(CASE WHEN version='0010' THEN 1 ELSE 0 END) AS ads, EXISTS(SELECT 1 FROM sqlite_master WHERE type='table' AND name='sa_ad_reminders') AS adTable0, EXISTS(SELECT 1 FROM sqlite_master WHERE type='table' AND name='sa_ad_reminder_events') AS adTable1, EXISTS(SELECT 1 FROM sqlite_master WHERE type='table' AND name='sa_ad_push_deliveries') AS adTable2, EXISTS(SELECT 1 FROM sqlite_master WHERE type='trigger' AND name='sa_ad_push_delivery_scope') AS adTrigger, SUM(CASE WHEN version='0011' THEN 1 ELSE 0 END) AS threads, EXISTS(SELECT 1 FROM sqlite_master WHERE type='table' AND name='sa_message_thread_replies') AS threadTable0, EXISTS(SELECT 1 FROM sqlite_master WHERE type='table' AND name='sa_message_sender_hidden') AS threadTable1, EXISTS(SELECT 1 FROM sqlite_master WHERE type='table' AND name='sa_account_access_templates') AS threadTable2, EXISTS(SELECT 1 FROM sqlite_master WHERE type='trigger' AND name='sa_message_thread_scope') AS threadTrigger FROM sa_schema_versions").first();
    const mediaReady=row?.media===1&&row?.mediaTable===1;
    const leaseReady=row?.leases===1&&row?.leaseTable===1&&row?.leaseTrigger===1;
    const adReady=row?.ads===1&&row?.adTable0===1&&row?.adTable1===1&&row?.adTable2===1&&row?.adTrigger===1;
    const threadReady=row?.threads===1&&row?.threadTable0===1&&row?.threadTable1===1&&row?.threadTable2===1&&row?.threadTrigger===1;
    const ok=row?.matched===7&&(row?.total===7||row?.total===8&&mediaReady||row?.total===9&&mediaReady&&leaseReady||row?.total===10&&mediaReady&&leaseReady&&adReady||row?.total===11&&mediaReady&&leaseReady&&adReady&&threadReady);
    return json({ok,version,authConfigured:env.SA_V4_AUTH_ENABLED==='true'},ok?200:503);
  }catch{return json({ok:false,version},503);}
}
