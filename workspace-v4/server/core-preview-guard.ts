import {json} from "../../server/sa-v3-access.ts";
import {configuredAuthOrigin} from "../../server/security/request-origin.ts";
export const CORE_PREVIEW_ORIGIN="https://feat-sa-v4-cloudflare-native.svari-aplinka-pwa.pages.dev";
// V4.1 endpoints cannot be enabled on production, hash deployment URLs or other projects.
export function corePreviewAllowed(request,env){
 return env?.SA_V4_AUTH_ENABLED==="true"&&env?.SA_V4_ORIGIN===CORE_PREVIEW_ORIGIN&&configuredAuthOrigin(request,CORE_PREVIEW_ORIGIN);
}
export function previewOnly(handler){
 return ctx=>corePreviewAllowed(ctx.request,ctx.env)?handler(ctx):json(403,{ok:false,code:"CORE_PREVIEW_ONLY"});
}
