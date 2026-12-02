// Server-selected media destination. No request parameter or fallback may choose a bucket.
export const MEDIA_TEST_ORIGIN="https://feat-sa-v4-cloudflare-native.svari-aplinka-pwa.pages.dev";
export const MEDIA_PRODUCTION_ORIGIN="https://svari-aplinka-pwa.pages.dev";
const UUID="[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}";
export const mediaId=v=>typeof v==="string"&&new RegExp("^"+UUID+"$","i").test(v);
export function mediaPrefix(mode){if(mode==="test")return "sa-v3-test/";if(mode==="production")return "sa-v3-prod/";throw Error("MEDIA_ENV_INVALID");}
export function mediaObjectKeys(mode,org,id){
 if(!mediaId(org)||!mediaId(id))throw Error("MEDIA_ID_INVALID");
 const base=mediaPrefix(mode)+org+"/"+id+"/";return {full:base+"full",thumb:base+"thumb"};
}
export function validMediaKey(mode,key){
 return typeof key==="string"&&new RegExp("^"+mediaPrefix(mode)+UUID+"/"+UUID+"/(full|thumb)$","i").test(key)&&key.startsWith(mediaPrefix(mode));
}
export function resolveMediaContext(request,env){
 if(!env||env.SA_V4_AUTH_ENABLED!=="true"||env.SA_V4_MEDIA_SCHEMA_READY!=="true"||!env.SA_DB||env.SA_MEDIA)return null;
 const origin=new URL(request.url).origin,site=request.headers.get("sec-fetch-site"),header=request.headers.get("origin");
 if(env.SA_V4_ORIGIN!==origin||site!==null&&site!=="same-origin"||header!==null&&header!==origin)return null;
 const preview=env.SA_V4_MEDIA_PREVIEW_ENABLED==="true",production=env.SA_V4_MEDIA_PRODUCTION_ENABLED==="true";
 let mode,bucket,staffEnabled;
 if(origin===MEDIA_TEST_ORIGIN&&preview&&!production&&!env.SA_PHOTOS){mode="test";bucket=env.SA_TEST_R2;staffEnabled=env.SA_V4_STAFF_PREVIEW_ENABLED==="true";}
 else if(origin===MEDIA_PRODUCTION_ORIGIN&&production&&!preview&&!env.SA_TEST_R2){mode="production";bucket=env.SA_PHOTOS;staffEnabled=env.SA_V4_STAFF_PRODUCTION_ENABLED==="true";}
 else return null;
 if(!bucket||typeof bucket.get!=="function"||typeof bucket.put!=="function")return null;
 return {mode,bucket,staffEnabled,db:env.SA_DB};
}
// Both an explicit release flag and the separately approved D1 migration marker are mandatory.
export async function mediaSchemaReady(db){
 try{const row=await db.prepare("SELECT version FROM sa_schema_versions WHERE version='0008' AND EXISTS(SELECT 1 FROM sqlite_master WHERE type='table' AND name='sa_v4_media_uploads') LIMIT 1").first();return row?.version==="0008";}catch{return false;}
}
