import {dispatch} from "../../server/sa-v4-auth.ts";
import {json,cookieValue,sha256} from "../../server/sa-v3-access.ts";
import {CURRENT_ACCESS_SQL} from "../../server/sa-v3-current-access.ts";
import {mediaId} from "./media-environment.mjs";
import {resolveResourceDbContext,readResourceDb} from "./resource-monitor-d1.mjs";
const fail=(status:number,code:string)=>json(status,{ok:false,code});
export async function resourceMonitorD1(ctx:any){
 const request=ctx.request,url=new URL(request.url);
 if(request.method!=="GET")return fail(405,"METHOD_NOT_ALLOWED");
 if(url.search)return fail(400,"RESOURCE_QUERY_INVALID");
 const context=resolveResourceDbContext({origin:url.origin,site:request.headers.get("sec-fetch-site"),headerOrigin:request.headers.get("origin")},ctx.env);
 if(!context)return fail(403,"RESOURCE_MONITOR_DISABLED");
 try{
  const token=cookieValue(request);if(!token)return fail(401,"LOGIN_REQUIRED");
  const access=await dispatch(ctx,"access");if(access.status!==200)return access;
  const p=await access.json();if(p.ok!==true||p.role!=="admin"||!mediaId(p.user?.id)||!mediaId(p.organization?.id))return fail(403,"RESOURCE_ACCESS_DENIED");
  const scope={org:p.organization.id,userId:p.user.id,role:p.role,sessionHash:await sha256(token)};
  return json(200,await readResourceDb({context,scope,accessSQL:CURRENT_ACCESS_SQL}));
 }catch(e){return e instanceof Error&&e.message==="RESOURCE_ACCESS_DENIED"?fail(403,"RESOURCE_ACCESS_DENIED"):fail(503,"RESOURCE_MONITOR_UNCONFIRMED");}
}
