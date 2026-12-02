import {json} from "../../server/sa-v3-access.ts";
import {configuredAuthOrigin} from "../../server/security/request-origin.ts";
export const CORE_PRODUCTION_ORIGIN="https://svari-aplinka-pwa.pages.dev";
export const CORE_PREVIEW_ORIGIN="https://feat-sa-v4-photo-ui.svari-aplinka-pwa.pages.dev";
// Exact origins only. Production remains disabled until its explicit independent release flag is enabled.
export function corePreviewAllowed(request,env){
 return env?.SA_V4_AUTH_ENABLED==="true"&&env?.SA_V4_ORIGIN===CORE_PREVIEW_ORIGIN&&!!env.SA_DB&&!env.SA_PHOTOS&&configuredAuthOrigin(request,CORE_PREVIEW_ORIGIN);
}
export function coreProductionAllowed(request,env){
 return env?.SA_V4_AUTH_ENABLED==="true"&&env?.SA_V4_CORE_PRODUCTION_ENABLED==="true"&&env?.SA_V4_ORIGIN===CORE_PRODUCTION_ORIGIN&&!!env.SA_DB&&!env.SA_TEST_R2&&configuredAuthOrigin(request,CORE_PRODUCTION_ORIGIN);
}
export function previewOnly(handler){
 return ctx=>(corePreviewAllowed(ctx.request,ctx.env)||coreProductionAllowed(ctx.request,ctx.env))?handler(ctx):json(403,{ok:false,code:"CORE_PREVIEW_ONLY"});
}
