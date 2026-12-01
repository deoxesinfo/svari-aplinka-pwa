import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {dispatch} from '../server/sa-v4-auth.ts';
import {readOverview} from '../workspace-v4/server/read-overview.ts';
import {readCoreWorkspace} from '../workspace-v4/server/read-core.ts';
import {writePerson} from '../workspace-v4/server/write-person.ts';
import {overviewDate} from '../workspace-v4/server/overview-contract.mjs';
const origin='https://test.pages.dev',email='admin@example.invalid',hash=s=>createHash('sha256').update(s).digest('hex'),password='Synthetic admin password ž';
function fixture(){const db=new DatabaseSync(':memory:');db.exec('PRAGMA foreign_keys=ON');for(const file of readdirSync('db/migrations').filter(x=>x.endsWith('.sql')).sort())db.exec(readFileSync('db/migrations/'+file,'utf8'));const binding={prepare(sql){const stmt={sql,args:[],first:async()=>db.prepare(sql).get()??null,bind(...args){return {sql,args,first:async()=>db.prepare(sql).get(...args)??null,all:async()=>({results:db.prepare(sql).all(...args)}),run:async()=>({success:true,meta:{changes:Number(db.prepare(sql).run(...args).changes)}})}}};return stmt},async batch(stmts){db.exec('BEGIN');try{const out=stmts.map(({sql,args})=>/^\s*SELECT\b/i.test(sql)?{success:true,results:db.prepare(sql).all(...args)}:({success:true,meta:{changes:Number(db.prepare(sql).run(...args).changes)}}));db.exec('COMMIT');return out}catch(e){db.exec('ROLLBACK');throw e}}};const env={SA_DB:binding,SA_V4_ORIGIN:origin,SA_V4_OWNER_EMAIL:email,SA_V4_AUTH_ENABLED:'true',SA_V4_BOOTSTRAP_ENABLED:'true',SA_LOGIN_RATE_SECRET:'ab'.repeat(32),SA_RESEND_API_KEY:'re_synthetic',SA_RESEND_FROM:'sender@example.invalid',SA_RESEND_VERIFIED_SENDER:'sender@example.invalid'};const call=(action,body,headers={},override={},method='POST',query='')=>dispatch({request:new Request(origin+'/api/auth/'+action+query,{method,headers:{'cf-connecting-ip':'192.0.2.1',...(method==='POST'?{origin}:{}),...(body===undefined?{}:{'content-type':'application/json'}),...headers},...(body===undefined?{}:{body:JSON.stringify(body)})}),env:{...env,...override}},action);return{db,env,call};}
const count=(f,t)=>f.db.prepare('select count(*) n from '+t).get().n;

