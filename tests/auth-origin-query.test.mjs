import test from 'node:test';
import assert from 'node:assert/strict';
import {configuredAuthOrigin,sameOriginPost} from '../server/security/request-origin.ts';
const origin='https://test.pages.dev';
const req=(url,method='GET',headers={})=>new Request(url,{method,headers});
for(const suffix of ['', '?probe=1', '?role=admin&token=synthetic', '?next=https%3A%2F%2Fforeign.invalid', '?a=1&a=2', '?origin=https%3A%2F%2Fforeign.invalid']){
 test('GET origin unchanged '+JSON.stringify(suffix),()=>assert.equal(configuredAuthOrigin(req(origin+'/api/auth/status'+suffix),origin),true));
 test('POST exact origin still required '+JSON.stringify(suffix),()=>{
  const url=origin+'/api/auth/admin-login'+suffix;
  for(const [headers,expected] of [[{origin},true],[{},false],[{origin:'https://foreign.invalid'},false],[{origin,'sec-fetch-site':'cross-site'},false],[{origin,'sec-fetch-site':'same-origin'},true]]){
   const r=req(url,'POST',headers);assert.equal(configuredAuthOrigin(r,origin)&&sameOriginPost(r),expected);
  }
 });
}
for(const [url,configured] of [[origin,''],[origin,undefined],[origin,origin+'/'],[origin,' '+origin],['http://test.pages.dev',origin],['https://test.pages.dev.evil.invalid',origin],['https://test.pages.dev:8443',origin],['https://foreign.invalid?origin='+origin,origin]])test('reject invalid origin '+String(url)+' '+String(configured),()=>assert.equal(configuredAuthOrigin(req(url),configured),false));
test('GET never passes POST guard',()=>assert.equal(sameOriginPost(req(origin+'/api/auth/admin-login?role=admin','GET',{origin})),false));
