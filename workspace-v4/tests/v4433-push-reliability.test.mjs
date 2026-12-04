import test from "node:test";
import assert from "node:assert/strict";
import {createECDH,hkdfSync,createDecipheriv,randomBytes,generateKeyPairSync,verify} from "node:crypto";
import {sendPush,vapidAuthorization,pushFailureCode,base64url,un64} from "../server/web-push.mjs";
const endpoint="https://web.push.apple.com/synthetic";
function fixture(){
 const receiver=createECDH("prime256v1");receiver.generateKeys();
 const auth=randomBytes(16);
 const keys=generateKeyPairSync("ec",{namedCurve:"prime256v1"});
 const jwk=keys.privateKey.export({format:"jwk"}),pub=keys.publicKey.export({format:"jwk"});
 return {receiver,auth,keys,sub:{endpoint,p256dh:base64url(receiver.getPublicKey()),auth:base64url(auth)},cfg:{publicKey:base64url(Buffer.concat([Buffer.from([4]),Buffer.from(pub.x,"base64url"),Buffer.from(pub.y,"base64url")])),privateJwk:JSON.stringify(jwk),subject:"https://example.invalid"}};
}
test("VAPID signed key and audience independently verified; reuse and expiry",async()=>{
 const {cfg,keys}=fixture(),now=Date.parse("2026-12-03T08:00:00Z");
 const h=await vapidAuthorization(endpoint,cfg,now);
 const [a,c,s]=h.split("t=")[1].split(",")[0].split(".");
 assert.equal(verify("sha256",Buffer.from(a+"."+c),{key:keys.publicKey,dsaEncoding:"ieee-p1363"},Buffer.from(un64(s))),true);
 assert.deepEqual(JSON.parse(Buffer.from(un64(c)).toString()),{aud:"https://web.push.apple.com",exp:now/1000+43200,sub:cfg.subject});
 assert.equal(await vapidAuthorization(endpoint,cfg,now+2000),h);
 assert.notEqual(await vapidAuthorization("https://fcm.googleapis.com/synthetic",cfg,now+2000),h);
 assert.notEqual(await vapidAuthorization(endpoint,cfg,now+11*3600000),h);
});
test("send encrypts with independent receiver; message and test headers; no actual network",async()=>{
 const f=fixture(),payload={kind:"message",messageId:"synthetic"};
 const result=await sendPush(f.sub,payload,f.cfg,async(url,o)=>{
  assert.equal(url,endpoint);assert.equal(o.method,"POST");assert.equal(o.redirect,"manual");assert.equal(o.headers.TTL,"3600");assert.equal(o.headers.Urgency,"high");assert.equal(o.headers["Content-Encoding"],"aes128gcm");
  const e=Buffer.from(o.body),salt=e.subarray(0,16),sender=e.subarray(21,86);
  assert.equal(e.readUInt32BE(16),4096);assert.equal(e[20],65);
  const shared=f.receiver.computeSecret(sender),ikm=hkdfSync("sha256",shared,f.auth,Buffer.concat([Buffer.from("WebPush: info\0"),f.receiver.getPublicKey(),sender]),32);
  const key=hkdfSync("sha256",ikm,salt,Buffer.from("Content-Encoding: aes128gcm\0"),16),nonce=hkdfSync("sha256",ikm,salt,Buffer.from("Content-Encoding: nonce\0"),12);
  const d=createDecipheriv("aes-128-gcm",key,nonce);d.setAuthTag(e.subarray(e.length-16));
  const clear=Buffer.concat([d.update(e.subarray(86,-16)),d.final()]);assert.equal(clear.at(-1),2);assert.deepEqual(JSON.parse(clear.subarray(0,-1).toString()),payload);
  return new Response(null,{status:201});
 });
 assert.deepEqual(result,{accepted:true,gone:false});
 for(const kind of ["test","ad-reminder","message-reply"]){assert.deepEqual(await sendPush(f.sub,{kind},f.cfg,async(_,o)=>{assert.equal(o.headers.TTL,kind==="message-reply"?"3600":"300");assert.equal(o.headers.Urgency,"high");return new Response(null,{status:201});}),{accepted:true,gone:false});}
});
test("known Apple reason, bounded privacy, expired endpoints and network failure",async()=>{
 const {sub,cfg}=fixture(),p={kind:"test"};
 for(const [status,reason,code,gone] of [[403,"BadJwtToken","PUSH_HTTP_403_BadJwtToken",false],[403,"VapidPkHashMismatch","PUSH_HTTP_403_VapidPkHashMismatch",false],[404,"private endpoint or secret","PUSH_HTTP_404",true],[410,"private endpoint or secret","PUSH_HTTP_410",true],[429,"TooManyRequests","PUSH_HTTP_429_TooManyRequests",false],[503,"ServiceUnavailable","PUSH_HTTP_503_ServiceUnavailable",false]]){
  assert.deepEqual(await sendPush(sub,p,cfg,async()=>Response.json({reason,secret:"not exposed"},{status})),{accepted:false,gone,code});
 }
 assert.equal((await sendPush(sub,p,cfg,async()=>new Response("x".repeat(4096),{status:400}))).code,"PUSH_HTTP_400");
 assert.equal((await sendPush(sub,p,cfg,async()=>{throw Error("private secret");})).code,"PUSH_NETWORK_FAILED");
 assert.equal((await sendPush(sub,p,cfg,async()=>{throw new DOMException("x","AbortError");})).code,"PUSH_TIMEOUT");
 assert.equal(pushFailureCode("PUSH_HTTP_403_private"),"PUSH_TEST_UNCONFIRMED");
});
test("VAPID mismatch, invalid secret and invalid subscription fail before external request",async()=>{
 const {sub,cfg}=fixture(),other=fixture(),no=async()=>{throw Error("must not send");};
 assert.equal((await sendPush(sub,{kind:"test"},{...cfg,publicKey:other.cfg.publicKey},no)).code,"VAPID_KEY_MISMATCH");
 assert.equal((await sendPush(sub,{kind:"test"},{...cfg,privateJwk:"bad"},no)).code,"VAPID_CONFIG_INVALID");
 assert.equal((await sendPush({...sub,auth:"bad"},{kind:"test"},cfg,no)).code,"PUSH_AUTH_INVALID");
 assert.equal((await sendPush({...sub,endpoint:"https://example.invalid/"},{kind:"test"},cfg,no)).code,"PUSH_ENDPOINT_INVALID");
});

test("push sends once and rejects redirects without exposing Location or raw exception",async()=>{const {sub,cfg}=fixture();for(const status of [301,302,303,307,308]){let calls=0;const r=await sendPush(sub,{kind:"test"},cfg,async(u,o)=>{calls++;assert.equal(u,endpoint);assert.equal(o.redirect,"manual");return new Response(null,{status,headers:{location:"https://private.invalid/secret"}});});assert.deepEqual(r,{accepted:false,gone:false,code:"PUSH_REDIRECT_BLOCKED"});assert.equal(calls,1);}assert.equal((await sendPush(sub,{kind:"test"},cfg,async()=>{throw new TypeError("DNS lookup failed: private");})).code,"PUSH_NETWORK_DNS");assert.equal(pushFailureCode("PUSH_NETWORK_DNS"),"PUSH_NETWORK_DNS");});
