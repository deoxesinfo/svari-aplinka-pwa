import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {notificationWorkspaceAfterLogin,loginRedirectForNotification} from '../site/notification-navigation.mjs';
const source=readFileSync('site/app.js','utf8').replace("import {notificationWorkspaceAfterLogin} from './notification-navigation.mjs';",'');
const health={ok:true,version:'4.0.0-p3'},enabled={ok:true,enabled:true,bootstrapAvailable:false};
const response=(status,data)=>({status,json:async()=>data});
async function fixture({healthResult=response(200,health),statusResult=response(200,enabled),loginResult=response(200,{ok:true}),accessResult=response(401,{ok:false}),networkError=false,pathname='/',hostname='feat-sa-v4-photo-ui.svari-aplinka-pwa.pages.dev',initiallyLogged=false,hash='',infoResult=response(200,{ok:true,email:'worker@example.com',displayName:'TEST'})}={}){
 const elements=new Map();const make=()=>({disabled:false,hidden:false,textContent:'',value:'',handlers:{},addEventListener(n,fn){this.handlers[n]=fn;}});
 const get=id=>{if(!elements.has(id))elements.set(id,make());return elements.get(id);};
 const loginField=make(),activateField=make(),button=make();loginField.closest=()=>null;activateField.closest=()=>get('activate-view');get('login-form').querySelector=()=>button;get('activate-view').querySelector=()=>make();
 const calls=[],redirects=[];let logged=initiallyLogged;
 const fetch=async(path,opts)=>{calls.push({path,method:opts.method||'GET',body:opts.body});assert.ok(path.startsWith('/api/'));if(path==='/api/health')return healthResult;if(path==='/api/auth/status')return statusResult;if(path==='/api/auth/invite-info'||path==='/api/auth/reset-info')return infoResult;if(path==='/api/auth/redeem'||path==='/api/auth/reset'){logged=true;return response(200,{ok:true,email:'worker@example.com'});}if(path==='/api/auth/access')return logged?accessResult:response(401,{ok:false});if(path==='/api/auth/admin-login'||path==='/api/auth/login'){if(networkError)throw Error('network');logged=loginResult.status===200;return loginResult;}if(path==='/api/auth/logout'){logged=false;return response(200,{ok:true});}throw Error('unexpected path');};
 const context=vm.createContext({document:{getElementById:get,querySelectorAll:()=>[loginField,activateField]},location:{pathname,hostname,hash,replace:path=>redirects.push(path)},history:{replaceState(){}},navigator:{},window:{isSecureContext:false},fetch,AbortController,setTimeout,clearTimeout,URLSearchParams,notificationWorkspaceAfterLogin});
 await vm.runInContext('(async()=>{'+source+'\n})()',context);
 const submit=async(identifier='synthetic-admin')=>{get('email').value=identifier;get('password').value='synthetic password';get('login-form').handlers.submit({preventDefault(){}});for(let i=0;i<100&&loginField.disabled;i++)await new Promise(r=>setImmediate(r));assert.equal(loginField.disabled,false);};
 return{get,loginField,activateField,button,calls,submit,redirects};
}
const badOrigin=response(403,{ok:false,code:'ORIGIN_DENIED'});
test('origin denied leaves login editable and shows exact safe error',async()=>{const f=await fixture({statusResult:badOrigin,loginResult:badOrigin});assert.equal(f.loginField.disabled,false);assert.equal(f.button.disabled,false);assert.match(f.get('status').textContent,/ORIGIN_DENIED/);await f.submit();assert.match(f.get('status').textContent,/ORIGIN_DENIED/);assert.equal(f.get('password').value,'');assert.equal(f.get('dashboard-view').hidden,true);assert.equal(f.calls.filter(c=>c.method==='POST').length,1);});
test('D1 failure never locks login or unlocks activation',async()=>{const f=await fixture({healthResult:response(503,{ok:false}),loginResult:response(503,{ok:false,code:'LOGIN_UNAVAILABLE'})});assert.equal(f.loginField.disabled,false);assert.equal(f.activateField.disabled,true);assert.match(f.get('status').textContent,/D1.*503/);await f.submit();assert.match(f.get('status').textContent,/LOGIN_UNAVAILABLE/);assert.equal(f.get('dashboard-view').hidden,true);});
test('disabled configuration is reported without exposing secrets',async()=>{const f=await fixture({statusResult:response(200,{ok:true,enabled:false,bootstrapAvailable:false,code:'ADMIN_CONFIG_INVALID'}),loginResult:response(503,{ok:false,code:'LOGIN_UNAVAILABLE'})});assert.equal(f.button.disabled,false);assert.match(f.get('status').textContent,/ADMIN_CONFIG_INVALID/);await f.submit();assert.match(f.get('status').textContent,/LOGIN_UNAVAILABLE/);});
test('invalid credentials and rate limits preserve editable form',async()=>{for(const [code,expected] of [[401,/Neteisingi/],[429,/Per daug/]]){const f=await fixture({loginResult:response(code,{ok:false})});await f.submit();assert.match(f.get('status').textContent,expected);assert.equal(f.get('dashboard-view').hidden,true);}});
test('login success requires access confirmation and a server role',async()=>{const f=await fixture({statusResult:badOrigin,accessResult:response(200,{ok:true,role:'admin',user:{displayName:'Administratorius',email:'cloudflare-admin@sa.invalid'}})});await f.submit();assert.equal(f.get('dashboard-view').hidden,false);assert.deepEqual(f.redirects,['/workspace/']);assert.match(f.get('status').textContent,/Atidaroma valdymo panelė/);const denied=await fixture();await denied.submit();assert.equal(denied.get('dashboard-view').hidden,true);assert.match(denied.get('status').textContent,/Sesijos patvirtinti nepavyko/);});
test('unknown errors and network loss never reveal raw errors or retry POST',async()=>{for(const config of [{loginResult:response(502,{code:'private-error'})},{networkError:true}]){const f=await fixture(config);await f.submit();assert.doesNotMatch(f.get('status').textContent,/private-error/);assert.equal(f.calls.filter(c=>c.method==='POST').length,1);assert.equal(f.get('dashboard-view').hidden,true);}});
test('employee email goes to existing endpoint, no token or public access bypass',async()=>{const f=await fixture({loginResult:response(401,{ok:false})});await f.submit('worker@example.invalid');const post=f.calls.find(c=>c.method==='POST');assert.equal(post.path,'/api/auth/login');assert.deepEqual(JSON.parse(post.body),{email:'worker@example.invalid',password:'synthetic password'});assert.equal(f.activateField.disabled,true);});

