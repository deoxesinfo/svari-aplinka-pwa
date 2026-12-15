import {employeeTabelisHandler as qaEmployeeHandler} from "../workspace-v4/server/employee-tabelis-handler.ts";
import {employeeReport as qaEmployeeReport} from "../workspace-v4/src/lib/employee-tabelis.mjs";
import {makeTabelis as qaAddressReport,summaryRows as qaSummaryRows} from "../workspace-v4/src/lib/tabelis-report.mjs";
import {dcControlScopes} from "../workspace-v4/server/dc-control-scopes.ts";
import {dcPersonnelGrants} from "../workspace-v4/server/dc-personnel-grants.ts";
import {objectPlanMedia} from '../workspace-v4/server/object-plan-media.ts';
import {fenceInstallSql} from "../research/sa-mailbox-fence/mailbox-fence-prototype.mjs";
import {MAILBOX_TABLES} from "../research/sa-mailbox-fence/mailbox-fence-transition.mjs";
import {writeMailboxBatch} from "../workspace-v4/server/mailbox-fence-writer.mjs";
import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {dispatch} from '../server/sa-v4-auth.ts';
import {readOverview} from '../workspace-v4/server/read-overview.ts';
import {messages} from '../workspace-v4/server/messages.ts';
import {readHistory} from '../workspace-v4/server/read-history.ts';
import {readCoreWorkspace} from '../workspace-v4/server/read-core.ts';
import {writePerson} from '../workspace-v4/server/write-person.ts';
import {writeCore} from '../workspace-v4/server/write-core.ts';
import {writeSchedule} from '../workspace-v4/server/write-schedule.ts';
import {readCorePage} from '../workspace-v4/server/read-core-page.ts';
import {tabelisHandler} from "../workspace-v4/server/tabelis-handler.ts";
import {writeRecruitment} from '../workspace-v4/server/write-recruitment.ts';
import {adReminders} from '../workspace-v4/server/ad-reminders.ts';
import {accountAdmin} from '../workspace-v4/server/account-admin.ts';
import {writeScopedCore} from "../workspace-v4/server/write-scoped-core.ts";
import {readScopedCore} from '../workspace-v4/server/read-scoped-core.ts';
import {staffEligibility,staffPreviewOnly} from '../workspace-v4/server/staff-preview-guard.ts';
import {CORE_PREVIEW_ORIGIN,corePreviewAllowed,previewOnly} from '../workspace-v4/server/core-preview-guard.ts';
import {overviewDate} from '../workspace-v4/server/overview-contract.mjs';
const origin='https://test.pages.dev',email='admin@example.invalid',hash=s=>createHash('sha256').update(s).digest('hex'),password='Synthetic admin password ž';
function fixture(){const db=new DatabaseSync(':memory:');db.exec('PRAGMA foreign_keys=ON');for(const file of readdirSync('db/migrations').filter(x=>x.endsWith('.sql')).sort())db.exec(readFileSync('db/migrations/'+file,'utf8'));const binding={prepare(sql){const stmt={sql,args:[],first:async()=>db.prepare(sql).get()??null,bind(...args){return {sql,args,first:async()=>db.prepare(sql).get(...args)??null,all:async()=>({success:true,results:db.prepare(sql).all(...args)}),run:async()=>({success:true,meta:{changes:Number(db.prepare(sql).run(...args).changes)}})}}};return stmt},async batch(stmts){db.exec('BEGIN');try{const out=stmts.map(({sql,args})=>{
 if(/^\s*SELECT\b/i.test(sql)||sql.startsWith('WITH permitted AS MATERIALIZED (')||sql.startsWith('WITH actor AS (')&&sql.includes(', selected AS ('))return {success:true,results:db.prepare(sql).all(...args)};
 if(/\bRETURNING\s+id\s*$/i.test(sql)){const results=db.prepare(sql).all(...args);return {success:true,results,meta:{changes:Number(db.prepare('SELECT changes() AS n').get().n)}};}
 return {success:true,meta:{changes:Number(db.prepare(sql).run(...args).changes)}};
 });db.exec('COMMIT');return out}catch(e){db.exec('ROLLBACK');throw e}}};const env={SA_DB:binding,SA_V4_ORIGIN:origin,SA_V4_OWNER_EMAIL:email,SA_V4_AUTH_ENABLED:'true',SA_V4_BOOTSTRAP_ENABLED:'true',SA_LOGIN_RATE_SECRET:'ab'.repeat(32),SA_RESEND_API_KEY:'re_synthetic',SA_RESEND_FROM:'sender@example.invalid',SA_RESEND_VERIFIED_SENDER:'sender@example.invalid'};const call=(action,body,headers={},override={},method='POST',query='')=>dispatch({request:new Request(origin+'/api/auth/'+action+query,{method,headers:{'cf-connecting-ip':'192.0.2.1',...(method==='POST'?{origin}:{}),...(body===undefined?{}:{'content-type':'application/json'}),...headers},...(body===undefined?{}:{body:JSON.stringify(body)})}),env:{...env,...override}},action);return{db,env,call};}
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
 assert.equal(linked.status,409);assert.equal((await linked.json()).code,'PERSON_LINKED_ADDRESSES');
 assert.equal(f.db.prepare("select count(*) n from sa_activity_log where subject_type='person'").get().n,3);
 assert.equal((await req(cookie,{action:'purge',id:p.id,expectedUpdatedAt:back.updatedAt,confirmation:'PAŠALINTI'})).status,409);
 f.db.exec("UPDATE sa_memberships SET role='worker'");assert.equal((await req(cookie,command)).status,403);
 f.db.exec("UPDATE sa_sessions SET revoked_at='2026-12-01T00:00:00Z'");assert.equal((await req(cookie,command)).status,401);
});

check('staged address/job commands preserve tenant isolation, assignment, history and archive cascade',async f=>{
 const req=(cookie,entity,data,host=origin,headers={})=>writeCore({request:new Request(host+'/api/workspace/'+entity,{method:'POST',headers:{origin:host,'content-type':'application/json',...(cookie?{cookie}:{}),...headers},body:JSON.stringify(data)}),env:{...f.env,...envCfg}},entity);
 const personReq=(cookie,data)=>writePerson({request:new Request(origin+'/api/workspace/people',{method:'POST',headers:{origin,'content-type':'application/json',cookie},body:JSON.stringify(data)}),env:{...f.env,...envCfg}});
 const addr={street:'Sintetinis objektas 1',city:'Kaunas',type:'abu',status:'aktyvus',entrances:1,instructions:'Test',accessCode:'0001'};
 assert.equal((await req(undefined,'addresses',{action:'create',data:addr})).status,401);
 const login=await attempt(f);assert.equal(login.status,200);const cookie=login.headers.get('set-cookie').split(';')[0];
 assert.equal((await req(cookie,'addresses',{action:'create',data:addr},'https://foreign.invalid')).status,403);
 assert.equal((await req(cookie,'addresses',{action:'create',data:addr},origin,{'sec-fetch-site':'cross-site'})).status,403);
 const pRes=await personReq(cookie,{action:'create',data:{name:'Test worker',role:'darbuotojas',status:'aktyvus',startedAt:'2026-01-01'}});
 assert.equal(pRes.status,201);const person=(await pRes.json()).person;
 const add=await req(cookie,'addresses',{action:'create',data:addr});assert.equal(add.status,201);const a=(await add.json()).item;
 assert.equal(a.accessCode,'0001');assert.equal(a.street,addr.street);
 const org=f.db.prepare('select id from sa_organizations').get().id;
 f.db.prepare('insert into sa_organizations(id,name) values(?,?)').run('other','Other');
 f.db.prepare('insert into sa_addresses(id,organization_id,data_json,status) values(?,?,?,?)').run('foreign-a','other',JSON.stringify({...addr,street:'Foreign',createdAt:'2026-12-01T10:00:00.000Z'}),'aktyvus');
 const day=overviewDate(),j={addressId:a.id,type:'laiptine',assignedPersonId:person.id,date:day,priority:'vidutine',status:'laukia',notes:''};
 assert.equal((await req(cookie,'jobs',{action:'create',data:{...j,addressId:'foreign-a'}})).status,400);
 assert.equal((await req(cookie,'jobs',{action:'create',data:{...j,gpsVerification:{passed:true}}})).status,400);
 async function make(data){const r=await req(cookie,'jobs',{action:'create',data});assert.equal(r.status,201);return (await r.json()).item;}
 const future=await make(j),past=await make({...j,date:'2000-01-01'}),done=await make({...j,status:'atlikta'}),manual=await make(j),deleted=await make(j);
 assert.equal(future.worker,person.name);assert.equal(future.assignedPersonId,person.id);assert.equal(future.instructions,'Test');
 assert.equal(f.db.prepare('SELECT person_id FROM sa_job_account_assignments WHERE organization_id=? AND job_id=?').get(org,future.id).person_id,person.id);
 assert.equal((await req(cookie,'jobs',{action:'archive',id:manual.id,expectedUpdatedAt:manual.updatedAt})).status,200);
 assert.equal((await req(cookie,'jobs',{action:'delete',id:deleted.id,expectedUpdatedAt:deleted.updatedAt})).status,200);
 assert.equal((await req(cookie,'addresses',{action:'update',id:a.id,expectedUpdatedAt:'stale',data:addr})).status,409);
 const arch=await req(cookie,'addresses',{action:'archive',id:a.id,expectedUpdatedAt:a.updatedAt});assert.equal(arch.status,200);
 const suspended=await arch.json();assert.equal(suspended.affectedJobs,1);
 const archived=suspended.item;
 const getJob=id=>f.db.prepare('SELECT * FROM sa_jobs WHERE organization_id=? AND id=?').get(org,id);
 assert.equal(getJob(future.id).archived_at,archived.archivedAt);assert.equal(JSON.parse(getJob(future.id).data_json).archivedByAddressAt,archived.archivedAt);
 assert.equal(getJob(past.id).archived_at,null);assert.equal(getJob(done.id).archived_at,null);assert.ok(getJob(manual.id).archived_at);assert.ok(getJob(deleted.id).deleted_at);
 assert.equal((await req(cookie,'jobs',{action:'create',data:j})).status,400);
 const restored=await req(cookie,'addresses',{action:'restore',id:a.id,expectedUpdatedAt:archived.updatedAt});assert.equal(restored.status,200);assert.equal((await restored.json()).affectedJobs,1);
 assert.equal(getJob(future.id).archived_at,null);assert.equal(getJob(past.id).archived_at,null);assert.ok(getJob(manual.id).archived_at);assert.ok(getJob(deleted.id).deleted_at);
 assert.equal(JSON.parse(getJob(future.id).data_json).history.length,3);
 assert.equal(f.db.prepare('SELECT status FROM sa_addresses WHERE organization_id=? AND id=?').get('other','foreign-a').status,'aktyvus');
 f.db.exec("UPDATE sa_memberships SET role='worker'");assert.equal((await req(cookie,'addresses',{action:'create',data:addr})).status,403);
 f.db.exec("UPDATE sa_sessions SET revoked_at='2026-12-01T00:00:00Z'");assert.equal((await req(cookie,'addresses',{action:'create',data:addr})).status,401);
});

check('staged schedule creates atomic rule, jobs and occurrence relations; repeats never recreate tombstones',async f=>{
 const req=(cookie,handler,entity,data,host=origin,headers={})=>handler({request:new Request(host+'/api/workspace/'+entity,{method:'POST',headers:{origin:host,'content-type':'application/json',...(cookie?{cookie}:{}),...headers},body:JSON.stringify(data)}),env:{...f.env,...envCfg}},entity);
 const sch=(cookie,data,host=origin,headers={})=>req(cookie,writeSchedule,'schedules',data,host,headers);
 const login=await attempt(f);assert.equal(login.status,200);const cookie=login.headers.get('set-cookie').split(';')[0];
 const pr=await req(cookie,writePerson,'people',{action:'create',data:{name:'Schedule worker',role:'darbuotojas',status:'aktyvus',startedAt:'2026-01-01'}});
 assert.equal(pr.status,201);const p=(await pr.json()).person;
 const ar=await req(cookie,writeCore,'addresses',{action:'create',data:{street:'Synthetic schedule',city:'Kaunas',type:'abu',status:'aktyvus',entrances:1,instructions:'Test'}});
 assert.equal(ar.status,201);const a=(await ar.json()).item;
 const today=overviewDate();
 const draft={address_id:a.id,person_id:p.id,recurrence:'once',service_types:['laiptine','teritorija'],stair_days:[],yard_days:[],single_date:today,start_date:today,start_time:'08:00',travel_mode:'public',company_pass:true,pass_valid_until:null,notes:'Test'};
 const command={action:'create',data:draft};
 assert.equal((await sch(undefined,command)).status,401);
 assert.equal((await sch(cookie,command,'https://foreign.invalid')).status,403);
 assert.equal((await sch(cookie,command,origin,{'sec-fetch-site':'cross-site'})).status,403);
 assert.equal((await sch(cookie,{action:'create',data:{...draft,person_id:'foreign-person'}})).status,400);
 const added=await sch(cookie,command);assert.equal(added.status,201);const result=await added.json();
 assert.equal(result.generated,2);assert.equal(result.schedule.company_pass,true);assert.equal(count(f,'sa_jobs'),2);
 assert.equal(count(f,'sa_schedule_rules'),1);assert.equal(count(f,'sa_schedule_occurrences'),2);
 assert.equal(count(f,'sa_address_assignments'),1);assert.equal(count(f,'sa_job_account_assignments'),2);
 const org=f.db.prepare('select id from sa_organizations').get().id;
 const jobs=f.db.prepare('select * from sa_jobs where organization_id=?').all(org);
 assert.ok(jobs.every(j=>JSON.parse(j.data_json).startTime==='08:00'));
 const deleted=jobs[0];
 const del=await req(cookie,writeCore,'jobs',{action:'delete',id:deleted.id,expectedUpdatedAt:deleted.updated_at});assert.equal(del.status,200);
 const fill={action:'fill',id:result.schedule.id,expectedUpdatedAt:result.schedule.updated_at};
 assert.equal((await sch(cookie,{...fill,expectedUpdatedAt:'stale'})).status,409);
 const repeat=await sch(cookie,fill);assert.equal(repeat.status,200);assert.equal((await repeat.json()).generated,0);
 assert.equal(count(f,'sa_jobs'),2);assert.equal(count(f,'sa_schedule_occurrences'),2);
 assert.ok(f.db.prepare('SELECT deleted_at FROM sa_jobs WHERE organization_id=? AND id=?').get(org,deleted.id).deleted_at);
 assert.equal((await sch(cookie,command)).status,409);assert.equal(count(f,'sa_schedule_rules'),1);
 const weekly={...draft,recurrence:'weekly',service_types:['laiptine'],stair_days:[1,2,3,4,5,6,7],single_date:null,travel_mode:'self',company_pass:false,start_time:null};
 const wr=await sch(cookie,{action:'create',data:weekly});assert.equal(wr.status,201);assert.equal((await wr.json()).generated,28);
 assert.equal(count(f,'sa_jobs'),30);assert.equal(count(f,'sa_schedule_occurrences'),30);assert.equal(count(f,'sa_job_account_assignments'),30);
 assert.equal(count(f,'sa_address_assignments'),1);
 f.db.exec("UPDATE sa_memberships SET role='worker'");assert.equal((await sch(cookie,command)).status,403);
 f.db.exec("UPDATE sa_sessions SET revoked_at='2026-12-01T00:00:00Z'");assert.equal((await sch(cookie,command)).status,401);
});