const username='synthetic-admin',envCfg={SA_V4_ADMIN_MODE:'env',ADMIN_USERNAME:username,ADMIN_PASSWORD:password};
const attempt=(f,body={username,password},override={},headers={})=>f.call('admin-login',body,headers,{...envCfg,...override});
const check=(name,fn)=>test(name,async()=>{const f=fixture();try{await fn(f)}finally{f.db.close()}});
check('environment mode blocks email bootstrap even if old Resend configuration exists',async f=>{
 assert.deepEqual(await (await f.call('status',undefined,{},envCfg,'GET')).json(),{ok:true,enabled:true,bootstrapAvailable:false});
 assert.equal((await f.call('bootstrap',undefined,{},envCfg)).status,503);
 assert.equal((await f.call('login',{email,password},{},envCfg)).status,503);
 assert.equal((await f.call('admin-login',{username,password})).status,404);
 assert.equal(count(f,'sa_users'),0);
});
check('missing secret, disabled or weak password fail closed',async f=>{
 for(const cfg of [{ADMIN_PASSWORD:undefined},{ADMIN_USERNAME:undefined},{SA_LOGIN_RATE_SECRET:undefined},{SA_V4_AUTH_ENABLED:'false'},{ADMIN_PASSWORD:'short'}])assert.equal((await attempt(f,undefined,cfg)).status,503);
 assert.equal(count(f,'sa_users'),0);
});
check('exact origin and POST required',async f=>{
 assert.equal((await attempt(f,undefined,{}, {origin:'https://other.invalid'})).status,403);
 assert.equal((await f.call('admin-login',undefined,{},envCfg,'GET')).status,403);
 assert.equal(count(f,'sa_users'),0);
});
check('wrong username or password cannot provision',async f=>{
 assert.equal((await attempt(f,{username:'incorrect',password})).status,401);
 assert.equal((await attempt(f,{username,password:'wrong'})).status,401);
 assert.equal(count(f,'sa_users'),0);assert.equal(count(f,'sa_sessions'),0);
});
check('first correct login, opaque secure session, D1 access and logout, no mail or DB password',async f=>{
 const old=globalThis.fetch;globalThis.fetch=()=>{throw Error('network prohibited')};
 try{
  const response=await attempt(f);assert.equal(response.status,200);assert.deepEqual(await response.json(),{ok:true});
  const header=response.headers.get('set-cookie');assert.match(header,/^__Host-sa_session=[A-Za-z0-9_-]{43}; Path=\/; HttpOnly; Secure; SameSite=Strict; Max-Age=43200$/);
  const cookie=header.split(';')[0];assert.equal(f.db.prepare('select session_token_hash from sa_sessions').get().session_token_hash,hash(cookie.split('=')[1]));
  assert.equal(count(f,'sa_users'),1);assert.equal(count(f,'sa_account_tokens'),0);
  assert.deepEqual({...f.db.prepare('select email,password_hash,password_algorithm from sa_users').get()},{email:'cloudflare-admin@sa.invalid',password_hash:null,password_algorithm:null});
  const me=await f.call('access',undefined,{cookie},envCfg,'GET');assert.equal(me.status,200);assert.equal((await me.json()).role,'admin');
  assert.equal((await f.call('logout',undefined,{cookie},envCfg)).status,200);assert.equal((await f.call('access',undefined,{cookie},envCfg,'GET')).status,401);
  assert.equal((await attempt(f)).status,200);assert.equal(count(f,'sa_users'),1);
  assert.equal((await f.call('login',{email:'cloudflare-admin@sa.invalid',password},{},envCfg)).status,401);
 }finally{globalThis.fetch=old;}
});
check('password rotation affects future logins without changing identity',async f=>{
 assert.equal((await attempt(f)).status,200);const changed='Another synthetic password 123';
 assert.equal((await attempt(f,undefined,{ADMIN_PASSWORD:changed})).status,401);
 assert.equal((await attempt(f,{username,password:changed},{ADMIN_PASSWORD:changed})).status,200);
 assert.equal(count(f,'sa_users'),1);
});
check('nonempty database and incomplete migrations cannot be adopted',async f=>{
 f.db.prepare('insert into sa_organizations(id,name) values(?,?)').run('existing','Existing');
 assert.equal((await attempt(f)).status,503);assert.equal(count(f,'sa_organizations'),1);assert.equal(count(f,'sa_users'),0);
 f.db.exec("DELETE FROM sa_organizations; DELETE FROM sa_schema_versions WHERE version='0007'");
 assert.equal((await attempt(f)).status,503);assert.equal(count(f,'sa_organizations'),0);
});
check('suspended or demoted administrator is denied without creating a replacement',async f=>{
 assert.equal((await attempt(f)).status,200);f.db.exec("UPDATE sa_memberships SET role='worker'");
 assert.equal((await attempt(f)).status,503);assert.equal(count(f,'sa_users'),1);assert.equal(count(f,'sa_sessions'),1);
});
check('rate limit shared across guessed usernames',async f=>{
 for(let i=0;i<8;i++)assert.equal((await attempt(f,{username:'guess'+i,password:'wrong'})).status,401);
 const response=await attempt(f);assert.equal(response.status,429);assert.equal(response.headers.get('retry-after'),'600');assert.equal(count(f,'sa_users'),0);
});
check('invalid request fields and oversize inputs denied',async f=>{
 assert.equal((await attempt(f,{username,password,role:'admin'})).status,400);
 assert.equal((await attempt(f,{username,password:'x'.repeat(5000)})).status,400);assert.equal(count(f,'sa_users'),0);
});
test('existing screen supports username and email without embedding credentials',()=>{
 const app=readFileSync('site/app.js','utf8'),html=readFileSync('site/index.html','utf8');
 assert.match(app,/api\('admin-login','POST',\{username:identifier,password\}\)/);
 assert.match(app,/api\('login','POST',\{email:identifier,password\}\)/);
 assert.match(html,/id="email" type="text"/);
 // Only exact, public diagnostic codes may occur in browser source.
 const publicCodesOnly=value=>value.replace(/\b(?:ADMIN_USERNAME_INVALID|ADMIN_PASSWORD_INVALID)\b/g,'');
 const forbidden=/ADMIN_PASSWORD|ADMIN_USERNAME|localStorage|sessionStorage|document\.cookie/;
 assert.doesNotMatch(publicCodesOnly(app),forbidden);
 for(const sample of ['ADMIN_PASSWORD','env.ADMIN_USERNAME','localStorage','sessionStorage','document.cookie','ADMIN_PASSWORD_INVALID_BYPASS','ADMIN_USERNAME_INVALID = env.ADMIN_USERNAME'])assert.match(publicCodesOnly(sample),forbidden);
});

