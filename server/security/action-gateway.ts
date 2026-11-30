import {sameOriginPost} from './request-origin.ts';
import {RECORD_VERSION} from './record-version.ts';
const MAX=32768;
const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const SHAPES={
 'core.create':['collection','data'], 'core.edit':['collection','id','version','data'],
 'job.lifecycle':['id','operation','confirmed'], 'address.lifecycle':['id','operation','confirmed'],
 'account.admin':['data'], 'message.change':['id','operation','value'],
 'push.subscription':['operation','data'], 'photo.trash':['id','operation','confirmed'],
} as const;
export type Action=keyof typeof SHAPES;
type Data=Record<string,unknown>;
export type Handler=(org:string,body:Data)=>Promise<Response>;
const fail=(status:number,code:string)=>Response.json({ok:false,code},{status,headers:{'cache-control':'no-store','x-content-type-options':'nosniff'}});
export function isRecord(v:unknown):v is Data{return v!==null&&typeof v==='object'&&!Array.isArray(v)}
export async function boundedActionBody(request:Request):Promise<Data|null>{
 const size=request.headers.get('content-length');
 if(!/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(request.headers.get('content-type')||'')||!request.body||(size!==null&&(!/^\d+$/.test(size)||Number(size)>MAX)))return null;
 const reader=request.body.getReader(),buffer=new Uint8Array(MAX);let offset=0;
 try{for(;;){const {done,value}=await reader.read();if(done)break;if(offset+value.byteLength>MAX){await reader.cancel();return null}buffer.set(value,offset);offset+=value.byteLength}const parsed:unknown=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(buffer.subarray(0,offset)));return isRecord(parsed)?parsed:null}catch{return null}finally{reader.releaseLock()}
}
export function validActionBody(action:Action,body:Data):boolean{
 if(Object.keys(body).some(k=>k!=='action'&&!(SHAPES[action] as readonly string[]).includes(k)))return false;
 const id=typeof body['id']==='string'&&UUID.test(body['id']);
 const op=body['operation'];
 const collection=typeof body['collection']==='string'&&['addresses','people','jobs'].includes(body['collection']);
 const confirmation=body['confirmed']===undefined||typeof body['confirmed']==='boolean';
 switch(action){
 case 'core.create':return collection&&isRecord(body['data']);
 case 'core.edit':return collection&&id&&typeof body['version']==='string'&&RECORD_VERSION.test(body['version'])&&isRecord(body['data']);
 case 'job.lifecycle':return id&&confirmation&&['archive','restore','delete','restoreDeleted'].includes(typeof op==='string'?op:'');
 case 'address.lifecycle':return id&&confirmation&&['archive','restore','delete'].includes(typeof op==='string'?op:'');
 case 'account.admin':return isRecord(body['data']);
 case 'message.change':return id&&['mark','ack','hide','reply'].includes(typeof op==='string'?op:'');
 case 'push.subscription':return ['register','revoke','status'].includes(typeof op==='string'?op:'')&&isRecord(body['data']);
 case 'photo.trash':return id&&confirmation&&['trash','restore'].includes(typeof op==='string'?op:'');
 }
}
/** Server-owned handler map only. Every service still checks current D1 permissions. */
export async function dispatchAction(request:Request,enabled:string|undefined,handlers:Partial<Record<Action,Handler>>):Promise<Response>{
 if(!sameOriginPost(request))return fail(403,'ORIGIN_DENIED');
 if(enabled!=='true')return fail(503,'ACTIONS_DISABLED');
 const org=request.headers.get('x-organization-id')||'';
 if(!UUID.test(org))return fail(400,'ORGANIZATION_REQUIRED');
 const body=await boundedActionBody(request),action=body?.['action'];
 if(!body||typeof action!=='string'||!Object.hasOwn(SHAPES,action)||!Object.hasOwn(handlers,action))return fail(400,'INVALID_ACTION');
 const key=action as Action;
 if(!validActionBody(key,body))return fail(400,'INVALID_ACTION_BODY');
 try{return await handlers[key]!(org,body)}catch{return fail(503,'ACTION_UNCONFIRMED')}
}
