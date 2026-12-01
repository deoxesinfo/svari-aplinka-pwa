// Read-only diagnostics for denied status requests. Never return configuration values.
const PREVIEW_ALIAS='https://feat-sa-v4-cloudflare-native.svari-aplinka-pwa.pages.dev';
const PROJECT_HOST=/^(?:[a-z0-9-]{1,63}\.)?svari-aplinka-pwa\.pages\.dev$/;
export function originDiagnostic(request,env){
 const u=new URL(request.url),configured=env.SA_V4_ORIGIN;
 let reason='ORIGIN_HOST_MISMATCH';
 if(u.protocol!=='https:')reason='ORIGIN_HTTPS_REQUIRED';
 else if(u.search)reason='ORIGIN_QUERY_PRESENT';
 else if(typeof configured!=='string'||!configured)reason='ORIGIN_CONFIG_MISSING';
 else{
  let canonical=false;
  try{const c=new URL(configured);canonical=c.protocol==='https:'&&c.origin===configured;}catch{}
  if(!canonical)reason='ORIGIN_CONFIG_NOT_CANONICAL';
 }
 return {revision:'origin-check-v1',reason,requestOrigin:PROJECT_HOST.test(u.hostname)&&u.protocol==='https:'&&!u.port?u.origin:'OTHER',configuredMatchesPreviewAlias:configured===PREVIEW_ALIAS,requestMatchesPreviewAlias:u.origin===PREVIEW_ALIAS};
}