check('disabled environment status exposes only safe readiness code',async f=>{
 for(const [override,code] of [[{ADMIN_PASSWORD:undefined},'ADMIN_PASSWORD_INVALID'],[{SA_LOGIN_RATE_SECRET:'invalid'},'ADMIN_RATE_SECRET_INVALID'],[{SA_V4_AUTH_ENABLED:'false'},'AUTH_DISABLED'],[{ADMIN_USERNAME:'invalid name'},'ADMIN_USERNAME_INVALID'],[{SA_DB:undefined},'ADMIN_DB_MISSING']]){
  const r=await f.call('status',undefined,{}, {...envCfg,...override},'GET');assert.equal(r.status,200);assert.deepEqual(await r.json(),{ok:true,enabled:false,bootstrapAvailable:false,code});
 }
 assert.equal(count(f,'sa_users'),0);
});

check('diagnostic codes distinguish rejected config and unavailable throttle without identity writes',async f=>{
 const bad=await attempt(f,undefined,{SA_LOGIN_RATE_SECRET:'invalid'});assert.equal(bad.status,503);assert.equal((await bad.json()).code,'ADMIN_RATE_SECRET_INVALID');
 const blocked=await attempt(f,undefined,{}, {'cf-connecting-ip':''});assert.equal(blocked.status,503);assert.equal((await blocked.json()).code,'LOGIN_THROTTLE_UNAVAILABLE');
 assert.equal(count(f,'sa_users'),0);assert.equal(count(f,'sa_sessions'),0);
});
check('nonempty bootstrap is distinguished and never replaces an existing organization',async f=>{
 f.db.prepare('insert into sa_organizations(id,name) values(?,?)').run('existing','Existing');
 const r=await attempt(f);assert.equal(r.status,503);assert.equal((await r.json()).code,'LOGIN_BOOTSTRAP_BLOCKED');assert.equal(count(f,'sa_organizations'),1);assert.equal(count(f,'sa_users'),0);
});

check('denied GET status supplies bounded origin diagnostics; POST remains denied without details',async f=>{
 const configured='https://private-config.example.invalid';
 const r=await f.call('status',undefined,{}, {...envCfg,SA_V4_ORIGIN:configured},'GET');assert.equal(r.status,403);const d=await r.json();assert.equal(d.code,'ORIGIN_DENIED');assert.equal(d.originDiagnostic.revision,'origin-check-v2');assert.equal(d.originDiagnostic.reason,'ORIGIN_HOST_MISMATCH');assert.ok(!JSON.stringify(d).includes(configured));
 const denied=await attempt(f,undefined,{SA_V4_ORIGIN:configured});assert.equal(denied.status,403);assert.deepEqual(await denied.json(),{ok:false,code:'ORIGIN_DENIED'});assert.equal(count(f,'sa_users'),0);assert.equal(count(f,'sa_sessions'),0);
});

