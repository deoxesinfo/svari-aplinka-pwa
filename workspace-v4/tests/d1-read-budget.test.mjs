import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";
import {createReadCadence,UNREAD_POLL_MS,ACCESS_POLL_MS,READ_TRIGGER_DEDUP_MS,mutationReadScope} from "../src/lib/d1-read-budget.mjs";
const read=p=>readFileSync(new URL(p,import.meta.url),"utf8");
test("coalesce periodic and focus reads without extending freshness interval",()=>{
 for(const period of [UNREAD_POLL_MS,ACCESS_POLL_MS]){
 const c=createReadCadence(period);assert.equal(c.start(1000),true);assert.equal(c.start(1000),false);assert.equal(c.start(1001),false);assert.equal(c.start(1000+period-1),false);assert.equal(c.start(1000+period),true);assert.equal(c.start(1001+period,true),true);assert.equal(c.start(1002+period),false);}
});
test("only proven independent writes use scoped readback",()=>{
 assert.deepEqual(mutationReadScope("recruitmentLinks","create"),["recruitmentLinks"]);
 assert.deepEqual(mutationReadScope("people","update"),["people","jobs","addresses","schedules","overview"]);
 assert.deepEqual(mutationReadScope("jobs","update"),["jobs","addresses","people","overview"]);
 assert.deepEqual(mutationReadScope("addresses","update"),["addresses","jobs","schedules","overview"]);
 for(const kind of ["schedules","unknown"])assert.equal(mutationReadScope(kind,"update"),null);
 assert.equal(mutationReadScope("recruitmentLinks","unknown"),null);
});
test("hot path fingerprints match exact legacy SQL",()=>{
 const hash=s=>createHash("sha256").update(s).digest("hex");
 assert.equal(hash("SELECT name FROM sqlite_master WHERE type='table' AND name='sa_user_route_permissions'"),"e8231271cd232d1538c7c435cd0d14448ca1354f016384faa8cabaccdd41f398");
 const col="(SELECT count(*) FROM pragma_table_info('sa_staff_messages') WHERE name='response_mode')";
 const schema=col+"=1 AND (SELECT count(*) FROM pragma_table_info('sa_staff_messages') WHERE name='response_mode' AND upper(type)='TEXT' AND \"notnull\"=1 AND dflt_value=quote('agreement'))=1 AND (SELECT count(*) FROM sqlite_master WHERE type='trigger' AND name='sa_quick_answer_sender_gc' AND tbl_name='sa_message_sender_hidden')=1";
 assert.equal(hash("SELECT (SELECT count(*) FROM sa_schema_versions WHERE version='0014') AS marker,("+schema+") AS valid,"+col+" AS present,(SELECT count(*) FROM sqlite_master WHERE name='sa_quick_answer_sender_gc') AS gc"),"5b04c000f2ce47a328354227e5c2db5a3df70e760f9b249f044a14a16918f272");
});
test("session direct route grant read is fail-closed and not schema-cached",()=>{
 const s=read("../../server/sa-v3-current-access.ts");assert.doesNotMatch(s,/routePermissionsReady/);assert.match(s,/readRoutePermissions\(ctx.env.SA_DB,row.organizationId,row.userId\)/);assert.match(s,/routePermissions=\{tabelis:"none",employeeTabelis:"none"\}/);assert.match(s,/WHERE s.session_token_hash=\?/);assert.match(s,/s.revoked_at IS NULL/);
});
test("unread count skips quick reply schema scan; every other message path retains strict gate",()=>{
 const s=read("../server/messages.ts");const count=s.indexOf('if(q.action==="unread_count")'),gate=s.indexOf("const quick=await quickReplyReady(db)");assert.ok(count>0&&gate>count);assert.ok(s.indexOf("return ok({count,incoming,sent})",count)<gate);assert.ok(s.indexOf('if(q.action==="recipients")')>gate);assert.match(s,/staffEligibilityFromAccess/);assert.match(s,/CURRENT_ACCESS_SQL/);
});
test("existing permission and notification cadence, no persistent data cache",()=>{
 const s=read("../src/lib/workspace.tsx"),u=read("../src/components/app/UnreadMessages.tsx");assert.equal(ACCESS_POLL_MS,30000);assert.equal(UNREAD_POLL_MS,15000);assert.match(s,/ACCESS_POLL_MS/);assert.match(u,/sa-message-updated/);assert.match(u,/sa-notification-open/);assert.doesNotMatch(s+u,/localStorage|indexedDB|sessionStorage/);
});
test("focus coalescing never shifts the normal polling deadlines by a full period",()=>{
 for(const period of [UNREAD_POLL_MS,ACCESS_POLL_MS]){
  const c=createReadCadence(READ_TRIGGER_DEDUP_MS);
  assert.equal(c.start(0),true);assert.equal(c.start(period-2000),true);assert.equal(c.start(period-1999),false);assert.equal(c.start(period),true);assert.equal(c.start(period*2),true);
 }
});
test("exact performance Preview branch, no wildcard build allowlist",()=>{const s=read("../../scripts/build-workspace.mjs");assert.match(s,/"feat\/sa-d1-smart-performance-v1"/);assert.match(s,/WORKSPACE_PREVIEW_BRANCH_REQUIRED/);assert.match(s,/branches\.has\(process\.env\.CF_PAGES_BRANCH\)/);});

