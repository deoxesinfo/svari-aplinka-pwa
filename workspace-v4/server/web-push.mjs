// RFC 8291 aes128gcm and RFC 8292 VAPID. No provider SDK, no external script.
import {pushEndpoint,validPushKey} from "./ad-reminder-contract.mjs";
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
export async function vapidAuthorization(endpoint,config,now=Date.now()){
 if(!pushEndpoint(endpoint)||!validPushKey(config.publicKey)||typeof config.subject!=="string"||!(/^(mailto:[^\s@]+@[^\s@]+|https:\/\/[^\s]+)$/.test(config.subject)))throw Error("VAPID_CONFIG_INVALID");
 const jwk=typeof config.privateJwk==="string"?JSON.parse(config.privateJwk):config.privateJwk;
 if(jwk?.kty!=="EC"||jwk.crv!=="P-256"||typeof jwk.d!=="string"||base64url(concat(new Uint8Array([4]),un64(jwk.x),un64(jwk.y)))!==config.publicKey)throw Error("VAPID_KEY_MISMATCH");
 const key=await subtle().importKey("jwk",{kty:"EC",crv:"P-256",x:jwk.x,y:jwk.y,d:jwk.d},{name:"ECDSA",namedCurve:"P-256"},false,["sign"]);
 const head=base64url(b(JSON.stringify({typ:"JWT",alg:"ES256"}))),claims=base64url(b(JSON.stringify({aud:new URL(endpoint).origin,exp:Math.floor(now/1000)+43200,sub:config.subject}))),data=head+"."+claims;
 const sig=new Uint8Array(await subtle().sign({name:"ECDSA",hash:"SHA-256"},key,b(data)));if(sig.length!==64)throw Error("VAPID_SIGNATURE_INVALID");
 return "vapid t="+data+"."+base64url(sig)+", k="+config.publicKey;
}
export async function sendPush(sub,payload,config,send=fetch){
 if(!pushEndpoint(sub.endpoint))throw Error("PUSH_ENDPOINT_INVALID");const [body,authorization]=await Promise.all([encryptPush(payload,sub),vapidAuthorization(sub.endpoint,config)]);const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),8000);
 try{const r=await send(sub.endpoint,{method:"POST",redirect:"error",signal:controller.signal,headers:{Authorization:authorization,TTL:"300",Urgency:"normal","Content-Encoding":"aes128gcm","Content-Type":"application/octet-stream"},body});return {accepted:r.status===201||r.status===202||r.status===200,gone:r.status===404||r.status===410};}finally{clearTimeout(timer);}
}