check('calendar single occurrence transfer and missed outcome preserve recurrence, original date, history and tenant scope',async f=>{
 const login=await attempt(f);assert.equal(login.status,200);const cookie=login.headers.get('set-cookie').split(';')[0];
 const req=(handler,entity,data,c=cookie)=>handler({request:new Request(origin+'/api/workspace/'+entity,{method:'POST',headers:{origin,'content-type':'application/json',...(c?{cookie:c}:{})},body:JSON.stringify(data)}),env:{...f.env,...envCfg}},entity);
 const worker=async name=>{const r=await req(writePerson,'people',{action:'create',data:{name,role:'darbuotojas',status:'aktyvus',startedAt:'2026-01-01'}});assert.equal(r.status,201);return (await r.json()).person};
 const aWorker=await worker('First worker'),bWorker=await worker('Second worker');
 const addr=await req(writeCore,'addresses',{action:'create',data:{street:'Calendar lifecycle',city:'Kaunas',type:'abu',status:'aktyvus',entrances:1,instructions:'Test'}});assert.equal(addr.status,201);const a=(await addr.json()).item;
 const today=overviewDate(),draft={address_id:a.id,person_id:aWorker.id,recurrence:'once',service_types:['laiptine','teritorija'],stair_days:[],yard_days:[],single_date:today,start_date:today,start_time:'08:00',travel_mode:'self',company_pass:false,pass_valid_until:null,notes:''};
 const sch=await req(writeSchedule,'schedules',{action:'create',data:draft});assert.equal(sch.status,201);
 const original=f.db.prepare('SELECT * FROM sa_jobs ORDER BY id').all(),job=original[0],other=original[1];
 const beforeRules=f.db.prepare('SELECT * FROM sa_schedule_rules').all(),beforeOccurrences=f.db.prepare('SELECT * FROM sa_schedule_occurrences ORDER BY job_id').all();
 const jobReq=data=>req(writeCore,'jobs',data);
 const transfer={action:'transfer',id:job.id,expectedUpdatedAt:job.updated_at,personId:bWorker.id};
 assert.equal((await req(writeCore,'jobs',transfer,'')).status,401);
 assert.equal((await jobReq({...transfer,personId:'foreign'})).status,400);
 const tr=await jobReq(transfer);assert.equal(tr.status,200);const moved=(await tr.json()).item;
 assert.equal(moved.assignedPersonId,bWorker.id);assert.equal(moved.date,today);assert.equal(moved.history.at(-1).fromPersonId,aWorker.id);
 assert.equal((await jobReq(transfer)).status,409);
 const mr=await jobReq({action:'missed',id:job.id,expectedUpdatedAt:moved.updatedAt,day:today});assert.equal(mr.status,200);const missed=(await mr.json()).item;
 assert.equal(missed.status,'laukia');assert.equal(missed.history.at(-1).workAction,'missed');assert.equal(missed.history.at(-1).personId,bWorker.id);
 assert.equal((await jobReq({action:'missed',id:job.id,expectedUpdatedAt:missed.updatedAt,day:today})).status,400);
 assert.deepEqual(f.db.prepare('SELECT * FROM sa_schedule_rules').all(),beforeRules);
 assert.deepEqual(f.db.prepare('SELECT * FROM sa_schedule_occurrences ORDER BY job_id').all(),beforeOccurrences);
 assert.deepEqual(f.db.prepare('SELECT * FROM sa_jobs WHERE id=?').get(other.id),other);assert.equal(count(f,'sa_jobs'),2);
 const overdueRes=await jobReq({action:"create",data:{addressId:a.id,type:"laiptine",assignedPersonId:aWorker.id,date:"2020-01-01",priority:"vidutine",status:"laukia",notes:""}});assert.equal(overdueRes.status,201);const old=(await overdueRes.json()).item;
 assert.equal((await jobReq({action:"cancelOverdue",id:job.id,expectedUpdatedAt:missed.updatedAt})).status,400);
 const cancelRes=await jobReq({action:"cancelOverdue",id:old.id,expectedUpdatedAt:old.updatedAt});assert.equal(cancelRes.status,200);const cancelled=(await cancelRes.json()).item;assert.ok(cancelled.archivedAt);assert.equal(cancelled.history.at(-1).workAction,"cancelled");assert.equal(cancelled.date,"2020-01-01");assert.deepEqual(f.db.prepare("SELECT * FROM sa_schedule_rules").all(),beforeRules);assert.deepEqual(f.db.prepare("SELECT * FROM sa_schedule_occurrences ORDER BY job_id").all(),beforeOccurrences);
 const undo=await jobReq({action:"undoOutcome",id:job.id,expectedUpdatedAt:missed.updatedAt,day:today});assert.equal(undo.status,200);const restored=(await undo.json()).item;assert.equal(restored.history.at(-1).workAction,"undoMissed");assert.equal(restored.history.at(-1).undoOf,missed.history.at(-1).at);assert.equal(restored.date,today);assert.equal(restored.assignedPersonId,bWorker.id);
 assert.equal((await jobReq({action:"undoOutcome",id:job.id,expectedUpdatedAt:missed.updatedAt,day:today})).status,409);
 const done=await jobReq({action:'status',id:job.id,expectedUpdatedAt:restored.updatedAt,status:'atlikta'});assert.equal(done.status,200);const completed=(await done.json()).item;
 assert.equal(completed.history.at(-1).personId,bWorker.id);assert.ok(completed.completedAt);assert.equal(completed.date,today);
 const reopen=await jobReq({action:"undoOutcome",id:job.id,expectedUpdatedAt:completed.updatedAt,day:today});assert.equal(reopen.status,200);const reopened=(await reopen.json()).item;assert.equal(reopened.status,"laukia");assert.equal(reopened.history.at(-1).workAction,"reopened");assert.equal(reopened.date,today);
 assert.deepEqual(f.db.prepare("SELECT * FROM sa_schedule_rules").all(),beforeRules);assert.deepEqual(f.db.prepare("SELECT * FROM sa_schedule_occurrences ORDER BY job_id").all(),beforeOccurrences);
 f.db.exec("UPDATE sa_memberships SET role='worker'");assert.equal((await jobReq({...transfer,expectedUpdatedAt:completed.updatedAt})).status,403);assert.equal((await jobReq({action:"undoOutcome",id:job.id,expectedUpdatedAt:reopened.updatedAt,day:today})).status,403);
});

check('keyset collections and targeted writes work beyond 1000 jobs without reading foreign tenant',async f=>{
 const login=await attempt(f);assert.equal(login.status,200);const cookie=login.headers.get('set-cookie').split(';')[0];
 const org=f.db.prepare('select id from sa_organizations').get().id;
 const stamp='2026-12-01T10:00:00.000Z',today=overviewDate();
 const addressData={street:'Synthetic',city:'Kaunas',type:'abu',entrances:1,createdAt:stamp};
 f.db.prepare('insert into sa_addresses(id,organization_id,data_json,status) values(?,?,?,?)').run('own-address',org,JSON.stringify(addressData),'aktyvus');
 f.db.prepare('insert into sa_organizations(id,name) values(?,?)').run('other','Other');
 f.db.prepare('insert into sa_addresses(id,organization_id,data_json,status) values(?,?,?,?)').run('foreign-address','other',JSON.stringify(addressData),'aktyvus');
 const j=f.db.prepare('insert into sa_jobs(id,organization_id,address_id,data_json,scheduled_date,status) values(?,?,?,?,?,?)');
 const jd=JSON.stringify({type:'laiptine',priority:'vidutine',worker:'',createdAt:stamp});
 f.db.exec('BEGIN');for(let i=0;i<1205;i++)j.run('job-'+String(i).padStart(4,'0'),org,'own-address',jd,today,'laukia');
 j.run('foreign-job','other','foreign-address',jd,today,'laukia');f.db.exec('COMMIT');
 const page=(query,c=cookie,host=origin)=>readCorePage({request:new Request(host+'/api/workspace/collection?'+query,{headers:c?{cookie:c}:{}}),env:{...f.env,...envCfg}});
 assert.equal((await page('collection=jobs','')).status,401);assert.equal((await page('collection=jobs',cookie,'https://foreign.invalid')).status,403);
 assert.equal((await page('collection=jobs&after=a&after=b')).status,400);
 assert.equal((await page('collection=jobs&organization=other')).status,400);
 const ids=[];let cursor=null;
 do{const result=await page('collection=jobs'+(cursor?'&after='+encodeURIComponent(cursor):''));assert.equal(result.status,200);const v=await result.json();assert.ok(v.items.length<=100);ids.push(...v.items.map(j=>j.id));cursor=v.next;assert.ok(ids.length<=1205);}while(cursor!==null);
 assert.equal(ids.length,1205);assert.equal(new Set(ids).size,1205);assert.ok(!ids.includes('foreign-job'));
 const req=(handler,entity,data)=>handler({request:new Request(origin+'/api/workspace/'+entity,{method:'POST',headers:{origin,'content-type':'application/json',cookie},body:JSON.stringify(data)}),env:{...f.env,...envCfg}},entity);
 const create=await req(writePerson,'people',{action:'create',data:{name:'Synthetic worker',role:'darbuotojas',status:'aktyvus',startedAt:'2026-01-01'}});assert.equal(create.status,201);
 const person=(await create.json()).person;
 const job=await req(writeCore,'jobs',{action:'create',data:{addressId:'own-address',assignedPersonId:person.id,type:'laiptine',date:today,priority:'vidutine',status:'laukia'}});assert.equal(job.status,201);
 assert.equal((await job.json()).item.assignedPersonId,person.id);
 const command={action:'create',data:{address_id:'own-address',person_id:person.id,recurrence:'once',service_types:['laiptine'],stair_days:[],yard_days:[],single_date:today,start_date:today,start_time:null,travel_mode:'self',company_pass:false,pass_valid_until:null,notes:''}};
 const schedule=await req(writeSchedule,'schedules',command);assert.equal(schedule.status,201);assert.equal((await schedule.json()).generated,1);
 f.db.exec("UPDATE sa_memberships SET role='worker'");assert.equal((await page('collection=jobs')).status,403);
 f.db.exec("UPDATE sa_sessions SET revoked_at='2026-12-01T00:00:00Z'");assert.equal((await page('collection=jobs')).status,401);
});
check('recruitment links are tenant-scoped, admin-only, HTTPS and audited',async f=>{
 const login=await attempt(f);assert.equal(login.status,200);const cookie=login.headers.get('set-cookie').split(';')[0];
 const req=(data,c=cookie)=>writeRecruitment({request:new Request(origin+'/api/workspace/recruitment',{method:'POST',headers:{origin,'content-type':'application/json',...(c?{cookie:c}:{})},body:JSON.stringify(data)}),env:{...f.env,...envCfg}});
 const command={action:'create',data:{title:'Synthetic link',url:'https://example.invalid/job',notes:'Test'}};
 assert.equal((await req(command,'')).status,401);
 assert.equal((await req({action:'create',data:{...command.data,url:'http://example.invalid'}})).status,400);
 const added=await req(command);assert.equal(added.status,201);const item=(await added.json()).item;
 f.db.prepare('insert into sa_organizations(id,name) values(?,?)').run('other','Other');
 f.db.prepare('insert into sa_recruitment_links(id,organization_id,data_json) values(?,?,?)').run('foreign','other',JSON.stringify(command.data));
 assert.equal((await req({action:'delete',id:'foreign'})).status,409);
 assert.equal((await req({action:'delete',id:item.id})).status,200);
 assert.equal(count(f,'sa_recruitment_links'),2);
 assert.ok(f.db.prepare("SELECT json_extract(data_json,'$._trashedAt') AS stamp FROM sa_recruitment_links WHERE id=?").get(item.id).stamp);
 assert.equal((await req({action:'restore',id:item.id})).status,200);
 assert.equal(f.db.prepare("SELECT json_extract(data_json,'$._trashedAt') AS stamp FROM sa_recruitment_links WHERE id=?").get(item.id).stamp,null);
 assert.equal((await req({action:'purge',id:item.id,confirmed:true})).status,409);
 assert.equal((await req({action:'delete',id:item.id})).status,200);
 assert.equal((await req({action:'purge',id:'foreign',confirmed:true})).status,409);
 assert.equal((await req({action:'purge',id:item.id,confirmed:true})).status,200);
 assert.equal(count(f,'sa_recruitment_links'),1);
 assert.ok(f.db.prepare('SELECT id FROM sa_recruitment_links WHERE id=?').get('foreign'));
 assert.equal(f.db.prepare("select count(*) n from sa_activity_log where subject_type='recruitment_link'").get().n,5);
 f.db.exec("UPDATE sa_memberships SET role='worker'");assert.equal((await req(command)).status,403);
});

check('recruitment deactivation preserves personal reminder owners, settings and history; activation restores only previously enabled accounts',async f=>{
 const login=await attempt(f);assert.equal(login.status,200);const cookie=login.headers.get('set-cookie').split(';')[0];
 const req=(data,c=cookie)=>writeRecruitment({request:new Request(origin+'/api/workspace/recruitment',{method:'POST',headers:{origin,'content-type':'application/json',...(c?{cookie:c}:{})},body:JSON.stringify(data)}),env:{...f.env,...envCfg}});
 const reminder=data=>adReminders({request:new Request(origin+'/api/workspace/ad-reminders',{method:'POST',headers:{origin,'content-type':'application/json',cookie},body:JSON.stringify(data)}),env:{...f.env,...envCfg}});
 const org=f.db.prepare('SELECT id FROM sa_organizations').get().id,owner=f.db.prepare('SELECT id FROM sa_users').get().id;
 const makeUser=id=>{f.db.prepare('INSERT INTO sa_users(id,email,display_name) VALUES(?,?,?)').run(id,id+'@example.invalid','Synthetic');f.db.prepare('INSERT INTO sa_memberships(organization_id,user_id,role,active) VALUES(?,?,?,1)').run(org,id,'worker');};
 makeUser('second');makeUser('paused');makeUser('no-reminder');
 const add=async title=>{const r=await req({action:'create',data:{title,url:'https://example.invalid/job'}});assert.equal(r.status,201);return (await r.json()).item.id};
 const id=await add('Lifecycle'),other=await add('Other ad');
 const old='2020-01-01T10:00:00.000Z',future='2099-01-01T10:00:00.000Z';
 const insert=(user,link,enabled,due)=>f.db.prepare('INSERT INTO sa_ad_reminders(organization_id,user_id,link_id,interval_minutes,reserve_minutes,enabled,last_updated_at,next_due_at,revision,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?)').run(org,user,link,60,5,enabled,old,due,3,old);
 insert(owner,id,1,old);insert('second',id,1,future);insert('paused',id,0,null);insert(owner,other,1,future);
 f.db.prepare('INSERT INTO sa_ad_reminder_events(id,organization_id,user_id,link_id,action,created_at) VALUES(?,?,?,?,?,?)').run('history',org,owner,id,'confirmed',old);
 const state=user=>f.db.prepare('SELECT * FROM sa_ad_reminders WHERE organization_id=? AND user_id=? AND link_id=?').get(org,user,id);
 const link=()=>JSON.parse(f.db.prepare('SELECT data_json FROM sa_recruitment_links WHERE id=?').get(id).data_json);
 assert.equal((await req({action:'deactivate',id},'')).status,401);
 assert.equal((await req({action:'deactivate',id})).status,200);assert.ok(link()._inactiveAt);
 assert.deepEqual(new Set(link()._inactiveEnabledUsers),new Set([owner,'second']));
 assert.equal(state(owner).enabled,0);assert.equal(state('second').enabled,0);assert.equal(state('paused').enabled,0);
 assert.equal(f.db.prepare('SELECT enabled FROM sa_ad_reminders WHERE link_id=?').get(other).enabled,1);
 assert.equal((await req({action:'deactivate',id})).status,409);
 assert.equal((await reminder({action:'configure',id,enabled:true,interval:60,reserve:5})).status,409);
 assert.equal((await reminder({action:'confirmed',id})).status,409);
 assert.equal(count(f,'sa_ad_reminder_events'),1);assert.equal(state(owner).last_updated_at,old);
 assert.equal((await req({action:'activate',id})).status,200);assert.equal(link()._inactiveAt,undefined);
 assert.equal(state(owner).enabled,1);assert.equal(state('second').enabled,1);assert.equal(state('paused').enabled,0);assert.equal(state('no-reminder'),undefined);
 assert.equal(state(owner).revision,4);assert.ok(Date.parse(state(owner).next_due_at)>Date.now());assert.equal(state('second').next_due_at,future);
 assert.equal(state(owner).last_updated_at,old);assert.equal(state(owner).interval_minutes,60);assert.equal(count(f,'sa_ad_reminder_events'),1);
 assert.equal((await req({action:'activate',id})).status,409);
 f.db.prepare('INSERT INTO sa_organizations(id,name) VALUES(?,?)').run('foreign-org','Other');
 f.db.prepare('INSERT INTO sa_recruitment_links(id,organization_id,data_json) VALUES(?,?,?)').run('foreign-ad','foreign-org',JSON.stringify({title:'Foreign',url:'https://example.invalid'}));
 assert.equal((await req({action:'deactivate',id:'foreign-ad'})).status,409);
 f.db.exec("UPDATE sa_memberships SET role='worker'");assert.equal((await req({action:'deactivate',id})).status,403);
});