check('query parameters do not block normal admin login or change identity or role',async f=>{
 const q='?role=worker&username=other&token=synthetic&origin=https%3A%2F%2Fforeign.invalid';
 const call=(action,body,headers={},method='POST',override={})=>f.call(action,body,headers,{...envCfg,...override},method,q);
 const status=await call('status',undefined,{},'GET');assert.equal(status.status,200);assert.deepEqual(await status.json(),{ok:true,enabled:true,bootstrapAvailable:false});
 const unauth=await call('access',undefined,{},'GET');assert.equal(unauth.status,401);
 const wrong=await call('admin-login',{username,password:'wrong'});assert.equal(wrong.status,401);assert.equal(count(f,'sa_users'),0);
 for(const headers of [{origin:'https://foreign.invalid'},{'sec-fetch-site':'cross-site'}])assert.equal((await call('admin-login',{username,password},headers)).status,403);
 assert.equal((await call('admin-login',{username,password},{},'POST',{SA_V4_ORIGIN:'https://foreign.invalid'})).status,403);
 assert.equal((await call('admin-login',undefined,{},'GET')).status,403);
 assert.equal(count(f,'sa_sessions'),0);
 const login=await call('admin-login',{username,password});assert.equal(login.status,200);const cookie=login.headers.get('set-cookie').split(';')[0];
 const me=await call('access',undefined,{cookie},'GET');assert.equal(me.status,200);assert.equal((await me.json()).role,'admin');assert.equal(count(f,'sa_users'),1);
 assert.equal((await call('logout',undefined,{cookie,origin:'https://foreign.invalid'})).status,403);
 assert.equal((await call('logout',undefined,{cookie})).status,200);
 assert.equal((await call('access',undefined,{cookie},'GET')).status,401);
 for(const action of ['bootstrap','redeem'])assert.equal((await call(action)).status,403);
});

check('workspace overview requires existing admin session and isolates organization data',async f=>{
 const req=(cookie,method='GET',host=origin)=>readOverview({request:new Request(host+'/api/workspace/overview',{method,headers:cookie?{cookie}:{}}),env:{...f.env,...envCfg}});
 assert.equal((await req()).status,401);
 assert.equal((await req(undefined,'POST')).status,405);
 assert.equal((await req(undefined,'GET','https://foreign.invalid')).status,403);
 const login=await attempt(f);assert.equal(login.status,200);
 const cookie=login.headers.get('set-cookie').split(';')[0];
 const empty=await req(cookie);assert.equal(empty.status,200);assert.deepEqual((await empty.json()).summary,{all:0,done:0,pending:0,overdue:0});
 const org=f.db.prepare('select id from sa_organizations').get().id;
 f.db.prepare('insert into sa_organizations(id,name) values(?,?)').run('foreign','Other');
 const address=f.db.prepare('insert into sa_addresses(id,organization_id,data_json) values(?,?,?)');
 address.run('own-a',org,JSON.stringify({street:'Own',accessCode:'private'}));address.run('foreign-a','foreign',JSON.stringify({street:'Other'}));
 const job=f.db.prepare('insert into sa_jobs(id,organization_id,address_id,scheduled_date,data_json) values(?,?,?,?,?)');
 for(const [id,tenant,addr] of [['own-job',org,'own-a'],['foreign-job','foreign','foreign-a']])job.run(id,tenant,addr,overviewDate(),JSON.stringify({type:'laiptine',priority:'vidutine',instructions:'private'}));
 const result=await req(cookie);assert.equal(result.status,200);const data=await result.json();assert.deepEqual(data.summary,{all:1,done:0,pending:1,overdue:0});assert.equal(data.jobs[0].street,'Own');assert.equal(data.jobs[0].accessCode,undefined);assert.equal(data.jobs[0].instructions,undefined);assert.ok(!JSON.stringify(data).includes('foreign-job'));
 f.db.exec("UPDATE sa_memberships SET role='worker'");assert.equal((await req(cookie)).status,403);
 f.db.exec("UPDATE sa_sessions SET revoked_at='2026-12-01T00:00:00Z'");assert.equal((await req(cookie)).status,401);
});

