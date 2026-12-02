const version="4.0.0-p3";
const json=(data,status)=>new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
export async function onRequest({request,env}) {
  if(request.method!=="GET")return json({ok:false,version},405);
  if(!env?.SA_DB)return json({ok:false,version},503);
  try{
    const row=await env.SA_DB.prepare("SELECT COUNT(*) AS total, SUM(CASE WHEN version IN ('0001','0002','0003','0004','0005','0006','0007') THEN 1 ELSE 0 END) AS matched, SUM(CASE WHEN version='0008' THEN 1 ELSE 0 END) AS media, EXISTS(SELECT 1 FROM sqlite_master WHERE type='table' AND name='sa_v4_media_uploads') AS mediaTable FROM sa_schema_versions").first();
    const ok=row?.matched===7&&(row?.total===7||row?.total===8&&row?.media===1&&row?.mediaTable===1);
    return json({ok,version,authConfigured:env.SA_V4_AUTH_ENABLED==='true'},ok?200:503);
  }catch{return json({ok:false,version},503);}
}
