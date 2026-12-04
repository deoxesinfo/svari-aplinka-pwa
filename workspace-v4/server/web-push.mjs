// RFC 8291 aes128gcm and RFC 8292 VAPID. No provider SDK, no external script.
import {pushEndpoint,validPushKey} from "./ad-reminder-contract.mjs";
import {blockedRedirect,networkFailure} from "./push-network.mjs";
const enc=new TextEncoder(),b=s=>enc.encode(s),subtle=()=>crypto.subtle;
export const un64=s=>Uint8Array.from(atob(s.replace(/-/g,"+").replace(/_/g,"/")),c=>c.charCodeAt(0));
export const base64url=a=>btoa(String.fromCharCode(...new Uint8Array(a))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/g,"");
export function concat(...parts){const out=new Uint8Array(parts.reduce((n,a)=>n+a.length,0));let o=0;for(const a of parts){out.set(a,o);o+=a.length}return out;}
async function hkdf(ikm,salt,info,n){const key=await subtle().importKey("raw",ikm,"HKDF",false,["deriveBits"]);return new Uint8Array(await subtle().deriveBits({name:"HKDF",hash:"SHA-256",salt,info},key,n*8));}
export async function encryptPush(payload,sub){
 const msg=b(JSON.stringify(payload));if(msg.length>2048||!validPushKey(sub.p256dh))throw Error("PUSH_PAYLOAD_INVALID");const ua=un64(sub.p256dh),auth=un64(sub.auth);if(auth.length!==16)throw Error("PUSH_AUTH_INVALID");
 const remote=await subtle().importKey("raw",ua,{name:"ECDH",namedCurve:"P-256"},false,[]),pair=await subtle().generateKey({name:"ECDH",namedCurve:"P-256"},true,["deriveBits"]),sender=new Uint8Array(await subtle().exportKey("raw",pair.publicKey));
 const shared=new Uint8Array(await subtle().deriveBits({name:"ECDH",public:remote},pair.privateKey,256));
 const ikm=await hkdf(shared,auth,concat(b("WebPush: info\0"),ua,sender),32),salt=crypto.getRandomValues(new Uint8Array(16));
 const cek=await hkdf(ikm,salt,b("Content-Encoding: aes128gcm\0"),16),nonce=await hkdf(ikm,salt,b("Content-Encoding: nonce\0"),12);
 const key=await subtle().importKey("raw",cek,"AES-GCM",false,["encrypt"]),cipher=new Uint8Array(await subtle().encrypt({name:"AES-GCM",iv:nonce,tagLength:128},key,concat(msg,new Uint8Array([2]))));
 const rs=new Uint8Array(4);new DataView(rs.buffer).setUint32(0,4096);return concat(salt,rs,new Uint8Array([sender.length]),sender,cipher);
}
// Isolate-local reuse only: never persist JWTs or secrets to D1/R2.
const vapidCache=new Map(),CACHE_LIMIT=32,REUSE_MS=11*60*60*1000;
const knownReasons=new Set(["BadTtl","BadUrgency","BadWebPushRequest","BadWebPushTopic","VapidPkHashMismatch","IdleTimeout","BadAuthorizationHeader","BadJwtToken","BadVapidPublicKey","BadPath","MethodNotAllowed","PayloadTooLarge","TooManyRequests","InternalServerError","ServiceUnavailable","Shutdown"]);
const safeLocalCodes=new Set(["PUSH_ENDPOINT_INVALID","PUSH_PAYLOAD_INVALID","PUSH_AUTH_INVALID","VAPID_CONFIG_INVALID","VAPID_KEY_MISMATCH","VAPID_SIGNATURE_INVALID","PUSH_VAPID_FAILED","PUSH_ENCRYPTION_FAILED","PUSH_NETWORK_FAILED","PUSH_NETWORK_DNS","PUSH_NETWORK_TLS","PUSH_NETWORK_CONNECTION","PUSH_NETWORK_TYPE_ERROR","PUSH_REDIRECT_BLOCKED","PUSH_TIMEOUT","PUSH_SUBSCRIPTION_UNAVAILABLE","PUSH_TEST_UNCONFIRMED","PUSH_PARTIAL_OR_UNCONFIRMED"]);
export function pushFailureCode(value,fallback="PUSH_TEST_UNCONFIRMED"){
 if(typeof value!=="string")return fallback;
 if(safeLocalCodes.has(value))return value;
 const m=/^PUSH_HTTP_([1-5]\d\d)(?:_([A-Za-z]+))?$/.exec(value);
 return m&&(!m[2]||knownReasons.has(m[2]))?value:fallback;
}
async function providerCode(response){
 const status=Number.isInteger(response.status)&&response.status>=100&&response.status<=599?response.status:502;
 let reason=null;
 try{
  const reader=response.body?.getReader();
  if(reader){try{let n=0;const data=new Uint8Array(2048);for(;;){const {done,value}=await reader.read();if(done){const parsed=JSON.parse(new TextDecoder().decode(data.subarray(0,n)));if(knownReasons.has(parsed?.reason))reason=parsed.reason;break;}if(n+value.length>data.length){await reader.cancel();break;}data.set(value,n);n+=value.length;}}finally{reader.releaseLock();}}
 }catch{/* never expose raw provider body */}
 return "PUSH_HTTP_"+status+(reason?"_"+reason:"");
}
export async function vapidAuthorization(endpoint,config,now=Date.now()){
 if(!pushEndpoint(endpoint)||!validPushKey(config.publicKey)||typeof config.subject!=="string"||!(/^(mailto:[^\s@]+@[^\s@]+|https:\/\/[^\s]+)$/.test(config.subject)))throw Error("VAPID_CONFIG_INVALID");
 let jwk;try{jwk=typeof config.privateJwk==="string"?JSON.parse(config.privateJwk):config.privateJwk;}catch{throw Error("VAPID_CONFIG_INVALID");}
 if(jwk?.kty!=="EC"||jwk.crv!=="P-256"||typeof jwk.d!=="string"||typeof jwk.x!=="string"||typeof jwk.y!=="string")throw Error("VAPID_CONFIG_INVALID");
 if(base64url(concat(new Uint8Array([4]),un64(jwk.x),un64(jwk.y)))!==config.publicKey)throw Error("VAPID_KEY_MISMATCH");
 const audience=new URL(endpoint).origin;
 const fingerprint=base64url(await subtle().digest("SHA-256",b(JSON.stringify([audience,config.subject,config.publicKey,jwk.d]))));
 const cached=vapidCache.get(fingerprint);
 if(cached&&now>=cached.created&&now-cached.created<REUSE_MS)return cached.authorization;
 const key=await subtle().importKey("jwk",{kty:"EC",crv:"P-256",x:jwk.x,y:jwk.y,d:jwk.d},{name:"ECDSA",namedCurve:"P-256"},false,["sign"]);
 const publicKey=await subtle().importKey("raw",un64(config.publicKey),{name:"ECDSA",namedCurve:"P-256"},false,["verify"]);
 const head=base64url(b(JSON.stringify({typ:"JWT",alg:"ES256"}))),claims=base64url(b(JSON.stringify({aud:audience,exp:Math.floor(now/1000)+43200,sub:config.subject}))),data=head+"."+claims;
 const sig=new Uint8Array(await subtle().sign({name:"ECDSA",hash:"SHA-256"},key,b(data)));
 if(sig.length!==64||!await subtle().verify({name:"ECDSA",hash:"SHA-256"},publicKey,sig,b(data)))throw Error("VAPID_SIGNATURE_INVALID");
 const authorization="vapid t="+data+"."+base64url(sig)+", k="+config.publicKey;
 if(vapidCache.size>=CACHE_LIMIT&&!vapidCache.has(fingerprint))vapidCache.delete(vapidCache.keys().next().value);
 vapidCache.set(fingerprint,{created:now,authorization});return authorization;
}
export async function sendPush(sub,payload,config,send=fetch){
 const fail=(code,gone=false)=>({accepted:false,gone,code});
 if(!pushEndpoint(sub?.endpoint))return fail("PUSH_ENDPOINT_INVALID");
 let authorization,body;
 try{authorization=await vapidAuthorization(sub.endpoint,config);}catch(e){return fail(pushFailureCode(e?.message,"PUSH_VAPID_FAILED"));}
 try{body=await encryptPush(payload,sub);}catch(e){return fail(pushFailureCode(e?.message,"PUSH_ENCRYPTION_FAILED"));}
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),8000);
 const message=payload?.kind==="message"||payload?.kind==="message-reply"||payload?.kind==="message-thread";
 try{
  const r=await send(sub.endpoint,{method:"POST",redirect:"manual",signal:controller.signal,headers:{Authorization:authorization,TTL:message?"3600":"300",Urgency:["test","message","message-reply","message-thread","ad-reminder"].includes(payload?.kind)?"high":"normal","Content-Encoding":"aes128gcm","Content-Type":"application/octet-stream"},body});
  if(blockedRedirect(r))return fail("PUSH_REDIRECT_BLOCKED");
  if([200,201,202].includes(r.status))return {accepted:true,gone:false};
  return fail(await providerCode(r),r.status===404||r.status===410);
 }catch(e){return fail(networkFailure(e,controller.signal.aborted));}finally{clearTimeout(timer);}
}