import {missingAutomaticFills,fillDependencyKey,scheduleFillKey} from "../src/lib/schedule-auto-contract.mjs";
import {planOccurrences} from "../server/schedule-contract.mjs";
const today="2026-12-10",rule={id:"r",address_id:"a",person_id:"p",active:true,updated_at:"r1",recurrence:"weekly",service_types:["laiptine","teritorija"],stair_days:[4],yard_days:[5],single_date:null,start_date:today,start_time:null,travel_mode:"self",company_pass:false,pass_valid_until:null,notes:""};
const state={schedules:[rule],addresses:[{id:"a",type:"abu",status:"aktyvus",updatedAt:"a1"}],people:[{id:"p",name:"Test",role:"darbuotojas",status:"aktyvus",updatedAt:"p1"}],jobs:[]},cmd={action:"fill",id:"r",expectedUpdatedAt:"r1"};
test("automatic fill skips only complete exact persisted occurrence evidence",()=>{
 const jobs=planOccurrences(rule,state,[],today).map(o=>({scheduleId:o.schedule_id,scheduleService:o.service,occurrenceDate:o.work_date}));
 assert.equal(jobs.length,8);assert.deepEqual(missingAutomaticFills([cmd],{...state,jobs},today),[]);
 for(const partial of [jobs.slice(1),jobs.map(j=>({...j,scheduleId:"other"})),jobs.map(j=>({scheduledDate:j.occurrenceDate})),[]])assert.deepEqual(missingAutomaticFills([cmd],{...state,jobs:partial},today),[cmd]);
 assert.deepEqual(missingAutomaticFills([cmd],{...state,jobs},"2026-12-11"),[cmd]);
 assert.deepEqual(missingAutomaticFills([cmd],{...state,jobs,schedules:[{...rule,updated_at:"r2"}]},today),[cmd]);
});
test("schedule dependency key invalidates on changed address or personnel revision",()=>{
 const k=fillDependencyKey(cmd,state);assert.notEqual(fillDependencyKey(cmd,{...state,addresses:[{...state.addresses[0],updatedAt:"a2"}]}),k);assert.notEqual(fillDependencyKey(cmd,{...state,people:[{...state.people[0],updatedAt:"p2"}]}),k);
 assert.notEqual(scheduleFillKey(today,[cmd],state),scheduleFillKey("2026-12-11",[cmd],state));
 const s=read("../src/lib/core-data.tsx");assert.match(s,/automatic\?missingAutomaticFills/);assert.match(s,/:allCommands;const release/);assert.match(s,/autoDone.current.clear\(\);setError/);
});
test("staff report uses exact scoped data only on report route, no hidden duplicate collections",()=>{
 const c=read("../src/lib/core-data.tsx"),a=read("../src/routes/analytics-candidate.tsx");const normal=c.slice(c.indexOf("async function readAll"),c.indexOf("export async function readScopedAnalytics"));assert.doesNotMatch(normal,/module:"analytics"/);
 assert.match(c,/module:"analytics"/);assert.match(a,/useSessionRead<ChartData>\("analytics:scoped",signal=>readScopedAnalytics\(signal,session\)/);assert.match(a,/applicationSessionKey\(session\)/);assert.match(a,/<AnalyticsPage source=/);
 const hook=read("../src/lib/session-read.ts"),memory=read("../src/lib/session-route-memory.mjs");assert.match(hook,/return\(\)=>\{alive=false;\}/);assert.match(hook,/if\(alive\)\{memory.recordTiming/);assert.match(memory,/p.controller.abort\(\)/);assert.match(memory,/controller.signal.aborted\|\|pending.get\(key\)!==entry/);assert.match(c,/<ApplicationCoreDataProvider key=\{applicationSessionKey\(session\)\}/);assert.match(c,/routeMemory.clear\(\)/);
});

test("GPS-protected schedule always retains authoritative server validation even when all dates exist",()=>{
 const jobs=planOccurrences(rule,state,[],today).map(o=>({scheduleId:o.schedule_id,scheduleService:o.service,occurrenceDate:o.work_date}));
 assert.equal(jobs.length,8);
 const protectedState={...state,jobs,addresses:[{...state.addresses[0],gpsProtectionEnabled:true,gpsLocationConfirmed:false}]};
 assert.deepEqual(missingAutomaticFills([cmd],protectedState,today),[cmd]);
 assert.deepEqual(missingAutomaticFills([cmd],{...protectedState,addresses:[{...protectedState.addresses[0],gpsLocationConfirmed:true}]},today),[cmd]);
 assert.deepEqual(missingAutomaticFills([cmd],{...state,jobs},today),[]);
});