test('specific configuration and runtime errors are visible without raw exception content',async()=>{for(const code of ['ADMIN_DB_MISSING','ADMIN_USERNAME_INVALID','ADMIN_PASSWORD_INVALID','ADMIN_RATE_SECRET_INVALID','LOGIN_THROTTLE_UNAVAILABLE','LOGIN_CRYPTO_UNAVAILABLE','LOGIN_SESSION_UNAVAILABLE','LOGIN_D1_LOOKUP_UNAVAILABLE','LOGIN_D1_SESSION_UNAVAILABLE','LOGIN_D1_BOOTSTRAP_UNAVAILABLE','LOGIN_BOOTSTRAP_BLOCKED']){const f=await fixture({loginResult:response(503,{ok:false,code,private:'never show this'})});await f.submit();assert.ok(f.get('status').textContent.includes(code));assert.doesNotMatch(f.get('status').textContent,/never show this/);assert.equal(f.get('dashboard-view').hidden,true);}});

test('password eye is local-only, masks on submit and page hide',()=>{
 const html=readFileSync('site/index.html','utf8'),js=readFileSync('site/password-visibility.js','utf8');
 assert.match(html,/id="password" type="password"/);assert.match(html,/id="password-toggle" class="password-toggle" type="button"/);
 const handlers={},attrs={},password={type:'password',value:'synthetic password'},toggle={hidden:true,setAttribute:(k,v)=>attrs[k]=v,addEventListener:(k,fn)=>handlers[k]=fn},form={addEventListener:(k,fn,capture)=>{assert.equal(capture,true);handlers[k]=fn;}};
 const document={hidden:false,getElementById:id=>({password,'password-toggle':toggle,'login-form':form}[id]),addEventListener:(k,fn)=>handlers[k]=fn};
 vm.runInNewContext(js,{document,window:{addEventListener:(k,fn)=>handlers[k]=fn}});
 assert.equal(toggle.hidden,false);assert.equal(password.type,'password');handlers.click();assert.equal(password.type,'text');assert.equal(attrs['aria-pressed'],'true');assert.equal(password.value,'synthetic password');
 handlers.submit();assert.equal(password.type,'password');handlers.click();document.hidden=true;handlers.visibilitychange();assert.equal(password.type,'password');handlers.click();handlers.pagehide();assert.equal(password.type,'password');
 assert.doesNotMatch(js,/fetch\(|localStorage|sessionStorage|document\.cookie|\.value\b/);
});

test('already authenticated session goes directly to same-origin workspace',async()=>{const f=await fixture({initiallyLogged:true,accessResult:response(200,{ok:true,role:'admin',user:{displayName:'TEST'}})});assert.deepEqual(f.redirects,['/workspace/']);assert.equal(f.calls.filter(c=>c.method==='POST').length,0);});
test('unknown role and denied access cannot redirect',async()=>{for(const r of [response(200,{ok:true,role:'owner',user:{displayName:'TEST'}}),response(401,{ok:false})]){const f=await fixture({accessResult:r});await f.submit();assert.deepEqual(f.redirects,[]);}});
test('only exact preview host shows TEST badge; manual dashboard link removed',async()=>{for(const [hostname,hidden] of [['feat-sa-v4-photo-ui.svari-aplinka-pwa.pages.dev',false],['svari-aplinka-pwa.pages.dev',true],['example.invalid',true]]){const f=await fixture({hostname});assert.equal(f.get('preview-tag').hidden,hidden);}const html=readFileSync('site/index.html','utf8');assert.doesNotMatch(html,/Atidaryti originalią|Origin check|V4\.0 · PREVIEW/);});

test('activation requires valid verified token and never falls back to normal login',async()=>{
 const hash='#token='+'a'.repeat(43);
 const f=await fixture({pathname:'/account/activate',hash});
 assert.equal(f.get('activate-view').hidden,false);assert.equal(f.get('login-view').hidden,true);
 assert.equal(f.get('activation-email').value,'worker@example.com');assert.equal(f.activateField.disabled,false);
 assert.deepEqual(f.calls.filter(c=>c.method==='POST').map(c=>c.path),['/api/auth/invite-info']);
 const denied=await fixture({pathname:'/account/activate',hash,infoResult:response(400,{ok:false})});
 assert.equal(denied.activateField.disabled,true);assert.equal(denied.get('login-view').hidden,true);
 const missing=await fixture({pathname:'/account/activate'});
 assert.equal(missing.activateField.disabled,true);assert.equal(missing.calls.filter(c=>c.method==='POST').length,0);
});

test('activation creates session without second password login and redirects once',async()=>{
 const f=await fixture({pathname:'/account/activate',hash:'#token='+'a'.repeat(43),accessResult:response(200,{ok:true,role:'worker',user:{displayName:'TEST'}})});
 f.get('new-password').value='a'.repeat(12);f.get('confirm-password').value='a'.repeat(12);
 f.get('activate-form').handlers.submit({preventDefault(){}});
 for(let i=0;i<100&&!f.redirects.length;i++)await new Promise(r=>setImmediate(r));
 assert.deepEqual(f.redirects,['/workspace/']);assert.deepEqual(f.calls.filter(c=>c.method==='POST').map(c=>c.path),['/api/auth/invite-info','/api/auth/redeem']);
});

test('V4.5.52 invitation and reset fields fail closed on 503; successful readiness allows verified link',async()=>{for(const [pathname,info] of [['/account/activate','/api/auth/invite-info'],['/account/reset','/api/auth/reset-info']]){const hash='#token='+'a'.repeat(43);const unavailable=await fixture({pathname,hash,healthResult:response(503,{ok:false})});assert.equal(unavailable.activateField.disabled,true);assert.match(unavailable.get('status').textContent,/D1.*503/);assert.equal(unavailable.calls.filter(c=>c.method==='POST').length,0);const valid=await fixture({pathname,hash});assert.equal(valid.activateField.disabled,false);assert.deepEqual(valid.calls.filter(c=>c.method==='POST').map(c=>c.path),[info]);const failed=await fixture({pathname,hash,infoResult:response(503,{ok:false,code:'REDEMPTION_UNCONFIRMED'})});assert.equal(failed.activateField.disabled,true);assert.match(failed.get('status').textContent,/REDEMPTION_UNCONFIRMED/);assert.doesNotMatch(failed.get('status').textContent,/jau panaudotas/);}});
test('V4.5.52 reset verifies purpose, redeems once and opens confirmed session',async()=>{const f=await fixture({pathname:'/account/reset',hash:'#token='+'a'.repeat(43),accessResult:response(200,{ok:true,role:'worker',user:{displayName:'TEST'}})});f.get('new-password').value='a'.repeat(12);f.get('confirm-password').value='a'.repeat(12);f.get('activate-form').handlers.submit({preventDefault(){}});for(let i=0;i<100&&!f.redirects.length;i++)await new Promise(r=>setImmediate(r));assert.deepEqual(f.redirects,['/workspace/']);assert.deepEqual(f.calls.filter(c=>c.method==='POST').map(c=>c.path),['/api/auth/reset-info','/api/auth/reset']);});

test('notification destination survives unauthenticated login and existing authenticated session',async()=>{
 const id='12345678-1234-4234-8234-123456789012',target='/workspace/#/darbuotojai?skelbimai=1&skelbimas='+id,hash=loginRedirectForNotification(target.slice('/workspace/'.length)).slice(1),accessResult=response(200,{ok:true,role:'admin',user:{displayName:'TEST'}});
 const f=await fixture({hash,accessResult});assert.deepEqual(f.redirects,[]);await f.submit();assert.deepEqual(f.redirects,[target]);
 const g=await fixture({hash,accessResult,initiallyLogged:true});assert.deepEqual(g.redirects,[target]);
});
test('notification destination never bypasses failed authentication or redirects off origin',async()=>{
 const hash='#notification='+encodeURIComponent('/workspace/#/paskyra');
 const f=await fixture({hash,loginResult:response(401,{ok:false})});await f.submit();assert.deepEqual(f.redirects,[]);
 for(const path of ['https://evil.invalid','//evil.invalid','/workspace/#/nustatymai','/workspace/#/paskyra?token=x']){
  const g=await fixture({hash:'#notification='+encodeURIComponent(path),initiallyLogged:true,accessResult:response(200,{ok:true,role:'worker',user:{displayName:'TEST'}})});assert.deepEqual(g.redirects,['/workspace/']);
 }
});