check('staged core snapshot uses authenticated tenant, canonical relations, full tombstones and fails closed',async f=>{
 const req=(cookie,host=origin,method='GET')=>readCoreWorkspace({request:new Request(host+'/api/workspace/core',{method,headers:cookie?{cookie}:{}}),env:{...f.env,...envCfg}});
 assert.equal((await req()).status,401);
 assert.equal((await req(undefined,origin,'POST')).status,405);
 assert.equal((await req(undefined,'https://foreign.invalid')).status,403);
 const login=await attempt(f);assert.equal(login.status,200);
 const cookie=login.headers.get('set-cookie').split(';')[0];
 const empty=await req(cookie);assert.equal(empty.status,200);
 const initial=await empty.json();
 for(const key of ['people','addresses','jobs','recruitmentLinks','schedules','workers'])assert.deepEqual(initial[key],[]);
 assert.equal(initial.photoAvailability,'not_migrated');
 const org=f.db.prepare('select id from sa_organizations').get().id;
 f.db.prepare('insert into sa_organizations(id,name) values(?,?)').run('other','Other');
 const time='2026-12-01T10:00:00.000Z';
 const pp=f.db.prepare('insert into sa_people(id,organization_id,data_json,status) values(?,?,?,?)');
 const aa=f.db.prepare('insert into sa_addresses(id,organization_id,data_json,status) values(?,?,?,?)');
 const jj=f.db.prepare('insert into sa_jobs(id,organization_id,address_id,data_json,scheduled_date,status,deleted_at) values(?,?,?,?,?,?,?)');
 for(const [id,tenant] of [['own',org],['foreign','other']]){
  pp.run(id+'-p',tenant,JSON.stringify({name:id,role:'darbuotojas',createdAt:time,employeeCode:'0001'}),'aktyvus');
  aa.run(id+'-a',tenant,JSON.stringify({street:id,city:'Vilnius',type:'abu',entrances:1,createdAt:time}),'naujas');
  jj.run(id+'-j',tenant,id+'-a',JSON.stringify({type:'laiptine',priority:'vidutine',worker:id,createdAt:time,assignedPersonId:'forged'}),'2026-12-01','laukia',null);
  f.db.prepare('insert into sa_job_account_assignments(organization_id,job_id,person_id) values(?,?,?)').run(tenant,id+'-j',id+'-p');
  f.db.prepare('insert into sa_recruitment_links(id,organization_id,data_json) values(?,?,?)').run(id+'-l',tenant,JSON.stringify({title:id,url:'https://example.invalid'}));
  f.db.prepare('insert into sa_schedule_rules(id,organization_id,address_id,person_id,recurrence,service_types,stair_days,yard_days,start_date,travel_mode,company_pass) values(?,?,?,?,?,?,?,?,?,?,?)').run(id+'-s',tenant,id+'-a',id+'-p','weekly','["laiptine"]','[1]','[]','2026-12-01','self',0);
 }
 jj.run('own-deleted',org,'own-a',JSON.stringify({type:'laiptine',priority:'vidutine',worker:'own',createdAt:time}),'2026-12-01','laukia',time);
 const result=await req(cookie);assert.equal(result.status,200);
 const data=await result.json();assert.equal(data.people.length,1);assert.equal(data.addresses.length,1);assert.equal(data.jobs.length,2);assert.equal(data.recruitmentLinks.length,1);assert.equal(data.schedules.length,1);
 assert.equal(data.jobs.find(j=>j.id==='own-j').assignedPersonId,'own-p');assert.equal(data.jobs.find(j=>j.id==='own-deleted').deletedAt,time);assert.equal(data.people[0].employeeCode,'0001');
 assert.ok(!JSON.stringify(data).includes('foreign'));assert.ok(!JSON.stringify(data).includes('forged'));
 f.db.prepare("UPDATE sa_people SET data_json='{}' WHERE id=?").run('own-p');
 assert.equal((await req(cookie)).status,503);
 f.db.exec("UPDATE sa_memberships SET role='worker'");assert.equal((await req(cookie)).status,403);
 f.db.exec("UPDATE sa_sessions SET revoked_at='2026-12-01T00:00:00Z'");assert.equal((await req(cookie)).status,401);
});

