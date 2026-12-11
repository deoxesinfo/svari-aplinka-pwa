import {MEDIA_TEST_ORIGIN,MEDIA_PRODUCTION_ORIGIN,mediaId} from "./media-environment.mjs";
import {databaseSize} from "./storage-usage.mjs";
// Admin-only D1 aggregate; does not open the media binding or relax media/schema gates.
export function resolveResourceDbContext({origin,site,headerOrigin},env){
 if(!env||env.SA_V4_AUTH_ENABLED!=="true"||env.SA_V4_ORIGIN!==origin||typeof env.SA_DB?.prepare!=="function"||env.SA_MEDIA||site!=null&&site!=="same-origin"||headerOrigin!=null&&headerOrigin!==origin)return null;
 const test=origin===MEDIA_TEST_ORIGIN||/^https:\/\/[a-f0-9]{8}\.svari-aplinka-pwa\.pages\.dev$/.test(origin);
 if(test&&env.SA_V4_STAFF_PREVIEW_ENABLED==="true"&&env.SA_V4_CORE_PRODUCTION_ENABLED!=="true"&&env.SA_V4_STAFF_PRODUCTION_ENABLED!=="true"&&env.SA_V4_MEDIA_PRODUCTION_ENABLED!=="true"&&!env.SA_PHOTOS)return {environment:"preview",db:env.SA_DB};
 if(origin===MEDIA_PRODUCTION_ORIGIN&&env.SA_V4_CORE_PRODUCTION_ENABLED==="true"&&env.SA_V4_STAFF_PREVIEW_ENABLED!=="true"&&env.SA_V4_MEDIA_PREVIEW_ENABLED!=="true"&&!env.SA_TEST_R2)return {environment:"production",db:env.SA_DB};
 return null;
}
export function resourceDbQuery(scope,accessSQL){
 if(scope?.role!=="admin"||!mediaId(scope.org)||!mediaId(scope.userId)||typeof scope.sessionHash!=="string"||!(/^[a-f0-9]{64}$/).test(scope.sessionHash)||typeof accessSQL!=="string"||!accessSQL)throw Error("RESOURCE_ACCESS_DENIED");
 return {sql:"SELECT a.organizationId FROM ("+accessSQL+") a WHERE a.userId=? AND a.organizationId=? AND a.role='admin'",args:[scope.sessionHash,scope.userId,scope.org]};
}
export async function readResourceDb({context,scope,accessSQL}){
 const q=resourceDbQuery(scope,accessSQL);
 const r=await context.db.prepare(q.sql).bind(...q.args).all();
 if(r?.success!==true||!Array.isArray(r.results))throw Error("RESOURCE_MONITOR_UNCONFIRMED");
 if(r.results.length!==1||r.results[0]?.organizationId!==scope.org)throw Error("RESOURCE_ACCESS_DENIED");
 return {ok:true,environment:context.environment,d1Bytes:databaseSize(r.meta),measuredAt:new Date().toISOString()};
}
