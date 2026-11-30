import {cookieValue,sha256,json,type SAContext,type PreparedD1} from './sa-v3-access.ts';
import {sameOriginPost} from './security/request-origin.ts';
import {evaluateGpsReading} from './security/gps-policy.ts';
import {uploadTestPhoto} from './security/photo-upload.mjs';
import type {StageBucket} from './security/r2-stage.mjs';
type Db={prepare(sql:string):PreparedD1;batch(statements:PreparedD1[]):Promise<{success:boolean;meta?:{changes?:number}}[]>};
export type PhotoContext=SAContext & {env:SAContext['env'] & {SA_ASSIGNMENT_SCHEMA_READY?:string;SA_TEST_PHOTOS_ENABLED?:string;SA_TEST_R2?:StageBucket}};
export async function uploadOwnTestPhoto(ctx:PhotoContext):Promise<Response>{
 if(!sameOriginPost(ctx.request))return json(403,{ok:false,code:'ORIGIN_DENIED'});
 const db=ctx.env?.SA_DB as Db|undefined,bucket=ctx.env?.SA_TEST_R2;
 if(ctx.env?.SA_ASSIGNMENT_SCHEMA_READY!=='true'||ctx.env.SA_TEST_PHOTOS_ENABLED!=='true'||!db||!bucket)return json(503,{ok:false,code:'UPLOAD_DISABLED'});
 const token=cookieValue(ctx.request);if(!token)return json(401,{ok:false,code:'LOGIN_REQUIRED'});
 const r=await uploadTestPhoto({request:ctx.request,db,bucket,enabled:'true',org:ctx.request.headers.get('x-organization-id')||'',sessionHash:await sha256(token),evaluateGps:evaluateGpsReading});
 return json(r.status,r.body);
}