test('core preview gate cannot be used on production or alternate origins',async()=>{
 const env={SA_V4_AUTH_ENABLED:'true',SA_V4_ORIGIN:CORE_PREVIEW_ORIGIN,SA_DB:{prepare(){throw Error('gate must not query D1');}}};
 const req=origin=>new Request(origin+'/api/workspace/collection?collection=jobs');
 assert.equal(corePreviewAllowed(req(CORE_PREVIEW_ORIGIN),env),true);
 assert.equal(corePreviewAllowed(req('https://svari-aplinka-pwa.pages.dev'),env),false);
 assert.equal(corePreviewAllowed(req('https://hash.svari-aplinka-pwa.pages.dev'),env),false);
 assert.equal(corePreviewAllowed(req(CORE_PREVIEW_ORIGIN),{...env,SA_V4_ORIGIN:'https://svari-aplinka-pwa.pages.dev'}),false);
 assert.equal(corePreviewAllowed(req(CORE_PREVIEW_ORIGIN),{...env,SA_V4_AUTH_ENABLED:'false'}),false);
 assert.equal(corePreviewAllowed(req(CORE_PREVIEW_ORIGIN),undefined),false);
 assert.equal(corePreviewAllowed(req(CORE_PREVIEW_ORIGIN),{...env,SA_DB:undefined}),false);
 assert.equal(corePreviewAllowed(req(CORE_PREVIEW_ORIGIN),{...env,SA_PHOTOS:{}}),false);
 let calls=0;
 const route=previewOnly(async()=>{calls++;return new Response('synthetic handler')});
 assert.equal((await route({request:req('https://svari-aplinka-pwa.pages.dev'),env})).status,403);
 assert.equal((await route({request:req(CORE_PREVIEW_ORIGIN),env:{...env,SA_DB:undefined}})).status,403);
 assert.equal((await route({request:req(CORE_PREVIEW_ORIGIN),env:{...env,SA_PHOTOS:{}}})).status,403);
 assert.equal(calls,0);
 assert.equal((await route({request:req(CORE_PREVIEW_ORIGIN),env})).status,200);
 assert.equal(calls,1);
});

