import {safePushEndpoint} from './push-dispatch.mjs';
/** Adapter for a trusted, pinned web-push.generateRequestDetails implementation.
 * No credentials are returned or logged. The generator is never browser supplied.
 */
export function createPushSender(generator,config,transport=fetch){
 if(config?.enabled!=='true'||typeof generator?.generateRequestDetails!=='function'||typeof config.subject!=='string'||!/^mailto:[^\s@]+@[^\s@]+\.[^\s@]+$/.test(config.subject)||!/^[A-Za-z0-9_-]{87}$/.test(config.publicKey||'')||!/^[A-Za-z0-9_-]{43}$/.test(config.privateKey||''))throw Error('PUSH_SENDER_DISABLED');
 const vapidDetails={subject:config.subject,publicKey:config.publicKey,privateKey:config.privateKey};
 return async(device,payload,options)=>{
  if(!safePushEndpoint(device?.endpoint)||options?.redirect!=='error'||options.ttl!==3600||typeof payload?.id!=='string'||!/^[a-f0-9-]{36}$/.test(payload.id))throw Error('PUSH_INPUT_INVALID');
  const data=JSON.stringify({id:payload.id,title:'Švari Aplinka',body:'Turite naują pranešimą.',path:'/#/pranesimai'});
  const r=generator.generateRequestDetails(device,data,{vapidDetails,TTL:3600,contentEncoding:'aes128gcm',urgency:'high'});
  if(r?.endpoint!==device.endpoint||r.method!=='POST'||!(r.body instanceof Uint8Array)||r.body.length<1||r.body.length>4096)throw Error('PUSH_REQUEST_INVALID');
  const raw=new Headers(r.headers);
  if(raw.get('content-encoding')!=='aes128gcm'||!raw.get('authorization')?.startsWith('vapid ')||raw.get('ttl')!=='3600')throw Error('PUSH_REQUEST_INVALID');
  const headers=new Headers();for(const name of ['authorization','content-encoding','content-type','ttl','urgency']){const value=raw.get(name);if(value!==null)headers.set(name,value)}
  const response=await transport(device.endpoint,{method:'POST',headers,body:r.body,redirect:'error',signal:AbortSignal.timeout(10000)});
  return {accepted:response.status>=200&&response.status<300};
 };
}
