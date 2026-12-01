import test from 'node:test';
import assert from 'node:assert/strict';
import {originDiagnostic} from '../server/security/origin-diagnostic.ts';
const alias='https://feat-sa-v4-cloudflare-native.svari-aplinka-pwa.pages.dev';
const alternate='https://851ceb0c.svari-aplinka-pwa.pages.dev';
const run=(url,value)=>originDiagnostic(new Request(url),{SA_V4_ORIGIN:value});
const path='/api/auth/status';
for(const [name,url,value,reason] of [
 ['different host',alternate+path,alias,'ORIGIN_HOST_MISMATCH'],
 ['query on mismatched host',alternate+path+'?probe=1',alias,'ORIGIN_HOST_MISMATCH'],
 ['non-HTTPS',alias.replace('https:','http:')+path,alias,'ORIGIN_HTTPS_REQUIRED'],
 ['missing config',alias+path,undefined,'ORIGIN_CONFIG_MISSING'],
 ['empty config',alias+path,'','ORIGIN_CONFIG_MISSING'],
 ['trailing slash',alias+path,alias+'/','ORIGIN_CONFIG_NOT_CANONICAL'],
 ['whitespace',alias+path,' '+alias,'ORIGIN_CONFIG_NOT_CANONICAL'],
 ['invalid config',alias+path,'not-an-origin','ORIGIN_CONFIG_NOT_CANONICAL'],
 ['path in config',alias+path,alias+'/foo','ORIGIN_CONFIG_NOT_CANONICAL'],
 ['canonical different config',alias+path,alternate,'ORIGIN_HOST_MISMATCH']
])test(name,()=>assert.equal(run(url,value).reason,reason));
test('safe project alias comparisons',()=>{const result=run(alternate+path,alias);assert.deepEqual(result,{revision:'origin-check-v2',reason:'ORIGIN_HOST_MISMATCH',requestOrigin:alternate,configuredMatchesPreviewAlias:true,requestMatchesPreviewAlias:false});});
test('no disclosure of config or untrusted origin',()=>{const secret='https://synthetic-private.invalid';const r=run('https://evil.invalid'+path,secret);assert.equal(r.requestOrigin,'OTHER');assert.equal(r.configuredMatchesPreviewAlias,false);assert.ok(!JSON.stringify(r).includes(secret));assert.ok(!JSON.stringify(r).includes('evil.invalid'));});
test('suffix lookalike or non-default port not disclosed',()=>{for(const u of ['https://svari-aplinka-pwa.pages.dev.evil.invalid','https://svari-aplinka-pwa.pages.dev:8443'])assert.equal(run(u+path,alias).requestOrigin,'OTHER');});