check('staged account management creates linked pending identity, minimal access and revokes sessions on lifecycle changes',async f=>{
 // Match the deployed inventory extension without changing production migration files.
 f.db.exec(readFileSync('research/sa-inventory-v1/0015-candidate.sql','utf8'));
 const login=await attempt(f);assert.equal(login.status,200);const cookie=login.headers.get('set-cookie').split(';')[0];
 const req=(data,c=cookie,host=origin)=>accountAdmin({request:new Request(host+'/api/workspace/accounts',{method:data===undefined?'GET':'POST',headers:{...(c?{cookie:c}:{}),...(data===undefined?{}:{origin:host,'content-type':'application/json'})},...(data===undefined?{}:{body:JSON.stringify(data)})}),env:{...f.env,...envCfg}});
 const pr=(data,host=origin,override={})=>writePerson({request:new Request(host+'/api/workspace/people',{method:'POST',headers:{cookie,origin:host,'content-type':'application/json'},body:JSON.stringify(data)}),env:{...f.env,...envCfg,...override}});
 const draft={name:'Synthetic worker',role:'darbuotojas',status:'aktyvus',startedAt:'2026-01-01',notes:''};
 const personResponse=await pr({action:'create',data:draft});assert.equal(personResponse.status,201);const person=(await personResponse.json()).person;
 const command={action:'prepare',personId:person.id,email:'worker@example.com'};
 assert.equal((await req(command,'')).status,401);assert.equal((await req(command,cookie,'https://foreign.invalid')).status,403);
 assert.equal((await req({...command,role:'admin'})).status,400);
 const added=await req(command);assert.equal(added.status,201);let item=(await added.json()).account;
 assert.equal(item.state,'pending');assert.equal(item.confirmed,false);assert.equal(item.personId,person.id);assert.equal(item.role,'worker');
 assert.equal(item.permissions.jobs,'none');assert.equal(item.permissions.account,'edit');
 assert.equal(count(f,'sa_person_accounts'),1);assert.equal(count(f,'sa_account_tokens'),0);
 assert.equal(f.db.prepare('select password_hash from sa_users where id=?').get(item.userId).password_hash,null);
 assert.equal((await req(command)).status,409);
 const safeEdit=await pr({action:'update',id:person.id,expectedUpdatedAt:person.updatedAt,data:{...draft,notes:'New note'}});
 assert.equal(safeEdit.status,200);const updated=(await safeEdit.json()).person;
 assert.equal(updated.notes,'New note');
 assert.equal((await pr({action:'update',id:person.id,expectedUpdatedAt:updated.updatedAt,data:{...draft,name:'Changed identity'}})).status,409);
 const org=f.db.prepare('SELECT organization_id FROM sa_memberships WHERE user_id=?').get(item.userId).organization_id;
 const mutate=(action,extra={})=>req({action,userId:item.userId,revision:item.revision,...extra});
 const listed=await req(undefined);assert.equal(listed.status,200);const accounts=(await listed.json()).accounts;assert.equal(accounts.length,2);
 const admin=accounts.find(a=>a.role==='admin');assert.ok(admin);assert.equal(admin.email,'');assert.equal(Object.hasOwn(accounts[0],'password_hash'),false);
 assert.equal((await req({action:'suspend',userId:admin.userId,revision:admin.revision})).status,409);
 const perm=await mutate('permissions',{permissions:{jobs:'view'}});assert.equal(perm.status,200);const stale=item.revision;item=(await perm.json()).account;
 assert.equal(item.permissions.jobs,'view');assert.equal(item.permissions.people,'none');assert.equal(item.state,'pending');assert.equal(count(f,'sa_user_permissions'),13);
 assert.equal((await req({action:'suspend',userId:item.userId,revision:stale})).status,409);
 f.db.prepare('INSERT INTO sa_sessions(id,user_id,session_token_hash,expires_at) VALUES(?,?,?,?)').run('synthetic-session',item.userId,'synthetic-hash','2099-01-01T00:00:00.000Z');
 f.db.prepare('INSERT INTO sa_account_tokens(id,organization_id,user_id,purpose,token_hash,expires_at) VALUES(?,?,?,?,?,?)').run('synthetic-token',org,item.userId,'invite','synthetic-invite','2099-01-01T00:00:00.000Z');
 const suspend=await mutate('suspend');assert.equal(suspend.status,200);item=(await suspend.json()).account;assert.equal(item.state,'suspended');
 assert.ok(f.db.prepare('select revoked_at from sa_sessions where id=?').get('synthetic-session').revoked_at);
 assert.ok(f.db.prepare('select used_at from sa_account_tokens where id=?').get('synthetic-token').used_at);
 const restore=await mutate('restore');assert.equal(restore.status,200);item=(await restore.json()).account;assert.equal(item.state,'pending');assert.equal(item.permissions.jobs,'view');
 f.db.prepare("INSERT INTO sa_addresses(id,organization_id,data_json) VALUES(?,?,?)").run('direct-account-address',org,'{}');
 f.db.prepare("INSERT INTO sa_address_account_access(organization_id,address_id,user_id) VALUES(?,?,?)").run(org,'direct-account-address',item.userId);
 const blocked=await pr({action:'archive',id:person.id,expectedUpdatedAt:updated.updatedAt,endedAt:'2026-12-01'});assert.equal(blocked.status,409);assert.equal((await blocked.json()).code,'PERSON_LINKED_ACCOUNT_ADDRESSES');
 f.db.prepare("DELETE FROM sa_address_account_access WHERE organization_id=? AND address_id=? AND user_id=?").run(org,'direct-account-address',item.userId);
 const arch=await pr({action:'archive',id:person.id,expectedUpdatedAt:updated.updatedAt,endedAt:'2026-12-01'});assert.equal(arch.status,200);const archived=(await arch.json()).person;
 item=(await (await req(undefined)).json()).accounts.find(a=>a.userId===item.userId);assert.equal(item.state,'suspended');
 assert.equal((await mutate('restore')).status,409);
 const rehire=await pr({action:'update',id:person.id,expectedUpdatedAt:archived.updatedAt,data:{...draft,startedAt:'2026-12-02'}});assert.equal(rehire.status,200);const rehired=(await rehire.json()).person;
 const restored=await mutate('restore');assert.equal(restored.status,200);item=(await restored.json()).account;
 assert.equal((await mutate('delete',{confirmation:'wrong@example.com'})).status,400);
 const deleted=await mutate('delete',{confirmation:item.email});assert.equal(deleted.status,200);item=(await deleted.json()).account;assert.equal(item.state,'deleted');
 assert.equal((await mutate('restore')).status,409);assert.equal(count(f,'sa_people'),1);assert.equal(count(f,'sa_person_accounts'),0);
 assert.equal(f.db.prepare("select count(*) n from sa_account_lifecycle_events where subject_user_id=?").get(item.userId).n,7);
 const oldUser=item.userId;
 const reused=await req(command);assert.equal(reused.status,201);let nextAccount=(await reused.json()).account;
 assert.notEqual(nextAccount.userId,oldUser);assert.equal(nextAccount.permissions.jobs,'none');
 const endedAgain=await pr({action:'update',id:person.id,expectedUpdatedAt:rehired.updatedAt,data:{...draft,startedAt:'2026-12-02',status:'nebedirba'}});assert.equal(endedAgain.status,200);const finalArchived=(await endedAgain.json()).person;
 const blockedPurge=await pr({action:'purge',id:person.id,expectedUpdatedAt:finalArchived.updatedAt,confirmation:'PAŠALINTI'});assert.equal(blockedPurge.status,503);assert.equal((await blockedPurge.json()).code,'PERSON_PURGE_MEDIA_DISABLED');assert.equal(f.db.prepare('SELECT deleted_at FROM sa_people WHERE id=?').get(person.id).deleted_at,null);
 const trash=await pr({action:'trash',id:person.id,expectedUpdatedAt:finalArchived.updatedAt});assert.equal(trash.status,200);
 const trashRow=()=>f.db.prepare('SELECT deleted_at,updated_at FROM sa_people WHERE id=?').get(person.id);
 assert.ok(trashRow().deleted_at);
 assert.equal((await pr({action:'restoreTrash',id:person.id,expectedUpdatedAt:trashRow().updated_at})).status,200);
 assert.equal(trashRow().deleted_at,null);
 assert.equal((await pr({action:'trash',id:person.id,expectedUpdatedAt:trashRow().updated_at})).status,200);
 const expectedUpdatedAt=trashRow().updated_at;
 assert.equal((await pr({action:'purge',id:person.id,expectedUpdatedAt,confirmation:'wrong'})).status,400);
 const purgeCommand={action:'purge',id:person.id,expectedUpdatedAt,confirmation:'PAŠALINTI'};
 assert.equal((await pr(purgeCommand)).status,503);
 const objects=new Map();const bucket={get:async k=>objects.get(k)??null,put:async(k,bytes,o)=>{const prior=objects.get(k);if(prior?o.onlyIf.get('If-Match')!==prior.httpEtag:o.onlyIf.get('If-None-Match')!=='*')return null;const item={etag:'synthetic-avatar-fence',httpEtag:'"synthetic-avatar-fence"',size:bytes.length,customMetadata:o.customMetadata,httpMetadata:o.httpMetadata};objects.set(k,item);return item;}};
 const restoreBeforePurge=await pr({action:'restoreTrash',id:person.id,expectedUpdatedAt});assert.equal(restoreBeforePurge.status,200);assert.equal(trashRow().deleted_at,null);
 const purge=await pr({...purgeCommand,expectedUpdatedAt:trashRow().updated_at},CORE_PREVIEW_ORIGIN,{SA_V4_ORIGIN:CORE_PREVIEW_ORIGIN,SA_TEST_R2:bucket});assert.equal(purge.status,200);
 assert.equal((await purge.json()).removed,true);
 assert.equal(trashRow(),undefined);
 // Both private media namespaces must be fenced before deleting the person.
 const purgeKeys=[...objects.keys()].sort();
 assert.equal(purgeKeys.length,2);
 const avatarFenceKey=purgeKeys.find(k=>k.endsWith('/person-avatar/'+person.id));
 const driverFenceKey=purgeKeys.find(k=>k.endsWith('/person-driver-document/'+person.id));
 assert.ok(avatarFenceKey);assert.ok(driverFenceKey);
 assert.match(avatarFenceKey,/^sa-v3-test\//);assert.match(driverFenceKey,/^sa-v3-test\//);
 assert.equal(avatarFenceKey.split('/')[1],driverFenceKey.split('/')[1]);
 assert.equal(objects.get(avatarFenceKey).size,0);assert.equal(objects.get(avatarFenceKey).customMetadata.removed,'true');
 assert.equal(objects.get(driverFenceKey).size,0);assert.equal(objects.get(driverFenceKey).customMetadata.purged,'true');
 assert.equal(objects.get(avatarFenceKey).httpMetadata.cacheControl,'private, no-store');
 assert.equal(objects.get(driverFenceKey).httpMetadata.cacheControl,'private, no-store');
 assert.equal(f.db.prepare('SELECT email FROM sa_users WHERE id=?').get(oldUser).email,'removed-'+oldUser+'@sa.invalid');
 const freshPerson=await pr({action:'create',data:draft});assert.equal(freshPerson.status,201);const fresh=(await freshPerson.json()).person;
 const freshAccount=await req({...command,personId:fresh.id});assert.equal(freshAccount.status,201);const next=(await freshAccount.json()).account;
 assert.notEqual(next.userId,oldUser);assert.equal(next.permissions.jobs,'none');assert.equal(next.email,command.email);
 assert.equal(f.db.prepare('SELECT user_id FROM sa_person_accounts WHERE person_id=?').get(person.id),undefined);
 assert.equal(f.db.prepare('SELECT email FROM sa_users WHERE id=?').get(nextAccount.userId).email,'removed-'+nextAccount.userId+'@sa.invalid');
 assert.equal(f.db.prepare('PRAGMA foreign_key_check').all().length,0);
 f.db.exec("UPDATE sa_memberships SET role='worker' WHERE role='admin'");assert.equal((await req(undefined)).status,403);
});

check('company module reads enforce current session, permission, tenant and field isolation',async f=>{
 const login=await attempt(f);assert.equal(login.status,200);
 const org=f.db.prepare('select id from sa_organizations').get().id;
 const stamp='2026-12-01T10:00:00.000Z',today=overviewDate();
 const id=n=>'10000000-0000-4000-8000-'+String(n).padStart(12,'0');
 const people=[{id:id(1),role:'darbuotojas'},{id:id(2),role:'darbuotojas'},{id:id(3),role:'vadybininkas'}];
 for(const p of people)f.db.prepare('INSERT INTO sa_people(id,organization_id,data_json,status) VALUES(?,?,?,?)').run(p.id,org,JSON.stringify({name:'Same name',role:p.role,createdAt:stamp,notes:'private-person',phone:'private-phone'}),'aktyvus');
 function account(n,p,role){
  const u=id(n),token=String.fromCharCode(65+n).repeat(43),cookie='__Host-sa_session='+token,email='scope'+n+'@example.com';
  f.db.prepare('INSERT INTO sa_users(id,email,display_name) VALUES(?,?,?)').run(u,email,'Scope fixture');
  f.db.prepare('INSERT INTO sa_memberships(organization_id,user_id,role,active) VALUES(?,?,?,1)').run(org,u,role);
  f.db.prepare('INSERT INTO sa_account_directory(organization_id,user_id,email,display_name,activation_required,activation_completed_at) VALUES(?,?,?,?,1,?)').run(org,u,email,'Scope fixture',stamp);
  f.db.prepare('INSERT INTO sa_person_accounts(organization_id,person_id,user_id) VALUES(?,?,?)').run(org,p,u);
  f.db.prepare('INSERT INTO sa_sessions(id,user_id,session_token_hash,expires_at) VALUES(?,?,?,?)').run(id(n+100),u,hash(token),'2099-01-01T00:00:00.000Z');
  for(const module of ['jobs','calendar','addresses','people','overview'])f.db.prepare("INSERT INTO sa_user_permissions(organization_id,user_id,module,access) VALUES(?,?,?,'view')").run(org,u,module);
  return {u,cookie};
 }
 const w=account(4,people[0].id,'worker'),other=account(5,people[1].id,'worker'),manager=account(6,people[2].id,'manager');
 const staffRequest=(cookie,flag,host=CORE_PREVIEW_ORIGIN)=>staffEligibility({request:new Request(host+'/api/workspace/staff-access',{headers:{cookie}}),env:{...f.env,...envCfg,SA_V4_ORIGIN:CORE_PREVIEW_ORIGIN,SA_V4_STAFF_PREVIEW_ENABLED:flag}});
 assert.equal((await staffRequest(w.cookie,undefined)).status,403);
 assert.equal((await staffRequest(w.cookie,'false')).status,403);
 assert.equal((await staffRequest(w.cookie,'true','https://foreign.invalid')).status,403);
 const eligibility=await staffRequest(w.cookie,'true');assert.equal(eligibility.status,200);assert.deepEqual(await eligibility.json(),{ok:true,readOnly:true,role:'worker'});
 assert.equal((await staffRequest(manager.cookie,'true')).status,200);
 assert.equal((await staffRequest('','true')).status,401);
 let handlerCalls=0;const guarded=staffPreviewOnly(async()=>{handlerCalls++;return new Response('synthetic')});
 assert.equal((await guarded({request:new Request(CORE_PREVIEW_ORIGIN+'/api/workspace/scoped'),env:{SA_V4_AUTH_ENABLED:'true',SA_V4_ORIGIN:CORE_PREVIEW_ORIGIN}})).status,403);
 assert.equal(handlerCalls,0);

 const address=(name,o=org)=>f.db.prepare('INSERT INTO sa_addresses(id,organization_id,data_json,status) VALUES(?,?,?,?)').run(name,o,JSON.stringify({street:'Test',city:'Kaunas',type:'abu',entrances:1,createdAt:stamp,accessCode:'private-code',notes:'private-note'}),'aktyvus');
 address('own-a');address('other-a');address('arch-a');
 f.db.prepare('UPDATE sa_addresses SET archived_at=? WHERE id=?').run(stamp,'arch-a');
 const job=(name,addr,person,account,managerId,managerUser,o=org)=>{
  f.db.prepare('INSERT INTO sa_jobs(id,organization_id,address_id,data_json,scheduled_date,status) VALUES(?,?,?,?,?,?)').run(name,o,addr,JSON.stringify({type:'laiptine',priority:'vidutine',worker:'Same name',createdAt:stamp,managerId,notes:'private-job',comments:[{id:'c',at:stamp,text:'private-comment'}],history:[]}),today,'laukia');
  f.db.prepare('INSERT INTO sa_job_account_assignments(organization_id,job_id,person_id,user_id,manager_user_id) VALUES(?,?,?,?,?)').run(o,name,person,account,managerUser);
 };
 job('j-own','own-a',people[0].id,null,people[2].id,null);
 job('j-other','other-a',people[1].id,other.u,null,null);
 job('j-stale','other-a',people[0].id,other.u,null,null);
 job('j-arch','arch-a',people[0].id,w.u,people[2].id,manager.u);
 job('j-deleted','own-a',people[0].id,w.u,null,null);
 f.db.prepare('UPDATE sa_jobs SET deleted_at=? WHERE id=?').run(stamp,'j-deleted');
 f.db.prepare('INSERT INTO sa_organizations(id,name) VALUES(?,?)').run('foreign','Other');
 address('foreign-a','foreign');
 f.db.prepare('INSERT INTO sa_jobs(id,organization_id,address_id,data_json,scheduled_date,status) VALUES(?,?,?,?,?,?)').run('foreign-j','foreign','foreign-a',JSON.stringify({type:'laiptine',priority:'vidutine',worker:'Same name',createdAt:stamp}),today,'laukia');
 const read=(query,c=w.cookie,host=origin)=>readScopedCore({request:new Request(host+'/api/workspace/scoped?'+query,{headers:c?{cookie:c}:{}}),env:{...f.env,...envCfg}});
 const ids=async(query,c)=>{const r=await read(query,c);assert.equal(r.status,200);return (await r.json()).items.map(x=>x.id)};
 assert.equal((await read('collection=jobs&module=jobs','')).status,401);
 assert.equal((await read('collection=jobs&module=jobs',w.cookie,'https://foreign.invalid')).status,403);
 assert.deepEqual(await ids('collection=jobs&module=jobs'),['j-other','j-own','j-stale']);
 assert.deepEqual(await ids('collection=jobs&module=jobs',manager.cookie),['j-other','j-own','j-stale']);
 assert.equal((await read('collection=jobs&module=jobs&id=j-other')).status,200);
 assert.equal((await read('collection=jobs&module=jobs&id=foreign-j')).status,404);
 assert.equal((await read('collection=jobs&module=jobs&organization=foreign')).status,400);
 const one=await (await read('collection=jobs&module=jobs&id=j-own')).json();
 for(const k of ['notes','comments','history'])assert.equal(Object.hasOwn(one.items[0],k),false);
 assert.deepEqual(await ids('collection=addresses&module=addresses'),['other-a','own-a']);
 const adr=await (await read('collection=addresses&module=addresses')).json();assert.equal(Object.hasOwn(adr.items[0],'accessCode'),false);
 // Both real authenticated synthetic roles use the same canonical view adapter.
 const sharedJobs='collection=jobs&module=jobs&presentation=shared';
 for(const c of [w.cookie,manager.cookie]){
  const r=await read(sharedJobs,c);assert.equal(r.status,200);const data=await r.json();assert.deepEqual(data.items.map(j=>j.id),['j-arch','j-other','j-own','j-stale']);
  assert.equal(data.items.find(j=>j.id==='j-own').comments[0].text,'private-comment');assert.equal(data.items.some(j=>j.id==='foreign-j'),false);
  const ar=await read('collection=addresses&module=addresses&presentation=shared',c);assert.equal(ar.status,200);assert.ok((await ar.json()).items.every(a=>a.accessCode===''));
 }
 assert.equal((await read(sharedJobs+'&id=foreign-j')).status,404);assert.equal((await read(sharedJobs,'')).status,401);
 assert.deepEqual(await ids('collection=people&module=people'),people.map(p=>p.id));
 const own=await (await read('collection=people&module=people')).json();assert.equal(Object.hasOwn(own.items[0],'phone'),false);
 // Actual guarded D1-style write transactions, not only a visible edit button.
 const patch=(body,c=w.cookie)=>staffPreviewOnly(writeScopedCore)({request:new Request(CORE_PREVIEW_ORIGIN+"/api/workspace/scoped",{method:"POST",headers:{cookie:c,origin:CORE_PREVIEW_ORIGIN,"content-type":"application/json"},body:JSON.stringify(body)}),env:{...f.env,...envCfg,SA_V4_ORIGIN:CORE_PREVIEW_ORIGIN,SA_V4_STAFF_PREVIEW_ENABLED:"true"}});
 const revision=id=>f.db.prepare("SELECT updated_at FROM sa_jobs WHERE id=?").get(id).updated_at;
 const cmd={module:"jobs",field:"instructions",id:"j-own",expectedUpdatedAt:revision("j-own"),value:"Updated fixture"};
 assert.equal((await patch(cmd)).status,403);
 f.db.prepare("UPDATE sa_user_permissions SET access='edit' WHERE organization_id=? AND user_id=? AND module='jobs'").run(org,w.u);
 assert.equal((await patch({...cmd,id:"j-other",expectedUpdatedAt:revision("j-other")})).status,200);
 assert.equal((await patch({...cmd,field:"managerId"})).status,400);
 assert.equal((await patch({...cmd,organizationId:"foreign"})).status,400);
 const write=await patch(cmd);assert.equal(write.status,200);assert.equal((await write.json()).item.instructions,"Updated fixture");
 assert.equal((await patch(cmd)).status,409);
 assert.equal(JSON.parse(f.db.prepare("SELECT data_json FROM sa_jobs WHERE id='j-own'").get().data_json).notes,"private-job");
 f.db.prepare("UPDATE sa_user_permissions SET access='edit' WHERE organization_id=? AND user_id=? AND module='calendar'").run(org,w.u);
 assert.equal((await patch({module:"calendar",field:"startTime",id:"j-own",expectedUpdatedAt:revision("j-own"),value:"08:30"})).status,200);
 f.db.prepare("UPDATE sa_user_permissions SET access='edit' WHERE organization_id=? AND user_id=? AND module='addresses'").run(org,w.u);
 const sharedAddress=await read('collection=addresses&module=addresses&presentation=shared&id=own-a');assert.equal(sharedAddress.status,200);assert.equal((await sharedAddress.json()).items[0].accessCode,'private-code');
 const aRev=f.db.prepare("SELECT updated_at FROM sa_addresses WHERE id='own-a'").get().updated_at;
 assert.equal((await patch({module:"addresses",field:"instructions",id:"own-a",expectedUpdatedAt:aRev,value:"New instruction"})).status,200);
 assert.equal(JSON.parse(f.db.prepare("SELECT data_json FROM sa_addresses WHERE id='own-a'").get().data_json).accessCode,"private-code");
 f.db.prepare("UPDATE sa_user_permissions SET access='edit' WHERE organization_id=? AND user_id=? AND module='people'").run(org,w.u);
 const pRev=f.db.prepare("SELECT updated_at FROM sa_people WHERE id=?").get(people[0].id).updated_at;
 const ownPhone=await patch({module:"people",field:"phone",id:people[0].id,expectedUpdatedAt:pRev,value:"+370 600 00000"});assert.equal(ownPhone.status,200);assert.equal((await ownPhone.json()).item.phone,"+370 600 00000");
 f.db.prepare("UPDATE sa_user_permissions SET access='edit' WHERE organization_id=? AND user_id=? AND module='jobs'").run(org,manager.u);
 assert.equal((await patch({...cmd,id:"j-other",expectedUpdatedAt:revision("j-other"),value:"Manager other fixture"},manager.cookie)).status,200);
 assert.equal((await patch({...cmd,expectedUpdatedAt:revision("j-own"),value:"Manager fixture"},manager.cookie)).status,200);
 assert.equal((await patch({...cmd,id:"foreign-j",expectedUpdatedAt:revision("foreign-j")})).status,409);
 for(const m of ['photos','inspections'])f.db.prepare("INSERT INTO sa_user_permissions(organization_id,user_id,module,access) VALUES(?,?,?,'view')").run(org,manager.u,m);
 assert.deepEqual(await ids('collection=jobs&module=photos',manager.cookie),['j-other','j-own','j-stale']);
 assert.deepEqual(await ids('collection=jobs&module=inspections',manager.cookie),[]);
 assert.equal((await read('collection=jobs&module=photos',w.cookie)).status,403);
 f.db.prepare("INSERT INTO sa_user_permissions(organization_id,user_id,module,access) VALUES(?,?,?,'view')").run(org,w.u,'photos');
 const ov=await (await read('collection=overview&module=overview')).json();assert.equal(ov.summary.all,3);assert.equal(ov.jobs.length,3);
  assert.deepEqual(ov.jobs.map(j=>j.id),['j-other','j-own','j-stale']);
  for(const j of ov.jobs){for(const k of ['notes','comments','history','accessCode','instructions','organizationId'])assert.equal(Object.hasOwn(j,k),false);assert.equal(typeof j.street,'string');}
  f.db.prepare("UPDATE sa_user_permissions SET access='none' WHERE organization_id=? AND user_id=? AND module='addresses'").run(org,w.u);
  const maskedOverview=await (await read('collection=overview&module=overview')).json();assert.equal(maskedOverview.jobs.length,3);
  for(const j of maskedOverview.jobs){assert.equal(Object.hasOwn(j,'street'),false);assert.equal(Object.hasOwn(j,'city'),false);}
  f.db.prepare("UPDATE sa_user_permissions SET access='none' WHERE organization_id=? AND user_id=? AND module='jobs'").run(org,w.u);
  const hiddenOverview=await (await read('collection=overview&module=overview')).json();assert.equal(hiddenOverview.summary.all,3);assert.equal(Object.hasOwn(hiddenOverview,'jobs'),false);
  assert.equal((await read('collection=jobs&module=jobs')).status,403);
 assert.deepEqual(await ids('collection=jobs&module=photos'),['j-other','j-own','j-stale']);
 assert.deepEqual(await ids('collection=jobs&module=calendar'),['j-other','j-own','j-stale']);
 assert.deepEqual(await ids('collection=schedules&module=calendar',manager.cookie),[]);
 // Real authenticated canonical writes: no admin impersonation, and no role-specific UI fallback.
 const commonWrite=(c,entity,data)=>writeCore({request:new Request(CORE_PREVIEW_ORIGIN+'/api/workspace/'+entity,{method:'POST',headers:{cookie:c,origin:CORE_PREVIEW_ORIGIN,'content-type':'application/json'},body:JSON.stringify(data)}),env:{...f.env,...envCfg,SA_V4_ORIGIN:CORE_PREVIEW_ORIGIN,SA_V4_STAFF_PREVIEW_ENABLED:'true'}},entity);
 const createAddress={action:'create',data:{street:'Shared fixture',city:'Kaunas',type:'laiptine',status:'aktyvus',entrances:1}};
 assert.equal((await commonWrite(manager.cookie,'addresses',createAddress)).status,403);
 assert.equal((await commonWrite(w.cookie,'addresses',createAddress)).status,403);
 for(const a of [w,manager]){
  f.db.prepare("UPDATE sa_user_permissions SET access='edit' WHERE organization_id=? AND user_id=? AND module='addresses'").run(org,a.u);
  const created=await commonWrite(a.cookie,'addresses',{...createAddress,data:{...createAddress.data,street:'Shared '+a.u}});assert.equal(created.status,201);assert.equal((await created.json()).item.street,'Shared '+a.u);
 }
 for(const a of [w,manager])for(const module of ['jobs','calendar'])f.db.prepare("UPDATE sa_user_permissions SET access='edit' WHERE organization_id=? AND user_id=? AND module=?").run(org,a.u,module);
 for(const [a,jobId,personId] of [[w,'j-own',people[1].id],[manager,'j-other',people[0].id]]){
  const transferred=await commonWrite(a.cookie,'jobs',{action:'transfer',id:jobId,expectedUpdatedAt:revision(jobId),personId});assert.equal(transferred.status,200);assert.equal((await transferred.json()).item.assignedPersonId,personId);
 }
 assert.equal((await commonWrite(manager.cookie,'jobs',{action:'transfer',id:'foreign-j',expectedUpdatedAt:revision('foreign-j'),personId:people[0].id})).status,404);
 f.db.prepare("UPDATE sa_people SET status='nebedirba' WHERE id=?").run(people[0].id);
 assert.equal((await staffRequest(w.cookie,'true')).status,403);
 assert.deepEqual(await ids('collection=jobs&module=calendar'),[]);
 f.db.prepare("UPDATE sa_sessions SET revoked_at=? WHERE user_id=?").run(stamp,w.u);
 assert.equal((await read('collection=jobs&module=calendar')).status,401);
});

check('V4.4 messages real migration schema: send, schedule, receipt isolation, replay and purge',async f=>{
 const login=await attempt(f);assert.equal(login.status,200);const adminCookie=login.headers.get('set-cookie').split(';')[0];
 const org=f.db.prepare('select id from sa_organizations').get().id,admin=f.db.prepare('select id from sa_users').get().id;
 const id=n=>'10000000-0000-4000-8000-'+String(n).padStart(12,'0'),stamp='2026-12-01T10:00:00.000Z';
 function staff(n,o=org,role='worker'){
  const u=id(n),p=id(n+20),token=String.fromCharCode(65+n).repeat(43),mail='message'+n+'@example.invalid';
  f.db.prepare('INSERT INTO sa_people(id,organization_id,data_json,status) VALUES(?,?,?,?)').run(p,o,JSON.stringify({name:'Synthetic staff',role:role==='manager'?'vadybininkas':'darbuotojas',createdAt:stamp}),'aktyvus');
  f.db.prepare('INSERT INTO sa_users(id,email,display_name) VALUES(?,?,?)').run(u,mail,'Synthetic worker');
  f.db.prepare('INSERT INTO sa_memberships(organization_id,user_id,role,active) VALUES(?,?,?,1)').run(o,u,role);
  f.db.prepare('INSERT INTO sa_account_directory(organization_id,user_id,email,display_name,activation_required,activation_completed_at) VALUES(?,?,?,?,1,?)').run(o,u,mail,'Synthetic worker',stamp);
  f.db.prepare('INSERT INTO sa_person_accounts(organization_id,person_id,user_id) VALUES(?,?,?)').run(o,p,u);
  f.db.prepare('INSERT INTO sa_sessions(id,user_id,session_token_hash,expires_at) VALUES(?,?,?,?)').run(id(n+100),u,hash(token),'2099-01-01T00:00:00.000Z');
  f.db.prepare("INSERT INTO sa_user_permissions(organization_id,user_id,module,access) VALUES(?,?,?,'edit')").run(o,u,'messages');
  return {u,cookie:'__Host-sa_session='+token};
 }
 const worker=staff(4),other=staff(5),manager=staff(7,org,'manager');f.db.prepare('INSERT INTO sa_organizations(id,name) VALUES(?,?)').run(id(99),'Foreign');const foreign=staff(6,id(99));
 const call=(query,body,cookie=adminCookie,flag='true')=>previewOnly(messages)({request:new Request(CORE_PREVIEW_ORIGIN+'/api/workspace/messages'+(query?'?'+query:''),{method:body?'POST':'GET',headers:{cookie,...(body?{origin:CORE_PREVIEW_ORIGIN,'content-type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})}),env:{...f.env,...envCfg,SA_V4_ORIGIN:CORE_PREVIEW_ORIGIN,SA_V4_STAFF_PREVIEW_ENABLED:flag}});
 // Install the exact post-migration mailbox compatibility fence in this synthetic database only.
 for(const sql of fenceInstallSql(MAILBOX_TABLES))f.db.exec(sql);
 const cmd={action:'send',requestId:id(50),title:'Synthetic only',body:'Fixture only',kind:'response',recipients:[admin,worker.u],sendAt:null};
 assert.equal((await call('',cmd)).status,503);
 assert.equal(count(f,'sa_staff_messages'),0);assert.equal(count(f,'sa_staff_message_receipts'),0);assert.equal(count(f,'sa_mailbox_fence_permit'),0);
 f.db.exec("UPDATE sa_mailbox_fence_state SET phase='open' WHERE id=1");
 assert.equal((await call('',{...cmd,recipients:[foreign.u]})).status,409);assert.equal(count(f,'sa_staff_messages'),0);
 f.db.prepare("UPDATE sa_user_permissions SET access='view' WHERE organization_id=? AND user_id=? AND module='messages'").run(org,worker.u);
 assert.equal((await call('',cmd,worker.cookie)).status,403);
 f.db.prepare("UPDATE sa_user_permissions SET access='edit' WHERE organization_id=? AND user_id=? AND module='messages'").run(org,worker.u);
 assert.equal((await call('',cmd)).status,200);assert.equal(count(f,'sa_staff_messages'),1);assert.equal(count(f,'sa_staff_message_receipts'),2);
 assert.throws(()=>f.db.prepare('UPDATE sa_staff_messages SET title=? WHERE id=?').run('legacy mutation',cmd.requestId),/SA_FENCE_WRITER_DENIED/);
 assert.equal(f.db.prepare('SELECT title FROM sa_staff_messages WHERE id=?').get(cmd.requestId).title,cmd.title);
 assert.equal(count(f,'sa_mailbox_fence_permit'),0);
 assert.equal((await call('',cmd)).status,200);assert.equal(count(f,'sa_staff_message_receipts'),2);
 assert.equal((await call('',{...cmd,title:'changed'})).status,409);
 const sent=await call('action=outbox');assert.equal(sent.status,200);assert.equal((await sent.json()).receipts.length,2);
 const a=await call('action=inbox&view=gauti',undefined,worker.cookie);assert.equal(a.status,200);const item=(await a.json()).items[0];assert.equal(item.message.id,cmd.requestId);
 assert.equal((await call('action=inbox&view=gauti',undefined,worker.cookie,'false')).status,403);
 assert.deepEqual((await (await call('action=inbox&view=gauti',undefined,other.cookie)).json()).items,[]);
 assert.equal((await call('',{action:'ack',id:item.receipt.id,response:'sutinku'},other.cookie)).status,409);
 assert.equal((await call('',{action:'ack',id:item.receipt.id,response:'sutinku'},worker.cookie)).status,200);
 assert.equal((await call('',{action:'reply',id:item.receipt.id,text:'Synthetic reply'},worker.cookie)).status,200);
 // Legacy reply remains slot 1; only one further recipient reply is possible.
 const reply=(n,side,text='Synthetic follow-up')=>({action:'thread_reply',id:item.receipt.id,side,requestId:id(n),text});
 assert.equal((await call('',reply(60,'recipient'),other.cookie)).status,409);
 assert.equal((await call('',reply(60,'recipient'),foreign.cookie)).status,409);
 assert.equal((await call('',reply(60,'sender'),worker.cookie)).status,409);
 assert.equal((await call('',reply(60,'recipient'),worker.cookie)).status,200);
 assert.equal((await call('',reply(60,'recipient'),worker.cookie)).status,200);
 assert.equal((await call('',reply(60,'recipient','different'),worker.cookie)).status,409);
 assert.equal((await call('',reply(61,'recipient'),worker.cookie)).status,409);
 assert.equal((await call('',reply(62,'sender'))).status,200);
 assert.equal((await call('',reply(63,'sender'))).status,200);
 assert.equal((await call('',reply(64,'sender'))).status,409);
 assert.equal(count(f,'sa_message_thread_replies'),3);
 const thread=(await (await call('action=inbox&view=gauti',undefined,worker.cookie)).json()).items[0].receipt;
 assert.equal(thread.reply_text,'Synthetic reply');assert.equal(thread.thread_replies.length,3);
 assert.equal((await call('',{action:'thread_read',id:item.receipt.id,side:'recipient',ids:[id(60)]},worker.cookie)).status,409);
 assert.equal((await call('',{action:'thread_read',id:item.receipt.id,side:'recipient',ids:[id(62)]},other.cookie)).status,409);
 assert.equal((await call('',{action:'thread_read',id:item.receipt.id,side:'recipient',ids:[id(62),id(63)]},worker.cookie)).status,200);
 assert.equal(f.db.prepare("SELECT count(*) AS n FROM sa_message_thread_replies WHERE side='sender' AND read_at IS NOT NULL").get().n,2);

 // Seed terminal PUSH outcomes in the synthetic SQLite fixture only; no provider delivery.
 const push="INSERT INTO sa_push_outbox(id,organization_id,recipient_id,message_id,title,body,target_path,available_at,status) VALUES(?,?,?,?,?,'','/',?,?)";
 const outcomes=[['sa-msg:'+item.receipt.id,worker.u,'sent'],['sa-reply:'+item.receipt.id,admin,'sent'],['sa-thread:'+id(60),admin,'sent'],['sa-thread:'+id(62),worker.u,'sent'],['sa-thread:'+id(63),worker.u,'failed']];
 const seeded=await writeMailboxBatch(f.env.SA_DB,outcomes.map(([event,target,status])=>f.env.SA_DB.prepare(push).bind(event,org,target,cmd.requestId,'Synthetic PUSH',stamp,status)));
 assert.deepEqual(seeded.map(x=>x.meta.changes),[1,1,1,1,1]);
 assert.equal(count(f,'sa_mailbox_fence_permit'),0);
 assert.equal((await call('',{action:'purge',id:item.receipt.id,confirmed:true},worker.cookie)).status,409);
 assert.equal((await call('',{action:'hide',id:item.receipt.id,hide:true},worker.cookie)).status,200);
 assert.equal((await call('',{action:'purge',id:item.receipt.id,confirmed:true},worker.cookie)).status,200);
 assert.equal(count(f,'sa_staff_message_receipts'),1);assert.equal(count(f,'sa_staff_message_purge_audit'),1);assert.equal(count(f,'sa_message_thread_replies'),0);
 const archivedResponse=await call('action=outbox');assert.equal(archivedResponse.status,200);
 const archived=await archivedResponse.json();assert.equal(archived.receipts.length,2);
 const retained=archived.receipts.find(x=>x.recipient_id===worker.u);
 assert.equal(retained.id,item.receipt.id);assert.equal(retained.reply_text,'Synthetic reply');assert.ok(retained.purged_at);
 assert.deepEqual(retained.thread_replies.map(x=>[x.id,x.side,x.text]).sort((a,b)=>a[0].localeCompare(b[0])),[[id(60),'recipient','Synthetic follow-up'],[id(62),'sender','Synthetic follow-up'],[id(63),'sender','Synthetic follow-up']]);
 assert.equal(retained.thread_replies.filter(x=>x.side==='sender'&&x.read_at).length,2);
 assert.equal(retained.push_status,'sent');assert.equal(retained.reply_push_status,'sent');
 assert.deepEqual(retained.thread_replies.map(x=>[x.id,x.push_status]).sort((a,b)=>a[0].localeCompare(b[0])),[[id(60),'sent'],[id(62),'sent'],[id(63),'failed']]);
 assert.equal(count(f,'sa_push_outbox'),0);
 assert.equal(archived.receipts.find(x=>x.recipient_id===admin).reply_text,null);
 for(const participant of [worker,other,foreign]){
  const ownOutbox=await call('action=outbox',undefined,participant.cookie);assert.equal(ownOutbox.status,200);
  assert.ok(!(await ownOutbox.json()).receipts.some(x=>x.id===item.receipt.id));
 }
 assert.deepEqual((await (await call('action=inbox&view=gauti',undefined,worker.cookie)).json()).items,[]);
 const future=new Date(Date.now()+3600000).toISOString();
 assert.equal((await call('',{...cmd,requestId:id(51),recipients:[worker.u],sendAt:future})).status,200);
 assert.equal((await call('',{action:'hide_sent',ids:[id(50)]},worker.cookie)).status,409);
 assert.equal((await call('',{action:'hide_sent',ids:[id(50),id(51)]})).status,409);
 assert.equal(count(f,'sa_message_sender_hidden'),0);
 assert.equal((await call('',{action:'hide_sent',ids:[id(50)]})).status,200);
 assert.equal((await call('',{action:'hide_sent',ids:[id(50)]})).status,200);
 const hidden=(await (await call('action=outbox')).json()).messages;assert.equal(hidden.length,1);assert.equal(hidden[0].id,id(51));
 assert.equal((await (await call('action=inbox&view=gauti')).json()).items[0].message.id,id(50));
 assert.equal(count(f,'sa_staff_messages'),2);

 assert.deepEqual((await (await call('action=inbox&view=gauti',undefined,worker.cookie)).json()).items,[]);
 f.db.prepare("UPDATE sa_user_permissions SET access='none' WHERE organization_id=? AND user_id=? AND module='messages'").run(org,worker.u);
 assert.equal((await call('action=inbox&view=gauti',undefined,worker.cookie)).status,403);
 assert.equal(count(f,'sa_push_outbox'),0);
 f.db.prepare("UPDATE sa_user_permissions SET access='edit' WHERE organization_id=? AND user_id=? AND module='messages'").run(org,worker.u);
 const contacts=await (await call('action=recipients',undefined,worker.cookie)).json();assert.ok(contacts.items.some(x=>x.userId===admin));assert.ok(!contacts.items.some(x=>x.userId===foreign.u));
 assert.equal((await call('',{...cmd,requestId:id(70),recipients:[foreign.u]},worker.cookie)).status,409);
 assert.equal((await call('',{...cmd,requestId:id(70),recipients:[admin,other.u]},worker.cookie)).status,200);
 const ownSent=await (await call('action=outbox',undefined,worker.cookie)).json();assert.deepEqual(ownSent.messages.map(x=>x.id),[id(70)]);
 assert.equal((await (await call('action=outbox',undefined,other.cookie)).json()).messages.length,0);assert.ok(!(await (await call("action=outbox")).json()).messages.some(x=>x.id===id(70)));
 const ownInbox=(await (await call('action=inbox&view=gauti',undefined,other.cookie)).json()).items.find(x=>x.message.id===id(70));assert.ok(ownInbox);
 const receipt=ownInbox.receipt.id;
 assert.equal((await call('',{action:'thread_reply',id:receipt,side:'recipient',requestId:id(71),text:'Received'},other.cookie)).status,200);
 assert.equal((await call('',{action:'thread_reply',id:receipt,side:'sender',requestId:id(72),text:'Reply'},worker.cookie)).status,200);
 const ownAfter=await (await call('action=outbox',undefined,worker.cookie)).json();assert.equal(ownAfter.receipts.find(x=>x.id===receipt).thread_replies.length,2);
 f.db.prepare("UPDATE sa_user_permissions SET access='view' WHERE organization_id=? AND user_id=? AND module='messages'").run(org,worker.u);
 assert.equal((await call('action=outbox',undefined,worker.cookie)).status,403);
 assert.equal((await call('',{...cmd,requestId:id(73),recipients:[admin]},worker.cookie)).status,403);
 const mgrCmd={...cmd,requestId:id(74),recipients:[admin,worker.u]};
 assert.equal((await call('',mgrCmd,manager.cookie)).status,200);
 assert.deepEqual((await (await call('action=outbox',undefined,manager.cookie)).json()).messages.map(x=>x.id),[id(74)]);
 assert.ok((await (await call('action=inbox&view=gauti',undefined,worker.cookie)).json()).items.some(x=>x.message.id===id(74)));
 f.db.prepare("UPDATE sa_user_permissions SET access='none' WHERE organization_id=? AND user_id=? AND module='messages'").run(org,manager.u);
 assert.equal((await call('action=inbox&view=gauti',undefined,manager.cookie)).status,403);
 assert.equal((await call('',{...mgrCmd,requestId:id(75)},manager.cookie)).status,403);
 assert.equal(count(f,'sa_mailbox_fence_permit'),0);
 assert.deepEqual(f.db.prepare('PRAGMA foreign_key_check').all(),[]);
});
check('V4.4 history returns only current admin tenant and never details_json',async f=>{
 const login=await attempt(f);assert.equal(login.status,200);const cookie=login.headers.get('set-cookie').split(';')[0],org=f.db.prepare('select id from sa_organizations').get().id,user=f.db.prepare('select id from sa_users').get().id;
 f.db.prepare('INSERT INTO sa_organizations(id,name) VALUES(?,?)').run('history-foreign','Foreign');
 const q=f.db.prepare("INSERT INTO sa_activity_log(id,organization_id,actor_id,action,subject_type,subject_id,details_json) VALUES(?,?,?,'job.create','job',?,?)");
 q.run('own-history',org,user,'own-job',JSON.stringify({secret:'fixture-secret'}));q.run('foreign-history','history-foreign',null,'foreign-job','{}');
 const call=(query)=>previewOnly(readHistory)({request:new Request(CORE_PREVIEW_ORIGIN+'/api/workspace/history?'+query,{headers:{cookie}}),env:{...f.env,...envCfg,SA_V4_ORIGIN:CORE_PREVIEW_ORIGIN}});
 const r=await call('from=&to=&page=0');assert.equal(r.status,200);const v=await r.json();assert.ok(v.events.some(e=>e.id==='own-history'));assert.ok(!JSON.stringify(v).includes('foreign-history'));assert.ok(!JSON.stringify(v).includes('fixture-secret'));assert.equal((await call('from=&to=&page=1000')).status,400);
 f.db.exec("UPDATE sa_sessions SET revoked_at='2026-12-01T00:00:00Z'");assert.equal((await call('from=&to=&page=0')).status,401);
});

check('V4.5.12 persisted templates are organization scoped and never elevate roles',async f=>{
 const login=await attempt(f);assert.equal(login.status,200);const cookie=login.headers.get('set-cookie').split(';')[0];
 const call=(body)=>previewOnly(accountAdmin)({request:new Request(CORE_PREVIEW_ORIGIN+'/api/workspace/accounts',{method:body?'POST':'GET',headers:{cookie,...(body?{origin:CORE_PREVIEW_ORIGIN,'content-type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})}),env:{...f.env,...envCfg,SA_V4_ORIGIN:CORE_PREVIEW_ORIGIN}});
 assert.equal((await call({action:'save_template',role:'admin',permissions:{jobs:'edit'}})).status,400);
 // V4.5.71 explicitly allows shared settings; unrecognized or privileged account grants still fail closed.
 assert.equal((await call({action:'save_template',role:'manager',permissions:{account:'edit'}})).status,400);
 assert.equal((await call({action:'save_template',role:'manager',permissions:{jobs:'edit'},organizationId:'foreign'})).status,400);
 const result=await call({action:'save_template',role:'manager',permissions:{jobs:'edit',messages:'view'}});assert.equal(result.status,200);
 const templates=(await (await call()).json()).templates;assert.equal(templates.manager.jobs,'edit');assert.equal(templates.manager.messages,'view');assert.equal(templates.manager.settings,'none');assert.equal(templates.worker,undefined);
 // Explicit settings permission is allowed, but templates never change existing membership or grant omitted rights.
 const withSettings=await call({action:'save_template',role:'manager',permissions:{jobs:'edit',messages:'view',settings:'edit'}});assert.equal(withSettings.status,200);
 const updated=(await (await call()).json()).templates;assert.equal(updated.manager.settings,'edit');assert.equal(updated.manager.analytics,'none');assert.equal(updated.manager.storage,'none');assert.equal(updated.worker,undefined);
 assert.equal(f.db.prepare("SELECT count(*) n FROM sa_memberships WHERE role='admin'").get().n,1);
 assert.equal(count(f,'sa_account_access_templates'),1);
});

for(const staffRole of ['worker','manager'])check('V4.5.15 '+staffRole+' complete invitation, password, session, reset, deletion and same-email reinvite',async f=>{
 const cfg={...envCfg,SA_ACCOUNT_TOKEN_ISSUE_ENABLED:'true'};
 const admin=await attempt(f);assert.equal(admin.status,200);const adminCookie=admin.headers.get('set-cookie').split(';')[0];
 const req=(data)=>accountAdmin({request:new Request(origin+'/api/workspace/accounts',{method:data===undefined?'GET':'POST',headers:{cookie:adminCookie,...(data===undefined?{}:{origin,'content-type':'application/json'})},...(data===undefined?{}:{body:JSON.stringify(data)})}),env:{...f.env,...cfg}});
 const pr=data=>writePerson({request:new Request(origin+'/api/workspace/people',{method:'POST',headers:{cookie:adminCookie,origin,'content-type':'application/json'},body:JSON.stringify(data)}),env:{...f.env,...cfg}});
 const profile=await pr({action:'create',data:{name:'Lifecycle '+staffRole,role:staffRole==='worker'?'darbuotojas':'vadybininkas',status:'aktyvus',startedAt:'2026-01-01'}});assert.equal(profile.status,201);const person=(await profile.json()).person;
 const address=staffRole+'@example.com',newPassword='Synthetic123',replacement='Replacement1';
 const cmd={action:'prepare',personId:person.id,email:address,permissions:{jobs:'view'}};
 let account=(await (await req(cmd)).json()).account;assert.equal(account.role,staffRole);
 const action=(kind,extra={})=>req({action:kind,userId:account.userId,revision:account.revision,...extra});
 const reload=async()=>{account=(await (await req(undefined)).json()).accounts.find(x=>x.userId===account.userId);};
 const issue=async kind=>{const r=await action(kind);assert.equal(r.status,200);return new URL((await r.json()).manualLink).hash.slice(7);};
 const call=(kind,body,headers={},method='POST')=>f.call(kind,body,headers,cfg,method);
 const me=cookie=>call('access',undefined,{cookie},'GET');
 const staff=cookie=>staffEligibility({request:new Request(CORE_PREVIEW_ORIGIN+'/api/workspace/staff-access',{headers:{cookie}}),env:{...f.env,...cfg,SA_V4_ORIGIN:CORE_PREVIEW_ORIGIN,SA_V4_STAFF_PREVIEW_ENABLED:'true'}});
 const getCookie=r=>{assert.equal(r.status,200);return r.headers.get('set-cookie').split(';')[0];};
 const token=await issue('invite');assert.equal((await call('invite-info',{token})).status,200);
 const activated=getCookie(await call('redeem',{token,password:newPassword}));assert.equal((await (await me(activated)).json()).role,staffRole);assert.equal((await staff(activated)).status,200);
 assert.equal((await call('redeem',{token,password:newPassword})).status,400);
 assert.equal((await call('logout',undefined,{cookie:activated})).status,200);assert.equal((await me(activated)).status,401);
 const logged=getCookie(await call('login',{email:address,password:newPassword}));assert.equal((await (await me(logged)).json()).role,staffRole);assert.equal((await staff(logged)).status,200);
 await reload();assert.equal(account.state,'active');const reset=await issue('reset_password');assert.equal((await call('reset-info',{token:reset})).status,200);
 const replaced=getCookie(await call('reset',{token:reset,password:replacement}));assert.equal((await me(logged)).status,401);assert.equal((await me(replaced)).status,200);assert.equal((await staff(replaced)).status,200);
 assert.equal((await call('login',{email:address,password:newPassword})).status,401);
 const again=getCookie(await call('login',{email:address,password:replacement}));assert.equal((await me(again)).status,200);
 await reload();const oldId=account.userId;
 const removed=await action('delete',{confirmation:address});assert.equal(removed.status,200);assert.equal((await removed.json()).account.email,'');assert.equal((await me(again)).status,401);assert.equal((await me(replaced)).status,401);assert.equal((await staff(again)).status,401);
 assert.equal((await call('login',{email:address,password:replacement})).status,401);
 const newAccount=await req({...cmd,permissions:{}});assert.equal(newAccount.status,201);account=(await newAccount.json()).account;assert.notEqual(account.userId,oldId);assert.equal(account.permissions.jobs,'none');
 const newToken=await issue('invite');assert.notEqual(newToken,token);assert.equal((await me(getCookie(await call('redeem',{token:newToken,password:newPassword})))).status,200);
 assert.equal(f.db.prepare('PRAGMA foreign_key_check').all().length,0);
});
check('V4.5.15 explicitly releases a legacy deleted account email, no automatic data cleanup',async f=>{
 const admin=await attempt(f);const cookie=admin.headers.get('set-cookie').split(';')[0];const cfg={...f.env,...envCfg};
 const req=data=>accountAdmin({request:new Request(origin+'/api/workspace/accounts',{method:'POST',headers:{cookie,origin,'content-type':'application/json'},body:JSON.stringify(data)}),env:cfg});
 const pr=data=>writePerson({request:new Request(origin+'/api/workspace/people',{method:'POST',headers:{cookie,origin,'content-type':'application/json'},body:JSON.stringify(data)}),env:cfg});
 const p=(await (await pr({action:'create',data:{name:'Legacy Test',role:'darbuotojas',status:'aktyvus',startedAt:'2026-01-01'}})).json()).person;
 const cmd={action:'prepare',personId:p.id,email:'legacy@example.com'};const a=(await (await req(cmd)).json()).account;
 const stamp='2026-12-01T00:00:00.000Z';
 f.db.prepare('UPDATE sa_users SET deleted_at=?,suspended_at=? WHERE id=?').run(stamp,stamp,a.userId);
 f.db.prepare('UPDATE sa_account_directory SET deleted_at=?,suspended_at=? WHERE user_id=?').run(stamp,stamp,a.userId);
 f.db.prepare('UPDATE sa_memberships SET active=0 WHERE user_id=?').run(a.userId);
 assert.equal((await req(cmd)).status,409);
 const released=await req({action:'delete',userId:a.userId,revision:a.revision,confirmation:cmd.email});assert.equal(released.status,200);assert.equal((await released.json()).account.email,'');
 assert.equal((await req(cmd)).status,201);assert.equal(f.db.prepare('PRAGMA foreign_key_check').all().length,0);
});

check("V4.5.16 runtime probe forbidden outside exact Preview, even for admin",async f=>{const r=await attempt(f);const cookie=r.headers.get("set-cookie").split(";")[0];const p=await accountAdmin({request:new Request(origin+"/api/workspace/accounts",{method:"POST",headers:{cookie,origin,"content-type":"application/json"},body:JSON.stringify({action:"runtime_kdf_probe",algorithm:"candidate"})}),env:{...f.env,...envCfg}});assert.equal(p.status,403);});

check('object plan endpoint uploads, verifies, restores and purges real request lifecycle in isolated test storage',async f=>{
 const login=await attempt(f);assert.equal(login.status,200);const cookie=login.headers.get('set-cookie').split(';')[0];
 const org=f.db.prepare('select id from sa_organizations').get().id,address=crypto.randomUUID(),id=crypto.randomUUID(),foreign=crypto.randomUUID(),foreignAddress=crypto.randomUUID();
 f.db.prepare('insert into sa_addresses(id,organization_id,data_json) values(?,?,?)').run(address,org,'{}');
 f.db.prepare('insert into sa_organizations(id,name) values(?,?)').run(foreign,'Other');
 f.db.prepare('insert into sa_addresses(id,organization_id,data_json) values(?,?,?)').run(foreignAddress,foreign,'{}');
 const objects=new Map();let seq=0;
 const bucket={
  async head(k){return objects.get(k)??null},async get(k){return objects.get(k)??null},
  async put(k,value,o={}){const prev=objects.get(k),c=o.onlyIf;
   if(c instanceof Headers&&c.get('if-none-match')==='*'&&prev||c?.etagMatches&&c.etagMatches!==prev?.etag)return null;
   const b=typeof value==='string'?new TextEncoder().encode(value):Uint8Array.from(value);
   if(o.sha256)assert.equal(createHash('sha256').update(b).digest('hex'),o.sha256);
   const item={key:k,etag:String(++seq),size:b.length,customMetadata:o.customMetadata,httpMetadata:o.httpMetadata,arrayBuffer:async()=>b.slice().buffer};objects.set(k,item);return item;
  },async delete(k){objects.delete(k)},async list({prefix}){return {objects:[...objects.values()].filter(o=>o.key.startsWith(prefix)),truncated:false}}
 };
 const env={...f.env,...envCfg,SA_V4_ORIGIN:CORE_PREVIEW_ORIGIN,SA_V4_MEDIA_SCHEMA_READY:'true',SA_V4_MEDIA_PREVIEW_ENABLED:'true',SA_TEST_R2:bucket};
 const req=(query='',body,headers={})=>objectPlanMedia({env,request:new Request(CORE_PREVIEW_ORIGIN+'/api/workspace/object-plans'+query,{method:body===undefined?'GET':'POST',headers:{cookie,...(body===undefined?{}:{origin:CORE_PREVIEW_ORIGIN}),...(body!==undefined&&!(body instanceof FormData)?{'content-type':'application/json'}:{}),...headers},...(body===undefined?{}:{body:body instanceof FormData?body:JSON.stringify(body)})})});
 const bytes=Uint8Array.from([82,73,70,70,18,0,0,0,87,69,66,80,86,80,56,76,5,0,0,0,47,0,0,0,0,0]);
 const form=(addressId=address)=>{const f=new FormData();f.append('full',new Blob([bytes],{type:'image/webp'}),'full.webp');f.append('thumb',new Blob([bytes],{type:'image/webp'}),'thumb.webp');f.append('meta',JSON.stringify({id,addressId,width:1,height:1}));return f;};
 assert.equal((await req('',form(foreignAddress))).status,404);assert.equal(objects.size,0);
 const uploaded=await req('',form());assert.equal(uploaded.status,200,await uploaded.clone().text());assert.equal((await uploaded.json()).id,id);assert.equal(objects.size,3);
 const q='?addressId='+address,photo=q+'&id='+id+'&kind=full';
 assert.equal((await (await req(q)).json()).items[0].id,id);assert.deepEqual(new Uint8Array(await (await req(photo)).arrayBuffer()),bytes);
 assert.equal((await req('',form())).status,409);
 const command=action=>({action,addressId:address,id,confirmed:true});
 assert.equal((await req('',command('purge'))).status,409);
 assert.equal((await req('',command('trash'))).status,200);
 assert.equal((await (await req(q)).json()).items.length,0);assert.equal((await (await req('?trash=1')).json()).items[0].id,id);
 assert.equal((await req(photo)).status,404);assert.deepEqual(new Uint8Array(await (await req(photo+'&trash=1')).arrayBuffer()),bytes);
 assert.equal((await req('',command('restore'))).status,200);assert.equal((await (await req(q)).json()).items[0].id,id);
 assert.equal((await req('',command('trash'))).status,200);assert.equal((await req('',command('purge'))).status,200);assert.equal(objects.size,1);assert.equal([...objects.values()][0].customMetadata.state,'deleted');
 assert.equal((await (await req('?trash=1')).json()).items.length,0);assert.equal((await req('',form())).status,409);
});

check('personnel batch is atomic, tenant-bound, preserves unknown dates and never creates accounts',async f=>{
 const login=await attempt(f);assert.equal(login.status,200);const cookie=login.headers.get('set-cookie').split(';')[0];
 const req=(data,c=cookie)=>writePerson({request:new Request(origin+'/api/workspace/people',{method:'POST',headers:{origin,'content-type':'application/json',...(c?{cookie:c}:{})},body:JSON.stringify(data)}),env:{...f.env,...envCfg}});
 const rows=[{name:'Synthetic One',role:'darbuotojas',status:'aktyvus',position:'valytojas',positionTitle:'Valytoja'},{name:'Synthetic Two',role:'vadybininkas',status:'aktyvus',position:'vadybininkas',positionTitle:'Vadybininkė'}];
 const cmd={action:'createBatch',rows};
 assert.equal((await req(cmd,'')).status,401);assert.equal((await req({...cmd,org:'other'})).status,400);
 assert.equal((await req({...cmd,rows:[rows[0],rows[0]]})).status,400);
 assert.equal((await req({...cmd,rows:[rows[0],{...rows[1],startedAt:'2026-02-31'}]})).status,400);assert.equal(count(f,'sa_people'),0);
 const result=await req(cmd);assert.equal(result.status,201,await result.clone().text());const saved=(await result.json()).people;assert.equal(saved.length,2);assert.equal(saved[0].name,rows[0].name);assert.equal(saved[0].startedAt,undefined);assert.deepEqual(saved[0].employmentPeriods,[]);
 assert.equal(count(f,'sa_users'),1);assert.equal(count(f,'sa_person_accounts'),0);assert.equal(count(f,'sa_people'),2);assert.equal(f.db.prepare("select count(*) n from sa_activity_log where subject_type='person'").get().n,2);
 assert.equal((await req({...cmd,rows:[{...rows[0],name:'New Synthetic'},rows[1]]})).status,409);assert.equal(count(f,'sa_people'),2);
 const updated=await req({action:'update',id:saved[0].id,expectedUpdatedAt:saved[0].updatedAt,data:{...rows[0],startedAt:'2026-01-01'}});assert.equal(updated.status,200);assert.equal((await updated.json()).person.employmentPeriods[0].startedAt,'2026-01-01');
 f.db.exec("UPDATE sa_memberships SET role='worker'");assert.equal((await req(cmd)).status,403);assert.equal(count(f,'sa_people'),2);
});

check("DC personnel grant requires authenticated SA admin, exact origin, explicit scope and revocation",async f=>{
 const login=await attempt(f);assert.equal(login.status,200);const cookie=login.headers.get("set-cookie").split(";")[0];
 const req=(data,headers={})=>dcPersonnelGrants({request:new Request(origin+"/api/workspace/dc-personnel-grants",{method:data===undefined?"GET":"POST",headers:{cookie,...(data===undefined?{}:{origin,"content-type":"application/json"}),...headers},...(data===undefined?{}:{body:JSON.stringify(data)})}),env:{...f.env,...envCfg}});
 assert.equal((await (await req()).json()).ready,false);
 const actorId="00000000-0000-4000-8000-000000000023",c={action:"grant",actorId,actorEmail:"synthetic-delegate@example.invalid",confirmation:"SUTEIKTI DC PERSONALUI"};
 assert.equal((await req(c)).status,503);
 f.db.exec(readFileSync("research/sa-dc-personnel/0016-candidate.sql","utf8"));
 assert.equal((await req(c,{cookie:""})).status,401);
 assert.equal((await req(c,{origin:"https://other.invalid"})).status,403);
 assert.equal((await req({...c,organizationId:"foreign"})).status,400);
 assert.equal((await req({...c,confirmation:"wrong"})).status,400);
 const saved=await req(c);assert.equal(saved.status,200,await saved.clone().text());const id=(await saved.json()).id;
 assert.equal((await (await req()).json()).grants[0].actorId,actorId);
 assert.equal((await req(c)).status,409);
 assert.equal(count(f,"sa_users"),1);assert.equal(count(f,"sa_person_accounts"),0);
 f.db.exec("UPDATE sa_memberships SET role='worker'");assert.equal((await req()).status,403);assert.equal((await req({action:"revoke",id,confirmation:"ATŠAUKTI DC PERSONALĄ"})).status,403);f.db.exec("UPDATE sa_memberships SET role='admin'");
 assert.equal((await req({action:"revoke",id:"00000000-0000-4000-8000-000000000099",confirmation:"ATŠAUKTI DC PERSONALĄ"})).status,409);
 assert.equal((await req({action:"revoke",id,confirmation:"ATŠAUKTI DC PERSONALĄ"})).status,200);
 assert.equal((await (await req()).json()).grants.length,0);assert.ok(f.db.prepare("SELECT revoked_at FROM sa_dc_personnel_grants WHERE id=?").get(id).revoked_at);
 assert.equal(f.db.prepare("SELECT count(*) n FROM sa_activity_log WHERE subject_type='dc_personnel_grant'").get().n,2);
});

check("DC Control Center scope expansion requires owner, parent, exact revision and revocation",async f=>{
 const login=await attempt(f);assert.equal(login.status,200);const cookie=login.headers.get("set-cookie").split(";")[0];
 const req=(handler,path,data,headers={})=>handler({request:new Request(origin+"/api/workspace/"+path,{method:data===undefined?"GET":"POST",headers:{cookie,...(data===undefined?{}:{origin,"content-type":"application/json"}),...headers},...(data===undefined?{}:{body:JSON.stringify(data)})}),env:{...f.env,...envCfg}});
 const scopes=(data,headers)=>req(dcControlScopes,"dc-control-scopes",data,headers);
 const grants=data=>req(dcPersonnelGrants,"dc-personnel-grants",data);
 assert.equal((await (await scopes()).json()).ready,false);
 f.db.exec(readFileSync("research/sa-dc-personnel/0016-candidate.sql","utf8"));
 f.db.exec(readFileSync("research/sa-gpt-control-v2/0017-candidate.sql","utf8"));
 const parent=await grants({action:"grant",actorId:"00000000-0000-4000-8000-000000000023",actorEmail:"synthetic-delegate@example.invalid",confirmation:"SUTEIKTI DC PERSONALUI"});assert.equal(parent.status,200);
 const grantId=(await parent.json()).id;
 const initial=await (await scopes()).json();assert.deepEqual(initial.grants[0].scopes,{});assert.equal(initial.grants[0].revision,null);
 const cmd={action:"replace",grantId,expectedRevision:null,scopes:{jobs:"write",objects:"read"},confirmation:"PATVIRTINTI GPT MODULIU TEISES"};
 assert.equal((await scopes(cmd,{cookie:""})).status,401);assert.equal((await scopes(cmd,{origin:"https://other.invalid"})).status,403);
 assert.equal((await scopes({...cmd,scopes:{"*":"critical"}})).status,400);
 assert.equal((await scopes({...cmd,grantId:"00000000-0000-4000-8000-000000000099"})).status,409);
 const first=await scopes(cmd);assert.equal(first.status,200,await first.clone().text());const saved=await first.json();assert.deepEqual(saved.scopes,cmd.scopes);
 assert.equal((await scopes(cmd)).status,409);
 const next=await scopes({...cmd,expectedRevision:saved.revision,scopes:{}});assert.equal(next.status,200,await next.clone().text());const updated=await next.json();
 f.db.exec("UPDATE sa_memberships SET role='worker'");assert.equal((await scopes()).status,403);f.db.exec("UPDATE sa_memberships SET role='admin'");
 assert.equal((await grants({action:"revoke",id:grantId,confirmation:"ATŠAUKTI DC PERSONALĄ"})).status,200);
 assert.equal((await (await scopes()).json()).grants.length,0);assert.equal((await scopes({...cmd,expectedRevision:updated.revision})).status,409);
 assert.equal(f.db.prepare("SELECT count(*) n FROM sa_activity_log WHERE subject_type='dc_control_scope'").get().n,2);
 assert.equal(count(f,"sa_users"),1);assert.equal(count(f,"sa_person_accounts"),0);
});

check("Tabelis HTTP uses existing authenticated admin and plain SELECT reads, not a generic failure",async f=>{const logged=await attempt(f);assert.equal(logged.status,200);const cookie=logged.headers.get("set-cookie").split(";")[0],env={...f.env,...envCfg},url=origin+"/api/workspace/tabelis?month=2026-12",get=(headers={cookie})=>tabelisHandler({request:new Request(url,{headers}),env});const originalBatch=env.SA_DB.batch;env.SA_DB.batch=async()=>{throw Error("Tabelis read must not depend on batch")};const response=await get();assert.equal(response.status,200);const v=await response.json();assert.equal(v.ok,true);assert.equal(v.month,"2026-12");assert.deepEqual(v.source.jobs,[]);env.SA_DB.batch=originalBatch;assert.equal((await get({})).status,401);f.db.exec("UPDATE sa_memberships SET role='worker'");assert.equal((await get()).status,403);});

check("Tabelis authenticated populated month uses simple reads and reports the failing collection without exposing SQL",async f=>{
 const logged=await attempt(f);assert.equal(logged.status,200);const cookie=logged.headers.get("set-cookie").split(";")[0],org=f.db.prepare("SELECT id FROM sa_organizations").get().id,stamp="2026-12-09T08:00:00.000Z";
 f.db.prepare("INSERT INTO sa_people(id,organization_id,data_json,status,updated_at) VALUES(?,?,?,?,?)").run("tabelis-p",org,JSON.stringify({name:"Synthetic worker",role:"darbuotojas",createdAt:stamp}),"aktyvus",stamp);
 f.db.prepare("INSERT INTO sa_addresses(id,organization_id,data_json,status,updated_at) VALUES(?,?,?,?,?)").run("tabelis-a",org,JSON.stringify({street:"Synthetic address",city:"Kaunas",type:"laiptine",entrances:4,accessCode:"PRIVATE",createdAt:stamp}),"aktyvus",stamp);
 const put=f.db.prepare("INSERT INTO sa_jobs(id,organization_id,address_id,data_json,status,scheduled_date,updated_at) VALUES(?,?,?,?,?,?,?)"),assign=f.db.prepare("INSERT INTO sa_job_account_assignments(organization_id,job_id,person_id) VALUES(?,?,?)");
 const fact={version:1,addressId:"tabelis-a",addressName:"Synthetic address",type:"laiptine",personId:"tabelis-p",personName:"Synthetic worker",stairs:4,territory:null,capturedAt:stamp};
 for(let i=0;i<423;i++){const id="tabelis-"+String(i).padStart(4,"0"),done=i===0;put.run(id,org,"tabelis-a",JSON.stringify({type:"laiptine",worker:"Synthetic worker",priority:"vidutine",createdAt:stamp,history:[],tabelisPlan:fact,...(done?{completedAt:stamp,tabelisCompletion:fact}:{}),notes:"PRIVATE"}),done?"atlikta":"laukia","2026-12-09",stamp);assign.run(org,id,"tabelis-p");}
 const env={...f.env,...envCfg},url=origin+"/api/workspace/tabelis?month=2026-12",get=()=>tabelisHandler({request:new Request(url,{headers:{cookie}}),env});
 const response=await get();assert.equal(response.status,200);const v=await response.json();assert.equal(v.source.jobs.length,423);assert.equal(v.source.jobs.filter(j=>j.status==="atlikta").length,1);assert.equal(v.source.jobs[0].tabelisCompletion.stairs,4);assert.ok(!JSON.stringify(v).includes("PRIVATE"));
 const prepare=env.SA_DB.prepare;env.SA_DB.prepare=function(sql){if(sql.startsWith("SELECT d.id AS id,json_object"))throw Error("synthetic D1 SQL failure with private text");return prepare.call(this,sql);};const failed=await get();assert.equal(failed.status,503);assert.deepEqual(await failed.json(),{ok:false,code:"TABELIS_READ_ADDRESSES_UNCONFIRMED"});env.SA_DB.prepare=prepare;
 assert.equal((await get()).status,200);
});

check("temporary worker is created atomically by the existing authenticated transfer, with no login, no permanent schedule and duplicate protection",async f=>{
 const logged=await attempt(f);assert.equal(logged.status,200);const cookie=logged.headers.get("set-cookie").split(";")[0],org=f.db.prepare("SELECT id FROM sa_organizations").get().id,stamp="2026-12-09T08:00:00.000Z";
 f.db.prepare("INSERT INTO sa_people(id,organization_id,data_json,status,updated_at) VALUES(?,?,?,?,?)").run("sub-p",org,JSON.stringify({name:"Original Worker",role:"darbuotojas",createdAt:stamp}),"aktyvus",stamp);
 f.db.prepare("INSERT INTO sa_addresses(id,organization_id,data_json,status,updated_at) VALUES(?,?,?,?,?)").run("sub-a",org,JSON.stringify({street:"Synthetic address",city:"Kaunas",type:"laiptine",entrances:4,createdAt:stamp}),"aktyvus",stamp);
 const put=f.db.prepare("INSERT INTO sa_jobs(id,organization_id,address_id,data_json,status,scheduled_date,updated_at) VALUES(?,?,?,?,?,?,?)"),assign=f.db.prepare("INSERT INTO sa_job_account_assignments(organization_id,job_id,person_id) VALUES(?,?,?)"),fact={version:1,addressId:"sub-a",addressName:"Synthetic address",type:"laiptine",personId:"sub-p",personName:"Original Worker",stairs:4,territory:null,capturedAt:stamp};
 for(const id of ["sub-j","sub-j2"]){put.run(id,org,"sub-a",JSON.stringify({type:"laiptine",worker:"Original Worker",priority:"vidutine",createdAt:stamp,history:[],tabelisPlan:fact}),"laukia","2026-12-09",stamp);assign.run(org,id,"sub-p");}
 const env={...f.env,...envCfg},req=(data,token=cookie)=>writeCore({request:new Request(origin+"/api/workspace/jobs",{method:"POST",headers:{origin,"content-type":"application/json",cookie:token},body:JSON.stringify(data)}),env},"jobs"),temporary={firstName:"Synthetic",lastName:"Replacement",phone:"+370 612 34567",email:"synthetic@example.test",notes:"One job only"},cmd={action:"transfer",id:"sub-j",expectedUpdatedAt:stamp,temporary};
 const response=await req(cmd);assert.equal(response.status,200);const v=await response.json(),id=v.item.assignedPersonId;assert.ok(id&&id!=="sub-p");const p=JSON.parse(f.db.prepare("SELECT data_json FROM sa_people WHERE id=?").get(id).data_json);assert.equal(p.temporaryWorker,true);assert.equal(p.contactEmail,temporary.email);assert.equal(v.item.tabelisPlan.personId,"sub-p");assert.equal(v.item.history.at(-1).fromPersonId,"sub-p");assert.equal(f.db.prepare("SELECT user_id FROM sa_job_account_assignments WHERE job_id='sub-j'").get().user_id,null);assert.equal(f.db.prepare("SELECT count(*) n FROM sa_person_accounts WHERE person_id=?").get(id).n,0);assert.equal(f.db.prepare("SELECT count(*) n FROM sa_schedule_rules WHERE person_id=?").get(id).n,0);assert.equal(f.db.prepare("SELECT count(*) n FROM sa_address_assignments WHERE person_id=?").get(id).n,0);
 const duplicate=await req({...cmd,id:"sub-j2"});assert.equal(duplicate.status,409);assert.equal(f.db.prepare("SELECT count(*) n FROM sa_people WHERE json_extract(data_json,'$.temporaryWorker')=1").get().n,1);assert.equal(f.db.prepare("SELECT person_id FROM sa_job_account_assignments WHERE job_id='sub-j2'").get().person_id,"sub-p");
 const reused=await req({action:"transfer",id:"sub-j2",expectedUpdatedAt:stamp,personId:id});assert.equal(reused.status,200);assert.equal((await reused.json()).item.assignedPersonId,id);
 const get=await tabelisHandler({request:new Request(origin+"/api/workspace/tabelis?month=2026-12",{headers:{cookie}}),env});assert.equal(get.status,200);const r=await get.json();assert.ok(r.source.people.some(p=>p.id===id&&p.temporaryWorker));assert.ok(!JSON.stringify(r.source).includes(temporary.email));
 const stale=await req({...cmd,temporary:{...temporary,firstName:"Stale",phone:"",email:""}});assert.equal(stale.status,409);assert.equal(f.db.prepare("SELECT count(*) n FROM sa_people WHERE json_extract(data_json,'$.temporaryWorker')=1").get().n,1);
 f.db.exec("UPDATE sa_memberships SET role='worker'");assert.equal((await req(cmd)).status,403);
});

check('D1 budget: route grants remain exact, missing table fails closed, no sqlite_master probe per session',async f=>{
 const login=await attempt(f);assert.equal(login.status,200);const cookie=login.headers.get('set-cookie').split(';')[0];
 const actor=f.db.prepare('select organization_id,user_id from sa_memberships').get();
 f.db.prepare("INSERT INTO sa_user_route_permissions(organization_id,user_id,route_key,access,updated_at) VALUES(?,?,'tabelis','view',?)").run(actor.organization_id,actor.user_id,new Date().toISOString());
 const seen=[],original=f.env.SA_DB.prepare.bind(f.env.SA_DB);
 f.env.SA_DB.prepare=sql=>{seen.push(sql);return original(sql);};
 const access=async()=>await f.call('access',undefined,{cookie},envCfg,'GET');
 let res=await access();assert.equal(res.status,200);assert.equal((await res.json()).routePermissions.tabelis,'view');
 const grantReads=seen.filter(s=>s.includes('LEFT JOIN sa_user_route_permissions rp')&&s.includes('AS employeeAccess'));
 assert.equal(grantReads.length,1);assert.ok(grantReads[0].includes('m.organization_id=? AND m.user_id=? LIMIT 2'));assert.ok(grantReads[0].includes('e.organization_id=m.organization_id'));assert.ok(grantReads[0].includes('e.subject_user_id=m.user_id'));assert.ok(grantReads[0].includes("rp.route_key='tabelis'"));
 assert.ok(!seen.some(s=>s.includes("sqlite_master WHERE type='table' AND name='sa_user_route_permissions'")));
 f.db.prepare("UPDATE sa_user_route_permissions SET access='none' WHERE organization_id=? AND user_id=?").run(actor.organization_id,actor.user_id);
 res=await access();assert.equal((await res.json()).routePermissions.tabelis,'none');
 f.db.exec('DROP TABLE sa_user_route_permissions');res=await access();assert.equal(res.status,200);assert.deepEqual((await res.json()).routePermissions,{tabelis:'none',employeeTabelis:'none'});
 await f.call('logout',undefined,{cookie},envCfg);assert.equal((await access()).status,401);
});
check('D1 budget: unread counts avoid quick-reply schema scan, other reads retain the drift guard',async f=>{
 const login=await attempt(f);assert.equal(login.status,200);const cookie=login.headers.get('set-cookie').split(';')[0];
 const seen=[],original=f.env.SA_DB.prepare.bind(f.env.SA_DB);f.env.SA_DB.prepare=sql=>{seen.push(sql);return original(sql);};
 const read=action=>messages({request:new Request(origin+'/api/workspace/messages?action='+action,{headers:{cookie}}),env:{...f.env,...envCfg}});
 let res=await read('unread_count');assert.equal(res.status,200);let v=await res.json();assert.deepEqual([v.count,v.incoming,v.sent],[0,0,0]);
 assert.ok(!seen.some(s=>s.includes("pragma_table_info('sa_staff_messages')")));
 f.db.exec('DROP TRIGGER sa_quick_answer_sender_gc');seen.length=0;res=await read('unread_count');assert.equal(res.status,200);
 assert.ok(!seen.some(s=>s.includes("pragma_table_info('sa_staff_messages')")));
 res=await read('recipients');assert.equal(res.status,503);assert.ok(seen.some(s=>s.includes("pragma_table_info('sa_staff_messages')")));
 await f.call('logout',undefined,{cookie},envCfg);assert.equal((await read('unread_count')).status,401);
});


check('V4.5.95 real HTTP service assignment: add, normalize duplicate schedules, edit, transfer and remove while preserving evidence and other service',async f=>{
 const login=await attempt(f);assert.equal(login.status,200);const cookie=login.headers.get('set-cookie').split(';')[0];
 const req=(handler,entity,data)=>handler({request:new Request(origin+'/api/workspace/'+entity,{method:'POST',headers:{origin,'content-type':'application/json',cookie},body:JSON.stringify(data)}),env:{...f.env,...envCfg}},entity);
 const worker=async name=>{const r=await req(writePerson,'people',{action:'create',data:{name,role:'darbuotojas',status:'aktyvus',startedAt:'2026-01-01'}});assert.equal(r.status,201);return (await r.json()).person};
 const aWorker=await worker('Grouped worker A'),bWorker=await worker('Grouped worker B');
 const ar=await req(writeCore,'addresses',{action:'create',data:{street:'Grouped service test',city:'Kaunas',type:'abu',status:'aktyvus',entrances:1,instructions:'Test'}});assert.equal(ar.status,201);const a=(await ar.json()).item;
 const today=overviewDate(),draft={address_id:a.id,person_id:aWorker.id,recurrence:'weekly',service_types:['laiptine','teritorija'],stair_days:[1],yard_days:[1,5],single_date:null,start_date:today,start_time:null,travel_mode:'self',company_pass:false,pass_valid_until:null,notes:''};
 const create=d=>req(writeSchedule,'schedules',{action:'create',data:d});
 const first=await create(draft);assert.equal(first.status,201);const r1=(await first.json()).schedule;
 assert.equal((await create({...draft,service_types:['laiptine'],yard_days:[]})).status,409);
 const second=await create({...draft,service_types:['laiptine'],yard_days:[],start_time:'08:00'});assert.equal(second.status,201);const r2=(await second.json()).schedule;
 // Simulate legacy duplicate creation from an earlier version, only inside this synthetic SQLite fixture.
 f.db.prepare('UPDATE sa_schedule_rules SET start_time=NULL WHERE id=?').run(r2.id);
 f.db.prepare("UPDATE sa_jobs SET data_json=json_remove(data_json,'$.startTime') WHERE id IN(SELECT job_id FROM sa_schedule_occurrences WHERE schedule_id=?)").run(r2.id);
 const protectedId=f.db.prepare("SELECT job_id FROM sa_schedule_occurrences WHERE schedule_id=? AND service='laiptine' AND work_date>? ORDER BY work_date LIMIT 1").get(r2.id,today).job_id;
 f.db.prepare("UPDATE sa_jobs SET data_json=json_insert(data_json,'$.history[#]',json_object('at',?,'text','Protected manual history')) WHERE id=?").run(new Date().toISOString(),protectedId);
 const protectedBefore=f.db.prepare('SELECT * FROM sa_jobs WHERE id=?').get(protectedId),yardBefore=f.db.prepare("SELECT j.* FROM sa_jobs j JOIN sa_schedule_occurrences o ON o.job_id=j.id WHERE o.schedule_id=? AND o.service='teritorija' ORDER BY j.id").all(r1.id);
 const active=()=>f.db.prepare('SELECT * FROM sa_schedule_rules WHERE address_id=? AND active=1 ORDER BY id').all(a.id),rules=service=>active().filter(r=>JSON.parse(r.service_types).includes(service));
 const command=(operation,service,data)=>{const all=rules(service),r=all[0];return {action:'change',scope:'assignment',operation,confirmed:true,id:r.id,expectedUpdatedAt:r.updated_at,service,groupRules:all.map(x=>({id:x.id,revision:x.updated_at})),...(operation==='edit'?{data}:operation==='transfer'?{person_id:bWorker.id}:{})}};
 const edit=command('edit','laiptine',{...draft,service_types:['laiptine'],yard_days:[]}),er=await req(writeSchedule,'schedules',edit);const ev=await er.json();assert.equal(er.status,200,JSON.stringify(ev));assert.equal(ev.preserved,1);assert.equal(rules('laiptine').length,1);assert.equal(rules('teritorija').length,1);assert.equal(rules('teritorija')[0].id,r1.id);
 assert.deepEqual(f.db.prepare('SELECT * FROM sa_jobs WHERE id=?').get(protectedId),protectedBefore);
 assert.deepEqual(f.db.prepare("SELECT j.* FROM sa_jobs j JOIN sa_schedule_occurrences o ON o.job_id=j.id WHERE o.schedule_id=? AND o.service='teritorija' ORDER BY j.id").all(r1.id),yardBefore);
 const tr=await req(writeSchedule,'schedules',command('transfer','laiptine'));const tv=await tr.json();assert.equal(tr.status,200,JSON.stringify(tv));assert.equal(rules('laiptine').length,1);assert.equal(rules('laiptine')[0].person_id,bWorker.id);
 const remove=await req(writeSchedule,'schedules',command('remove','laiptine'));const rv=await remove.json();assert.equal(remove.status,200,JSON.stringify(rv));assert.equal(rules('laiptine').length,0);assert.equal(rules('teritorija').length,1);assert.equal(rules('teritorija')[0].person_id,aWorker.id);
 assert.deepEqual(f.db.prepare('SELECT * FROM sa_jobs WHERE id=?').get(protectedId),protectedBefore);assert.equal(count(f,'sa_people'),2);assert.deepEqual(f.db.prepare('PRAGMA foreign_key_check').all(),[]);
});

check("V4.5.96 QA HTTP: ten employees, seven jobs, repeated handoffs, independent address and attendance readback",async f=>{
 const login=await attempt(f);assert.equal(login.status,200);const cookie=login.headers.get("set-cookie").split(";")[0],env={...f.env,...envCfg};
 const req=(handler,entity,data)=>handler({request:new Request(origin+"/api/workspace/"+entity,{method:"POST",headers:{origin,"content-type":"application/json",cookie},body:JSON.stringify(data)}),env},entity);
 const read=async(handler,entity)=>{const response=await handler({request:new Request(origin+"/api/workspace/"+entity+"?month="+today.slice(0,7),{headers:{cookie}}),env});const b=await response.json();assert.equal(response.status,200,JSON.stringify(b));return b;};
 const today=overviewDate(),persons=[],objects=[],jobs=[];
 for(let i=0;i<10;i++){const res=await req(writePerson,"people",{action:"create",data:{name:"QA HTTP "+i,role:"darbuotojas",position:"valytojas_kiemsargis",positionTitle:"QA synthetic",employeeCode:String(960100+i),status:"aktyvus",showPersonnelGroup:true,notes:"TEST ONLY",phone:"00000000"+i,startedAt:today,homeCity:"Kaunas",homeAddress:"QA synthetic "+i}});assert.equal(res.status,201);persons.push((await res.json()).person);}
 for(let i=0;i<7;i++){const res=await req(writeCore,"addresses",{action:"create",data:{street:"QA HTTP object "+i,city:"Kaunas",type:"abu",status:"aktyvus",entrances:i+1,stairMultiplier:i%3+1,instructions:"Synthetic only"}});assert.equal(res.status,201);objects.push((await res.json()).item);}
 for(let i=0;i<7;i++){const res=await req(writeCore,"jobs",{action:"create",data:{addressId:objects[i].id,type:i%2?"teritorija":"laiptine",assignedPersonId:persons[0].id,date:today,priority:"vidutine",status:"laukia",notes:"QA"}});assert.equal(res.status,201);jobs.push((await res.json()).item);}
 const action=async(i,cmd)=>{const j=jobs[i],res=await req(writeCore,"jobs",{...cmd,id:j.id,expectedUpdatedAt:j.updatedAt}),v=await res.json();assert.equal(res.status,200,JSON.stringify(v));jobs[i]=v.item;};
 for(const i of [0,1,2])await action(i,{action:"status",status:"atlikta"});
 await action(3,{action:"transfer",personId:persons[1].id});await action(3,{action:"transfer",personId:persons[3].id});await action(4,{action:"transfer",personId:persons[2].id});
 for(const i of [5,6,3,4])await action(i,{action:"status",status:"atlikta"});
 const stairs=[0,2,4,6].reduce((n,i)=>n+(i+1)*(i%3+1),0),source=(await read(tabelisHandler,"tabelis")).source,month=today.slice(0,7),a=qaAddressReport(source,month,today,"laiptine"),y=qaAddressReport(source,month,today,"teritorija");
 assert.equal(a.stats.planned,stairs);assert.equal(a.stats.done,stairs);assert.equal(y.stats.planned,3);assert.equal(y.stats.done,3);
 assert.equal(qaAddressReport(source,month,today,"laiptine",{person:persons[0].id}).stats.done,stairs-(5*2));
 assert.equal(qaSummaryRows(a.rows,a.days,a.weeks).find(x=>x.key==="doneWeek").total,stairs);
 const t=await read(qaEmployeeHandler,"employee-tabelis"),er=qaEmployeeReport(t.people,t.jobs,t.events,month,today),row=i=>er.rows.find(x=>x.person.id===persons[i].id);
 assert.deepEqual([er.done,er.incoming,er.outgoing,row(0).done,row(0).outgoing,row(0).cells[today].code,row(1).done,row(1).incoming,row(1).outgoing,row(2).done,row(3).done],[7,3,3,5,2,"D",0,1,1,1,1]);
 assert.equal(f.db.prepare("SELECT count(*) n FROM sa_people").get().n,10);
 assert.equal(f.db.prepare("SELECT count(*) n FROM sa_jobs").get().n,7);
 assert.deepEqual(f.db.prepare("PRAGMA foreign_key_check").all(),[]);
});
