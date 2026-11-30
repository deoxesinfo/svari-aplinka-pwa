import {cookieValue,sha256,json,type SAContext} from '../../../../server/sa-v3-access.ts';
import {readTestPhoto,storageSummary,type ReadBucket} from '../../../../server/security/photo-read.mjs';
type Context=SAContext & {env:SAContext['env'] & {SA_ASSIGNMENT_SCHEMA_READY?:string;SA_TEST_PHOTOS_ENABLED?:string;SA_TEST_R2?:ReadBucket}};
const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
/** Private same-origin reads. No storage keys, raw bucket URL or fallback. */
export async function onRequest(ctx:Context):Promise<Response>{
 const fail=(status:number,code:string)=>json(status,{ok:false,code});
 const r=ctx.request;
 if(r.method!=='GET')return fail(405,'METHOD_NOT_ALLOWED');
 const site=r.headers.get('sec-fetch-site');
 if(site!==null&&site!=='same-origin')return fail(403,'ORIGIN_DENIED');
 if(ctx.env?.SA_ASSIGNMENT_SCHEMA_READY!=='true'||ctx.env.SA_TEST_PHOTOS_ENABLED!=='true'||!ctx.env.SA_DB)return fail(503,'PHOTO_READ_DISABLED');
 const token=cookieValue(r);if(!token)return fail(401,'LOGIN_REQUIRED');
 const org=r.headers.get('x-organization-id')||'';
 if(!UUID.test(org))return fail(400,'INVALID_SCOPE');
 const p=new URL(r.url).searchParams;
 if([...p.keys()].some(k=>!['mode','id','kind'].includes(k)||p.getAll(k).length!==1))return fail(400,'QUERY_INVALID');
 const mode=p.get('mode');
 if(mode==='summary'&&!p.has('id')&&!p.has('kind'))return storageSummary(ctx.env.SA_DB,'true',org,await sha256(token));
 const id=p.get('id')||'',kind=p.get('kind');
 if(mode!=='image'||!UUID.test(id)||(kind!=='full'&&kind!=='thumb'))return fail(400,'QUERY_INVALID');
 return readTestPhoto(ctx.env.SA_DB,ctx.env.SA_TEST_R2,'true',org,await sha256(token),id,kind);
}