check('staged person writes require admin, retain history, enforce revision and audit atomically',async f=>{
 const req=(cookie,data,host=origin,headers={})=>writePerson({request:new Request(host+'/api/workspace/people',{method:'POST',headers:{origin:host,'content-type':'application/json',...(cookie?{cookie}:{}),...headers},body:JSON.stringify(data)}),env:{...f.env,...envCfg}});
 const draft={name:'Test Žana',role:'darbuotojas',status:'aktyvus',employeeCode:'0001',showPersonnelGroup:false,startedAt:'2026-01-01'};
 const command={action:'create',data:draft};
 assert.equal((await req(undefined,command)).status,401);
 const login=await attempt(f);assert.equal(login.status,200);const cookie=login.headers.get('set-cookie').split(';')[0];
 assert.equal((await req(cookie,command,'https://foreign.invalid')).status,403);
 assert.equal((await req(cookie,command,origin,{'sec-fetch-site':'cross-site'})).status,403);
 assert.equal((await req(cookie,{...command,data:{...draft,role:'admin'}})).status,400);
 const added=await req(cookie,command);assert.equal(added.status,201);const p=(await added.json()).person;
 assert.equal(p.employeeCode,'0001');assert.equal(p.showPersonnelGroup,false);assert.equal(count(f,'sa_people'),1);
 assert.equal((await req(cookie,command)).status,409);
 assert.equal((await req(cookie,{action:'update',id:p.id,expectedUpdatedAt:'stale',data:draft})).status,409);
 const arch=await req(cookie,{action:'archive',id:p.id,expectedUpdatedAt:p.updatedAt,endedAt:'2026-11-01'});
 assert.equal(arch.status,200);const ended=(await arch.json()).person;
 assert.equal(ended.id,p.id);assert.equal(ended.status,'nebedirba');assert.equal(ended.employmentPeriods[0].endedAt,'2026-11-01');
 const reh=await req(cookie,{action:'update',id:p.id,expectedUpdatedAt:ended.updatedAt,data:{...draft,startedAt:'2026-12-01'}});
 assert.equal(reh.status,200);const back=(await reh.json()).person;
 assert.equal(back.id,p.id);assert.equal(back.createdAt,p.createdAt);assert.equal(back.employmentPeriods.length,2);
 assert.equal(f.db.prepare("select count(*) n from sa_activity_log where subject_type='person'").get().n,3);
 assert.equal(count(f,'sa_people'),1);assert.equal(count(f,'sa_users'),1);
 const org=f.db.prepare('select id from sa_organizations').get().id;
 f.db.prepare('insert into sa_addresses(id,organization_id,data_json) values(?,?,?)').run('linked-a',org,'{}');
 f.db.prepare('insert into sa_address_assignments(id,organization_id,address_id,person_id) values(?,?,?,?)').run('linked-assignment',org,'linked-a',p.id);
 const linked=await req(cookie,{action:'archive',id:p.id,expectedUpdatedAt:back.updatedAt,endedAt:'2026-12-01'});
 assert.equal(linked.status,409);
 assert.equal(f.db.prepare("select count(*) n from sa_activity_log where subject_type='person'").get().n,3);
 f.db.exec("UPDATE sa_memberships SET role='worker'");assert.equal((await req(cookie,command)).status,403);
 f.db.exec("UPDATE sa_sessions SET revoked_at='2026-12-01T00:00:00Z'");assert.equal((await req(cookie,command)).status,401);
});
